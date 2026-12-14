// Build an isolated Atlas I candidate with on-demand binary textures.
// No renderer changes, no deployment, no network, no production writes.
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const BASE='b81f3683dfff7ad1d0cd38869144e365e1982964';
const root=fileURLToPath(new URL('../../',import.meta.url));
// Optional compact backing store. Keep the exact on-demand transformation as index.html.
function compact(input){
 const allocation='setupTex(atlas,canStream?2048:1,canStream?2048:1';
 const sampler=/258\.\+vec2\(1\.\)\+fract\((?:cell|c)\)\*256\.\)\/2048\./g;
 if(input.split(allocation).length!==2||input.match(sampler)?.length!==6||!input.includes('CAP=49')||!input.includes('ready.length>=6'))throw Error('Unexpected page layout');
 return input.replace(allocation,allocation.replaceAll('2048','1806'))
  .replace(sampler,expr=>expr.replace('2048','1806'))
  .replace('ready.length>=6','ready.length+inflight.size>=(mobileDevice?3:6)');
}
const outputDir=resolve(root,'atlas-ii/generated-candidate');
const readSource=path=>execFileSync('git',['show',BASE+':'+path],{cwd:root,maxBuffer:64*1024*1024});
function transform(html,scripts){
  const fail=m=>{throw Error(m)};
  const images=new Map(), assetPaths=new Map(), external=new Map();
  const dataPattern=/^data:image\/(webp|png);base64,([A-Za-z0-9+/]+={0,2})$/;
  function asset(id,data){
    const m=data.match(dataPattern);
    if(!m||m[2].length%4!==0)fail("Invalid image "+id);
    const path="textures/"+id+"."+m[1];
    if(images.has(path))fail("Duplicate path "+path);
    images.set(path,data);
    return path;
  }
  for(const [i,s] of scripts.entries()){
    for(const line of s.split(/\r?\n/)){
      if(!line.trim())continue;
      if(i===0&&line==="window.__rfAtlasImages=[];")continue;
      const m=line.match(/^window\.__rfAtlasImages\[(\d+)\]="(data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+)";$/);
      if(!m)fail("Unexpected legacy asset script content");
      const id=Number(m[1]);
      if(external.has(id))fail("Duplicate legacy image "+id);
      external.set(id,asset("legacy-"+id,m[2]));
    }
  }
  if(external.size!==1744||Array.from({length:1744},(_,i)=>i).some(i=>!external.has(i)))fail("Legacy image inventory changed");
  const tileMatch=html.match(/const TILE_URLS=(\[[\s\S]*?\]);/);
  if(!tileMatch)fail("Legacy tile array missing");
  const tokens=JSON.parse(tileMatch[1].replace(/window\.__rfAtlasImages\[(\d+)\]/g,'"$1"'));
  if(tokens.length!==2560)fail("Legacy tile inventory changed");
  const inlineCount=tokens.filter(x=>typeof x==="string"&&x.startsWith("data:")).length;
  if(inlineCount!==825)fail("Inline tile count changed");
  const refs=new Set();
  const tilePaths=tokens.map((v,k)=>{
    if(/^\d+$/.test(v)){
      const id=Number(v);
      if(id<3||id>1737||!external.has(id)||refs.has(id))fail("Invalid tile reference "+k);
      refs.add(id);return external.get(id);
    }
    return asset("tile-"+k,v);
  });
  if(refs.size!==1735)fail("External tile inventory changed");
  // Keep the exact original declaration order and all renderer code; substitute only URLs.
  let output=html.replace(tileMatch[0],"const TILE_URLS="+JSON.stringify(tilePaths)+";");
  let externalRefs=0;
  output=output.replace(/window\.__rfAtlasImages\[(\d+)\]/g,(_,n)=>{
    const id=Number(n);
    if(!external.has(id)||id>=3&&id<=1737)fail("Unexpected non-tile reference "+id);
    externalRefs++;return JSON.stringify(external.get(id));
  });
  if(externalRefs!==9)fail("Non-tile reference count changed");
  for(let i=1;i<=3;i++){
    const tag='<script src="iae-assets-'+i+'.js"></script>';
    if(output.split(tag).length!==2)fail("Asset script tag missing or repeated");
    output=output.replace(tag,"");
  }
  if(images.size!==2569||output.includes("window.__rfAtlasImages")||/iae-assets-\d\.js/.test(output))fail("Incomplete conversion");
  // Round-trip proof: restore all URL declarations and script tags and compare the source.
  const originalLines=html.split("\n"), candidateLines=output.split("\n");
  if(originalLines.length!==candidateLines.length)fail("Source line count changed");
  const changedLines=[];
  for(let i=0;i<originalLines.length;i++){
    if(originalLines[i]===candidateLines[i])continue;
    let expected=originalLines[i];
    for(let j=1;j<=3;j++)expected=expected.replace('<script src="iae-assets-'+j+'.js"></script>',"");
    if(expected.includes(tileMatch[0]))expected=expected.replace(tileMatch[0],"const TILE_URLS="+JSON.stringify(tilePaths)+";");
    expected=expected.replace(/window\.__rfAtlasImages\[(\d+)\]/g,(_,n)=>JSON.stringify(external.get(Number(n))));
    if(expected!==candidateLines[i])fail("Unexpected source change on line "+(i+1));
    changedLines.push(i+1);
  }
  return {output,images,tilePaths,external,changedLines};
}
if(existsSync(outputDir))throw Error('Candidate already exists: '+outputDir+' (remove only this generated directory before rebuilding)');
const sourceFiles=['index.html','iae-assets-1.js','iae-assets-2.js','iae-assets-3.js'];
const raw=sourceFiles.map(readSource);
const source=raw.map(b=>b.toString('utf8'));
const result=transform(source[0],source.slice(1));
const stage=mkdtempSync(resolve(root,'atlas-ii/.candidate-stage-'));
const sha256=b=>createHash('sha256').update(b).digest('hex');
try{
 mkdirSync(resolve(stage,'textures'));
 const inventory=[];
 for(const [path,data] of result.images){
  const encoded=data.split(',')[1],buf=Buffer.from(encoded,'base64');
  if(buf.toString('base64')!==encoded)throw Error('Noncanonical base64: '+path);
  if(path.endsWith('.webp')){if(buf.toString('ascii',0,4)!=='RIFF'||buf.toString('ascii',8,12)!=='WEBP'||buf.readUInt32LE(4)+8!==buf.length)throw Error('Invalid WebP '+path);}
  else if(buf.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Invalid PNG '+path);
  writeFileSync(resolve(stage,path),buf,{flag:'wx'});
  inventory.push({path,bytes:buf.length,sha256:sha256(buf)});
 }
 writeFileSync(resolve(stage,'index.html'),result.output,{flag:'wx'});
 if(process.argv.includes('--compact'))writeFileSync(resolve(stage,'compact.html'),compact(result.output),{flag:'wx'});
 const canon={};
 for(const path of ['world.json','travel.json']){const bytes=readSource(path);writeFileSync(resolve(stage,path),bytes,{flag:'wx'});canon[path]=sha256(bytes);}
 const manifest={baseline:BASE,legacyInitialSourceBytes:raw.reduce((n,b)=>n+b.length,0),candidateHtmlBytes:Buffer.byteLength(result.output),assetCount:inventory.length,regional8K:512,regional16K:2048,changedSourceLines:result.changedLines,canonicalFiles:canon,assets:inventory};
 writeFileSync(resolve(stage,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 renameSync(stage,outputDir);
 console.log(JSON.stringify({...manifest,assets:undefined,sourceByteReduction:1-manifest.candidateHtmlBytes/manifest.legacyInitialSourceBytes},null,2));
}catch(e){rmSync(stage,{recursive:true,force:true});throw e;}
