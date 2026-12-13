// Original Carina assets extracted byte-for-byte from Atlas I main/index.html lines 224–225.
// Parts are binary Git blobs; assemble a single Blob per image, reused by all light layers.
export const CARINA_ASSETS=Object.freeze({photo:{parts:10,bytes:3444628},dust:{parts:6,bytes:2025266}});
export async function loadCarinaImage(name,base,fetcher=fetch){
 const asset=CARINA_ASSETS[name];if(!asset)throw Error("Unknown Carina asset");
 const parts=[];
 for(let i=0;i<asset.parts;i+=4){
  const group=await Promise.all(Array.from({length:Math.min(4,asset.parts-i)},async(_,j)=>{
   const response=await fetcher(new URL(name+"-"+String(i+j).padStart(2,"0")+".part",base));if(!response.ok)throw Error("Carina image part unavailable");
   return response.arrayBuffer();
  }));parts.push(...group);
 }
 const bytes=parts.reduce((s,p)=>s+p.byteLength,0),h=new DataView(parts[0]);
 if(bytes!==asset.bytes||h.getUint32(0,false)!==0x52494646||h.getUint32(8,false)!==0x57454250||h.getUint32(4,true)+8!==bytes)throw Error("Incomplete Carina WebP");
 return new Blob(parts,{type:"image/webp"});
}
export async function mountCarina(sky,base){
 const reduced=matchMedia("(prefers-reduced-motion: reduce)"),urls=[],nodes=[],majorStars=[[6,18,1.8,0],[12,74,1.25,1.6],[18,42,1.05,2.1],[24,11,1.4,.8],[31,63,1.1,2.9],[38,27,1.6,1.2],[44,81,1.2,2.5],[52,14,1.95,.4],[58,49,1.25,1.9],[63,69,1.55,2.7],[71,23,1.1,1.4],[76,57,1.7,3.1],[83,9,1.35,2.2],[88,34,2.05,.9],[91,78,1.2,2.8],[95,61,1.6,1.7]];
 let disposed=false,timer=0,meteorAnimation=null;
 function add(className){const node=document.createElement("span");node.className=className;sky.append(node);nodes.push(node);return node;}
 add("carina-focus-shade");for(const k of ["glow-west","gloss-east","glow-south"])add("carina-shimmer "+k);
 for(const [x,y,s,p] of majorStars){const star=add("major-star");star.style.left=x+"%";star.style.top=y+"%";star.style.setProperty("--s",s);star.style.setProperty("--phase",(-p)+"s");}
 function seeded(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;}
 for(const [g,seed] of [11,37,89,143].entries()){
  const rand=seeded(seed),stars=add("celestial-twinkle"),paths=[];stars.style.setProperty("--period",(4.6+g*1.45)+"s");stars.style.setProperty("--phase",(-g*1.18-.35)+"s");stars.style.opacity=(.14-g*.018).toFixed(3);
  for(let i=0;i<18;i++){const x=(rand()*1600).toFixed(2),y=(rand()*900).toFixed(2),r=(.42+rand()*.62).toFixed(2),warm=rand()>.62;
   if(rand()>.67)paths.push('<circle cx="'+x+'" cy="'+y+'" r="'+(Number(r)*2.8).toFixed(2)+'" fill="'+(warm?'#ffe8bf':'#d8ebff')+'" opacity=".06"/>');
   paths.push('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+(warm?'#fff1d2':'#edf6ff')+'" opacity="'+(.5+rand()*.28).toFixed(2)+'"/>');}
  stars.style.background='center/100% 100% no-repeat url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="none">'+paths.join('')+'</svg>')+'")';
 }
 const meteor=add("meteor");
 function schedule(){clearTimeout(timer);if(!disposed&&!document.hidden&&!reduced.matches)timer=setTimeout(shoot,45000+Math.random()*45000);}
 function shoot(){if(disposed||document.hidden||reduced.matches)return;const left=Math.random()<.58,top=6+Math.random()*62,angle=left?16+Math.random()*20:146+Math.random()*18,rad=angle*Math.PI/180;
  meteor.style.left=(left?4+Math.random()*22:72+Math.random()*16)+"%";meteor.style.top=top+"%";
  const dx=Math.cos(rad)*(190+Math.random()*80),dy=Math.sin(rad)*(190+Math.random()*80);
  meteorAnimation=meteor.animate([{transform:"translate(0,0) rotate("+angle+"deg)",opacity:0},{opacity:.92,offset:.14},{transform:"translate("+dx+"px,"+dy+"px) rotate("+angle+"deg)",opacity:0}],{duration:900+Math.random()*380,easing:"linear"});schedule();
 }
 function sync(){sky.dataset.paused=String(document.hidden);if(document.hidden||reduced.matches){meteorAnimation?.cancel();clearTimeout(timer);}else schedule();}
 function dispose(){disposed=true;clearTimeout(timer);meteorAnimation?.cancel();document.removeEventListener("visibilitychange",sync);reduced.removeEventListener("change",sync);for(const u of urls)URL.revokeObjectURL(u);for(const n of nodes)n.remove();}
 document.addEventListener("visibilitychange",sync);reduced.addEventListener("change",sync);function pageHide(e){if(!e.persisted){window.removeEventListener("pagehide",pageHide);dispose();}}window.addEventListener("pagehide",pageHide);sync();
 // Photo first, dust second, so graphics can initialize without waiting for the decorative overlay.
 for(const name of ["photo","dust"]){try{const image=await loadCarinaImage(name,base);if(disposed)break;const url=URL.createObjectURL(image);urls.push(url);sky.style.setProperty("--carina-"+name,'url("'+url+'")');sky.dataset[name]="loaded";}catch(error){sky.dataset[name]="unavailable";console.warn("Carina "+name,error);}}
 return dispose;
}
