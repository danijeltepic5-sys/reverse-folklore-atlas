// Periodic procedural pigment tile; does not alter geography or create new height data.
export function buildSurfaceTile(size=128){
 if(!Number.isInteger(size)||size<32||size>256||(size&(size-1)))throw RangeError("Power-of-two tile size required");
 const bytes=new Uint8Array(size*size*4);
 function noise(x,y,period,seed){
  const xx=x*period/size,yy=y*period/size,ix=Math.floor(xx),iy=Math.floor(yy),u=xx-ix,v=yy-iy;
  const a=u*u*(3-2*u),b=v*v*(3-2*v);
  function at(i,j){let h=Math.imul((i%period+period)%period+1,374761393)^Math.imul((j%period+period)%period+1,668265263)^Math.imul(seed,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
  return (at(ix,iy)*(1-a)+at(ix+1,iy)*a)*(1-b)+(at(ix,iy+1)*(1-a)+at(ix+1,iy+1)*a)*b;
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;
  const broad=noise(x,y,4,5),mid=noise(x,y,8,17),fine=noise(x,y,16,41),grain=noise(x,y,32,71);
  bytes[i]=Math.round(255*(.48*broad+.32*mid+.20*fine));
  bytes[i+1]=Math.round(255*(.55*mid+.3*fine+.15*grain));
  bytes[i+2]=Math.round(255*(.45*fine+.55*grain));
  bytes[i+3]=255;
 }
 return bytes;
}

export function sharedCornerRelief(mesh,canon){
 const sum=new Float64Array(mesh.corners.length),count=new Uint16Array(mesh.corners.length),water=new Uint8Array(mesh.corners.length);
 for(const c of mesh.cells)for(const k of c.cornerIds){if(canon?.land?.[c.id]){sum[k]+=Math.max(0,Math.min(1,canon.relief[c.id]));count[k]++;}else water[k]=1;}
 return Float32Array.from(sum,(v,k)=>!water[k]&&count[k]?v/count[k]:0);
}
