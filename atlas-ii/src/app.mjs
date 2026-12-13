import {buildGlobe,validateGlobe} from "./globe.mjs";
import {makeTerrain,makeDrainage,validateTerrain} from "./terrain.mjs";
import {camera,clipHemisphere,pickCell} from "./camera.mjs";

const $=id=>document.getElementById(id);
const canvas=$("globe"),ctx=canvas.getContext("2d",{alpha:false});
const mesh=buildGlobe(5);validateGlobe(mesh);
let terrain,drainage,colors=[],yaw=0.4,pitch=0.25,zoom=1,selected=-1,frame=0,view,cam,worldSeed="",mode="relief";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),deg=x=>x*180/Math.PI;
const mix=(a,b,t)=>"rgb("+a.map((v,i)=>Math.round(v+(b[i]-v)*clamp(t,0,1))).join(",")+")";
const biomes={ocean:"#254650",lake:"#416a76",forest:"#66805b",tropical:"#38684e",grassland:"#b0a575",desert:"#c4a779",tundra:"#a3a79d",ice:"#d8dfdb",alpine:"#c5c1ad"};
function color(i){
 const t=terrain,h=t.elevation[i];
 if(!t.land[i])return t.ocean[i]?mix([65,108,116],[23,43,56],-h/4200):"#628b92";
 if(mode==="biomes")return biomes[t.biome[i]];
 if(mode==="continents"){const hue=(t.continent[i]*137.508+48)%360;return "hsl("+hue+" 30% 60%)";}
 if(mode==="elevation")return mix([77,122,90],[239,228,206],h/3200);
 if(h>1800)return mix([137,119,89],[234,230,213],(h-1800)/1800);
 if(t.biome[i]==="ice"||t.biome[i]==="tundra")return mix([128,141,130],[212,218,207],Math.abs(t.temperature[i])/25);
 const base=t.moisture[i]<0.3?[191,165,117]:t.moisture[i]<0.45?[154,155,102]:[101,129,85];
 return mix(base,[166,142,102],h/2000);
}
function recolor(){colors=mesh.cells.map(c=>color(c.id));}
function newWorld(){
 const seed=$("seed").value.trim()||"imperial-001";
 try{
  const next=makeTerrain(mesh,seed),dr=makeDrainage(mesh,next),stats=validateTerrain(mesh,next,dr);
  terrain=next;drainage=dr;worldSeed=seed;selected=-1;recolor();updateSelection();
  $("stats").textContent=(100*stats.landFraction).toFixed(2)+"% land · "+stats.continents+" major continents · "+stats.lakes+" lakes · "+stats.riverCells+" river cells";
  $("status").textContent="Validated seed: "+seed;requestDraw();
 }catch(e){$("status").textContent="World rejected: "+e.message;}
}
function requestDraw(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw();});}
function resize(){
 const r=canvas.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
 const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 view={w:r.width,h:r.height,dpr,cx:r.width/2,cy:r.height/2,r:Math.min(r.width,r.height)*0.455*zoom};requestDraw();
}
function line(a,b){
 if(a[2]<0&&b[2]<0)return;
 if(a[2]<0||b[2]<0){const t=a[2]/(a[2]-b[2]),x=a[0]+t*(b[0]-a[0]),y=a[1]+t*(b[1]-a[1]),d=Math.hypot(x,y);if(!d)return;const p=[x/d,y/d,0];if(a[2]<0)a=p;else b=p;}
 ctx.moveTo(view.cx+a[0]*view.r,view.cy-a[1]*view.r);ctx.lineTo(view.cx+b[0]*view.r,view.cy-b[1]*view.r);
}
function path(points){ctx.beginPath();points.forEach((p,i)=>{const x=view.cx+p[0]*view.r,y=view.cy-p[1]*view.r;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.closePath();}
function draw(){
 if(!view||!terrain)return;
 const start=performance.now(),{w,h,dpr,cx,cy,r}=view;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle="#132321";ctx.fillRect(0,0,w,h);
 cam=camera(yaw,pitch);
 const corners=mesh.corners.map(p=>cam.forward(p)),centers=mesh.vertices.map(p=>cam.forward(p));
 const visible=[];
 ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.clip();
 ctx.fillStyle="#254650";ctx.fillRect(0,0,w,h);
 const grid=$("grid").checked;
 for(const c of mesh.cells){
  const raw=c.cornerIds.map(i=>corners[i]);if(raw.every(p=>p[2]<0))continue;
  const poly=raw.every(p=>p[2]>=0)?raw:clipHemisphere(raw);if(poly.length<3)continue;
  visible.push(c.id);path(poly);ctx.fillStyle=colors[c.id];ctx.fill();
  ctx.strokeStyle=colors[c.id];ctx.lineWidth=0.65;ctx.stroke();
 }
 if(grid){ctx.beginPath();for(const i of visible){const c=mesh.cells[i];for(let k=0;k<c.neighbors.length;k++)if(i<c.neighbors[k])line(corners[c.cornerIds[k]],corners[c.cornerIds[(k+1)%c.cornerIds.length]]);}ctx.strokeStyle="rgba(20,30,28,.24)";ctx.lineWidth=0.45;ctx.stroke();}
 // Coastlines are exact shared cell boundaries, including the visible hemisphere's rim.
 ctx.beginPath();for(const i of visible)if(terrain.land[i]){const c=mesh.cells[i];for(let k=0;k<c.neighbors.length;k++)if(!terrain.land[c.neighbors[k]])line(corners[c.cornerIds[k]],corners[c.cornerIds[(k+1)%c.cornerIds.length]]);}
 ctx.strokeStyle="#283d35";ctx.lineWidth=0.8;ctx.stroke();
 if($("rivers").checked){ctx.beginPath();for(const i of visible)if(drainage.river[i]){const j=drainage.downstream[i];if(j>=0){if(terrain.land[j])line(centers[i],centers[j]);else{const c=mesh.cells[i],k=c.neighbors.indexOf(j),a=mesh.corners[c.cornerIds[k]],b=mesh.corners[c.cornerIds[(k+1)%c.cornerIds.length]],p=a.map((x,z)=>x+b[z]),d=Math.hypot(...p);line(centers[i],cam.forward(p.map(x=>x/d)));}}}ctx.strokeStyle="#90c3cc";ctx.lineWidth=1.05;ctx.stroke();}
 if(selected>=0){const raw=mesh.cells[selected].cornerIds.map(i=>corners[i]),poly=clipHemisphere(raw);if(poly.length>=3){path(poly);ctx.fillStyle="rgba(244,212,131,.25)";ctx.fill();ctx.strokeStyle="#f4d483";ctx.lineWidth=2;ctx.stroke();}}
 ctx.restore();ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.strokeStyle="#b29b69";ctx.lineWidth=1.4;ctx.stroke();
 $("metrics").textContent=visible.length.toLocaleString()+" visible cells · "+(performance.now()-start).toFixed(1)+" ms draw";
}
function updateSelection(){
 const el=$("details");if(selected<0){el.textContent="Select any cell to inspect its geography.";return;}
 const i=selected,c=mesh.cells[i],t=terrain;
 const lat=deg(Math.asin(c.center[1])).toFixed(2),lon=deg(Math.atan2(c.center[0],c.center[2])).toFixed(2);
 el.textContent="Cell "+i+" · "+t.biome[i]+" · "+t.elevation[i]+" m · "+t.temperature[i].toFixed(1)+" °C (model) · "+Math.round(t.moisture[i]*100)+"% moisture index · "+lat+"°, "+lon+"° · "+c.neighbors.length+" neighbours"+(t.land[i]?" · land region "+(t.continent[i]+1):"");
}
function zoomBy(factor){zoom=clamp(zoom*factor,0.7,4);resize();}
function rotate(dx,dy){yaw=(yaw-dx)%(2*Math.PI);pitch=clamp(pitch-dy,-Math.PI/2,Math.PI/2);requestDraw();}
const pointers=new Map();let moved=false,origin=null,previousPinch=0;
function pinch(){const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);}
canvas.addEventListener("pointerdown",e=>{if(e.button!==0&&e.pointerType==="mouse")return;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){moved=false;origin={x:e.clientX,y:e.clientY};}else{moved=true;previousPinch=pinch();}});
canvas.addEventListener("pointermove",e=>{const p=pointers.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){if(origin&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>5)moved=true;if(moved)rotate(dx/view.r,dy/view.r);}else if(pointers.size===2){const d=pinch();if(previousPinch>0)zoomBy(d/previousPinch);previousPinch=d;}});
function endPointer(e,cancel=false){if(!pointers.has(e.pointerId))return;const wasSingle=pointers.size===1;pointers.delete(e.pointerId);if(!cancel&&wasSingle&&!moved&&cam&&view){const r=canvas.getBoundingClientRect();selected=pickCell(mesh,camera(yaw,pitch),(e.clientX-r.left-view.cx)/view.r,-(e.clientY-r.top-view.cy)/view.r);updateSelection();requestDraw();}if(pointers.size) moved=true;previousPinch=pointers.size===2?pinch():0;}
canvas.addEventListener("pointerup",e=>endPointer(e));canvas.addEventListener("pointercancel",e=>endPointer(e,true));canvas.addEventListener("lostpointercapture",e=>endPointer(e,true));
canvas.addEventListener("wheel",e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*(e.deltaMode===1?0.04:0.0015)));},{passive:false});
canvas.addEventListener("keydown",e=>{const actions={ArrowLeft:()=>rotate(-0.15,0),ArrowRight:()=>rotate(0.15,0),ArrowUp:()=>rotate(0,-0.15),ArrowDown:()=>rotate(0,0.15),"+":()=>zoomBy(1.2),"=":()=>zoomBy(1.2),"-":()=>zoomBy(1/1.2),Escape:()=>{selected=-1;updateSelection();requestDraw();}};if(actions[e.key]){e.preventDefault();actions[e.key]();}});
$("generate").addEventListener("click",newWorld);$("seed").addEventListener("keydown",e=>{if(e.key==="Enter")newWorld();});
$("mode").addEventListener("change",e=>{mode=e.target.value;recolor();requestDraw();});
for(const id of ["grid","rivers"])$(id).addEventListener("change",requestDraw);
$("zoomIn").addEventListener("click",()=>zoomBy(1.25));$("zoomOut").addEventListener("click",()=>zoomBy(0.8));
$("reset").addEventListener("click",()=>{yaw=0.4;pitch=0.25;zoom=1;resize();});
new ResizeObserver(resize).observe(canvas);resize();newWorld();
