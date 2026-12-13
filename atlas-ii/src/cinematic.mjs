// Atlas I camera equations adapted into pure Atlas II functions. Source: main/index.html lines 767–910. Settled lens only; edgeBlend represents the transition state. Relief-ray picking and manual tilt UI remain pending.
export function cinematicLens(w,h,zoom,{strength=2,edgeBlend=0,direction=[0,-1],manual=false,relief=0,descent=1}={}){
 if(!(w>0&&h>0&&zoom>=1&&Number.isFinite(zoom)))throw RangeError("Invalid viewport or zoom");
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x),smoother=x=>{x=clamp(x,0,1);return x*x*x*(10+x*(-15+6*x));};
 const z=Math.min(zoom,12),mag=Math.max(1,zoom/12),dim=Math.min(w,h),r=dim*.43*z;
 const u=clamp(Math.log(zoom)/Math.log(5.5),0,1),depression=90-55*u*(2-u);
 const focus=manual?0:smoother(u)*(1-edgeBlend),mix=direction.map(v=>v*(1-focus)),norm=Math.hypot(...mix),dn=Math.hypot(...direction);
 const ux=norm>1e-7?mix[0]/norm:dn>1e-7?direction[0]/dn:0,uy=norm>1e-7?mix[1]/norm:dn>1e-7?direction[1]/dn:-1;
 const dx=norm>1e-7?ux:0,dy=norm>1e-7?uy:0,amount=Math.min(strength,1),extra=Math.max(0,strength-1),extent=Math.abs(dx)*w+Math.abs(dy)*h;
 const a=extent*(.29-.24*extra),b=.68*r,soft=12/Math.max(1,r),padding=Math.min(a,b)-Math.log1p(Math.exp(-Math.abs(a-b)*soft))/soft;
 const f=clamp(Math.log(z)/Math.log(2.6),0,1),oldQ=-(r-Math.max(0,padding))*smooth(f*(2-f))*amount*Math.min(norm,1)/r;
 const focal=dim/(2*Math.tan(Math.PI/12)),d0=Math.hypot(1,focal/(dim*.43)),k=1/(1.055+(d0-1.055)/z**3),beta=Math.asin(k),edge=Math.atan(extent*.5*(.50-.22*extra)/focal);
 const tilt=Math.max(beta*.20,beta-edge)*(1-Math.exp(-5*Math.log(z)))*amount*Math.min(norm,1),newQ=-Math.sin(tilt)/k;
 const blend=descent*smooth(clamp((z-1)/.65,0,1)),rawQ=Math.abs(oldQ+(newQ-oldQ)*blend),surfaceRadius=1+Math.max(0,relief),minQ=surfaceRadius*Math.cos(depression*Math.PI/180),overlap=Math.max(0,.035-Math.abs(rawQ-minQ))/.035;
 const manualQ=Math.max(rawQ,minQ)+.035*.25*overlap**2*smoother((zoom-1)/.18);
 const endK=1/(1.055+(d0-1.055)/12**3),endBeta=Math.asin(endK),endExtent=Math.abs(ux)*w+Math.abs(uy)*h,endEdge=Math.atan(endExtent*.5*(.50-.22*extra)/focal);
 const endTilt=Math.max(endBeta*.20,endBeta-endEdge)*(1-Math.exp(-5*Math.log(12)))*amount*Math.min(dn,1),endQ=Math.min(.999,Math.sin(endTilt)/endK);
 const localQ=Math.min(.98,minQ),localAngle=Math.acos(clamp(localQ/surfaceRadius,0,1)),endAngle=Math.acos(clamp(endQ/surfaceRadius,0,1));
 const horizonAngle=localAngle+(endAngle-35*Math.PI/180)*smoother(Math.log(zoom)/Math.log(7.5))*smooth(edgeBlend);
 const q=manual?Math.min(.98,manualQ):edgeBlend===0?localQ:clamp(surfaceRadius*Math.cos(horizonAngle),0,.999);
 return {w,h,r:(r+(focal*k-r)*blend)*mag,k:k*blend,qx:-ux*q,qy:-uy*q,depression,zoom};
}

export function lensBasis(l){
 const {k,qx,qy}=l,c=Math.sqrt(Math.max(.0001,1-k*k*(qx*qx+qy*qy))),t=k*k/(1+c);
 return {d:[k*qx,k*qy,-c],x:[1-t*qx*qx,-t*qx*qy,k*qx],y:[-t*qx*qy,1-t*qy*qy,k*qy]};
}

export function lensRay(x,y,l){
 const {k,qx,qy}=l;if(k<.0001){x+=qx;y+=qy;const rr=x*x+y*y;return rr>1?null:[x,y,Math.sqrt(Math.max(0,1-rr))];}
 const c=Math.sqrt(Math.max(.0001,1-k*k*(qx*qx+qy*qy))),dot=x*qx+y*qy;
 let vx=qx+x-qx*k*k*dot/(1+c),vy=qy+y-qy*k*k*dot/(1+c),z=-c+k*k*dot;
 const il=1/Math.hypot(k*vx,k*vy,z);vx*=il;vy*=il;z*=il;
 const px=-z*vx,py=-z*vy,pz=k*(vx*vx+vy*vy),disc=1-px*px-py*py-pz*pz;
 if(disc<0||z>=0)return null;const d=Math.sqrt(Math.max(0,disc));return [px-k*vx*d,py-k*vy*d,pz-z*d];
}

export function projectLens(p,l,b=lensBasis(l)){
 if(l.k<.0001)return {x:p[0]-l.qx,y:p[1]-l.qy,z:p[2],depth:1};
 const k=l.k,v=[k*p[0],k*p[1],k*p[2]-1],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],depth=dot(v,b.d);
 if(depth<=1e-8)return null;
 return {x:dot(v,b.x)/(k*depth),y:dot(v,b.y)/(k*depth),z:(p[2]-k)/Math.sqrt(Math.max(1e-12,1+k*k-2*k*p[2])),depth};
}

export function cinematicFocus(point,currentYaw,l){
 // The default vertical lens has a central ray displaced from the viewing pole.
 // Solve the yaw/pitch representation without changing the geographic target.
 const hit=lensRay(0,0,l);if(!hit)return null;
 if(Math.abs(hit[0])>1e-7)throw Error("Vertical lens required for yaw/pitch focus");
 const yaw=Math.atan2(point[0],point[2]),delta=Math.atan2(Math.sin(yaw-currentYaw),Math.cos(yaw-currentYaw));
 return {yaw:currentYaw+delta,pitch:Math.asin(Math.max(-1,Math.min(1,point[1])))-Math.atan2(hit[1],hit[2])};
}

export function stepCinematicZoom(current,target,velocity,dt,pinch=false){
 const step=Math.max(0,Math.min(50,dt))/1000,omega=pinch?32:19,maxSpeed=pinch?9:5,x=Math.log(current),goal=Math.log(target),error=x-goal;
 if(Math.abs(error)<.00012&&Math.abs(velocity)<.002)return {zoom:target,velocity:0};
 const c=velocity+omega*error,decay=Math.exp(-omega*step);let next=goal+(error+c*step)*decay,v=(velocity-omega*c*step)*decay;
 const move=Math.max(-maxSpeed*step,Math.min(maxSpeed*step,next-x));if(Math.abs(move-(next-x))>1e-12){next=x+move;v=move/Math.max(step,1e-6);}
 if((error<0&&next>=goal)||(error>0&&next<=goal)||Math.abs(next-goal)<.00012)return {zoom:target,velocity:0};
 return {zoom:Math.exp(next),velocity:v};
}
