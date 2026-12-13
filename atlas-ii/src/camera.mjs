// Pure camera transforms and hemisphere clipping, independent of browser APIs.
export function camera(yaw=0,pitch=0){
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 return {
  forward(p){const x=cy*p[0]-sy*p[2],z=sy*p[0]+cy*p[2];return [x,cp*p[1]-sp*z,sp*p[1]+cp*z];},
  inverse(p){const y=cp*p[1]+sp*p[2],z=-sp*p[1]+cp*p[2];return [cy*p[0]+sy*z,y,-sy*p[0]+cy*z];}
 };
}
export function clipHemisphere(points){
 const out=[];
 for(let k=0;k<points.length;k++){
  const a=points[k],b=points[(k+1)%points.length],inside=a[2]>=0,next=b[2]>=0;
  if(inside)out.push(a);
  if(inside!==next){const t=a[2]/(a[2]-b[2]),x=a[0]+t*(b[0]-a[0]),y=a[1]+t*(b[1]-a[1]),d=Math.hypot(x,y);if(d>1e-12)out.push([x/d,y/d,0]);}
 }
 return out;
}
export function pickCell(mesh,cam,x,y){
 const d=x*x+y*y;if(d>1)return -1;
 const p=cam.inverse([x,y,Math.sqrt(Math.max(0,1-d))]);let best=-Infinity,id=-1;
 for(const c of mesh.cells){const q=c.center,s=p[0]*q[0]+p[1]*q[1]+p[2]*q[2];if(s>best){best=s;id=c.id;}}
 return id;
}
