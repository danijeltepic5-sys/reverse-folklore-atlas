// Orthonormal view rotation for arbitrary-axis navigation and stable geographic anchors.
export function viewOrientation(yaw=0,pitch=0){
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 return [cy,0,-sy,-sp*sy,cp,-sp*cy,cp*sy,sp,cp*cy];
}

export function transformView(m,p){return [m[0]*p[0]+m[1]*p[1]+m[2]*p[2],m[3]*p[0]+m[4]*p[1]+m[5]*p[2],m[6]*p[0]+m[7]*p[1]+m[8]*p[2]];}

export function transformWorld(m,p){return [m[0]*p[0]+m[3]*p[1]+m[6]*p[2],m[1]*p[0]+m[4]*p[1]+m[7]*p[2],m[2]*p[0]+m[5]*p[1]+m[8]*p[2]];}

export function rotateView(m,a,b,gain=1){
 const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2],norm=p=>{const l=Math.hypot(...p);return p.map(x=>x/l);};
 let axis=cross(a,b),len=Math.hypot(...axis),cos=dot(a,b);
 if(len<1e-10){if(cos>0)return m.slice();axis=norm(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0]));}else axis=axis.map(x=>x/len);
 const theta=Math.atan2(len,cos)*gain,[x,y,z]=axis,c=Math.cos(theta),s=Math.sin(theta),t=1-c;
 const r=[c+x*x*t,x*y*t-z*s,x*z*t+y*s,y*x*t+z*s,c+y*y*t,y*z*t-x*s,z*x*t-y*s,z*y*t+x*s,c+z*z*t];
 const next=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)next.push(r[i*3]*m[j]+r[i*3+1]*m[j+3]+r[i*3+2]*m[j+6]);
 // Gram-Schmidt keeps successive touch and anchor rotations orthonormal.
 const u=norm(next.slice(0,3)),v=norm(next.slice(3,6).map((x,i)=>x-dot(next.slice(3,6),u)*u[i])),w=cross(u,v);
 return [...u,...v,...w];
}

export function rollView(m,angle){
 const c=Math.cos(angle),s=Math.sin(angle);return [0,1,2].map(i=>c*m[i]-s*m[i+3]).concat([0,1,2].map(i=>s*m[i]+c*m[i+3]),m.slice(6,9));
}

export function sphericalBlend(a,b,t){
 const dot=Math.max(-1,Math.min(1,a.reduce((s,x,i)=>s+x*b[i],0))),theta=Math.acos(dot);
 if(theta<1e-7)return b.slice();
 if(Math.PI-theta<1e-7){const p=rotateView(viewOrientation(),a,b,t);return transformView(p,a);}
 const v=a.map((x,i)=>(Math.sin((1-t)*theta)*x+Math.sin(t*theta)*b[i])/Math.sin(theta));
 return v;
}
