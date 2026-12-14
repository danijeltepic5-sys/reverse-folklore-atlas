// From anywhere: node atlas-ii/confluence/build.mjs [output path]
import {readFile,writeFile} from 'node:fs/promises';
import {fetchOverview} from '../src/overview.mjs';
import {CARINA_ASSETS} from '../src/nebula.mjs';
import {timetable} from './planner.mjs';
const root=new URL('../',import.meta.url),text=p=>readFile(new URL(p,root),'utf8');
const strip=s=>s.replace(/^import .*;\n/gm,'').replace(/^export /gm,'');
const modules=[];
for(const key of ['canon','cinematic','orientation','surface','overview','renderer','markers','destinations','nebula']){
 let s=strip(await text('src/'+key+'.mjs'));
 if(key==='renderer'){
  if(s.split('varying mediump vec3 vNormal;').length!==3)throw Error('Shader signature changed');
  s=s.replaceAll('varying mediump vec3 vNormal;','varying ATLAS_WORLD_PREC vec3 vNormal;').replace('await fetchOverview(overviewBase,size)','SKINS[size]');
 }
 if(key==='markers')s=s.replace('height=38','height=44').replace('[0,-27],[0,27]','[0,-30],[0,30]');
 if(key==='nebula')s=s.replace('await loadCarinaImage(name,base)','new Blob([Uint8Array.from(atob(SKY[name]),c=>c.charCodeAt(0))],{type:"image/webp"})');
 modules.push(s);
}
const SKY={},SKINS={},NETWORK=JSON.parse(await text('confluence/network.json'));timetable(NETWORK);
for(const [name,{parts,bytes}] of Object.entries(CARINA_ASSETS)){
 const all=[];for(let i=0;i<parts;i++)all.push(await readFile(new URL('assets/carina/'+name+'-'+String(i).padStart(2,'0')+'.part',root)));
 const buf=Buffer.concat(all);if(buf.length!==bytes)throw Error('Missing nebula');SKY[name]=buf.toString('base64');
}
for(const size of [1024,2048,4096])SKINS[size]=await fetchOverview(new URL('assets/overview/',root),size,async url=>({ok:true,text:()=>readFile(url,'utf8'),json:async()=>JSON.parse(await readFile(url,'utf8'))}));
const GEOGRAPHY=JSON.parse(await text('data/legacy-geography.json')),WORLD=JSON.parse(await text('data/legacy-world.json'));
const pre='const {SKY,SKINS,NETWORK,GEOGRAPHY,WORLD}='+JSON.stringify({SKY,SKINS,NETWORK,GEOGRAPHY,WORLD}).replaceAll('<','\\u003c')+';';
const js=[pre,...modules,strip(await text('confluence/planner.mjs')),'mountCarina(document.getElementById("orbit-stars"),null).catch(console.warn);',await text('confluence/app.js')].join('\n');
new Function(js);
const css=await text('src/nebula.css')+'\n'+await text('confluence/style.css');
const output=(await text('confluence/shell.html')).replace('/*STYLE*/',()=>css).replace('/*BUNDLE*/',()=>'(function(){\n"use strict";\n'+js+'\n})();');
await writeFile(process.argv[2]||'Imperial-Atlas-II-Confluence.html',output);
console.log('Built',Buffer.byteLength(output),'bytes');
