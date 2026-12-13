// Imperial Atlas II — isolated spherical topology, prototype v0.1.
// Cell IDs are deterministic for this implementation, not compatible with live Atlas I.
// No rendering, external dependencies, networking or production integration.
export function buildGlobe(level = 5) {
  if (!Number.isInteger(level) || level < 0 || level > 5) throw new RangeError("level must be an integer from 0 to 5");
  const phi = (1 + Math.sqrt(5)) / 2;
  const norm = v => { const d = Math.hypot(...v); return v.map(x => x / d); };
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sub = (a,b) => a.map((x,i)=>x-b[i]);
  const vertices = [[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(norm);
  let faces = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  for(let s=0;s<level;s++){
    const cache = new Map();
    const mid=(a,b)=>{
      const key=a<b?`${a}:${b}`:`${b}:${a}`;
      if(cache.has(key))return cache.get(key);
      const id=vertices.length;
      vertices.push(norm(vertices[a].map((x,i)=>x+vertices[b][i])));
      cache.set(key,id);return id;
    };
    const next=[];
    for(const [a,b,c] of faces){
      const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
      next.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);
    }
    faces=next;
  }
  const incident=vertices.map(()=>[]);
  const links=vertices.map(()=>new Set());
  const corners=faces.map(([a,b,c],i)=>{
    incident[a].push(i);incident[b].push(i);incident[c].push(i);
    links[a].add(b).add(c);links[b].add(a).add(c);links[c].add(a).add(b);
    const n=norm(cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a])));
    return dot(n,vertices[a])>0?n:n.map(x=>-x);
  });
  const cells=vertices.map((center,id)=>{
    const reference=Math.abs(center[2])<0.9?[0,0,1]:[0,1,0];
    const u=norm(cross(reference,center)),v=cross(center,u);
    const angle=p=>Math.atan2(dot(p,v),dot(p,u));
    const cornerIds=incident[id].sort((a,b)=>angle(corners[a])-angle(corners[b]));
    // neighbors[k] shares the edge from cornerIds[k] to cornerIds[k+1].
    const neighbors=cornerIds.map((f,k)=>{
      const g=cornerIds[(k+1)%cornerIds.length];
      return faces[f].find(x=>x!==id&&faces[g].includes(x));
    });
    if(neighbors.some(x=>x===undefined)||new Set(neighbors).size!==links[id].size)throw new Error(`Invalid ring at cell ${id}`);
    return {id,center,cornerIds,neighbors};
  });
  return {level,vertices,faces,corners,cells};
}

export function validateGlobe(mesh){
  const {level,vertices,faces,corners,cells}=mesh;
  const expected=10*4**level+2;
  const assert=(condition,message)=>{if(!condition)throw new Error(message);};
  assert(vertices.length===expected&&cells.length===expected,"Cell count");
  assert(faces.length===20*4**level&&corners.length===faces.length,"Face count");
  assert([...vertices,...corners].every(v=>v.every(Number.isFinite)&&Math.abs(Math.hypot(...v)-1)<1e-12),"Unit sphere");
  const edges=new Map();
  const faceKeys=new Set();
  for(const f of faces){
    const key=[...f].sort((a,b)=>a-b).join(":");
    assert(new Set(f).size===3&&!faceKeys.has(key),"Duplicate or degenerate face");faceKeys.add(key);
    for(let i=0;i<3;i++){
      const a=f[i],b=f[(i+1)%3],k=a<b?`${a}:${b}`:`${b}:${a}`;
      const e=edges.get(k)||{count:0,orientation:0};
      e.count++;e.orientation+=a<b?1:-1;edges.set(k,e);
    }
  }
  assert([...edges.values()].every(e=>e.count===2&&e.orientation===0),"Closed oriented manifold");
  assert(vertices.length-edges.size+faces.length===2,"Euler characteristic");
  let pentagons=0,hexagons=0;
  for(const cell of cells){
    const {id,neighbors,cornerIds}=cell;
    assert(neighbors.length===cornerIds.length&&new Set(neighbors).size===neighbors.length,"Cell ring");
    if(neighbors.length===5)pentagons++;else if(neighbors.length===6)hexagons++;else throw new Error("Invalid valence");
    for(let k=0;k<neighbors.length;k++){
      const n=neighbors[k],other=cells[n],j=other.neighbors.indexOf(id);
      assert(j>=0,"Reciprocal adjacency");
      assert(cornerIds[k]===other.cornerIds[(j+1)%other.cornerIds.length]&&cornerIds[(k+1)%cornerIds.length]===other.cornerIds[j],"Shared edge orientation");
    }
  }
  assert(pentagons===12&&hexagons===expected-12,"Pentagon/hexagon counts");
  const visited=new Set([0]),queue=[0];
  for(let i=0;i<queue.length;i++)for(const n of cells[queue[i]].neighbors)if(!visited.has(n)){visited.add(n);queue.push(n);}
  assert(visited.size===expected,"Connected graph");
  return {level,cells:expected,pentagons,hexagons,triangles:faces.length,edges:edges.size,euler:2,connected:true};
}
