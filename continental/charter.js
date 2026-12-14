// The forum's current travel record remains authoritative. The file preview
// can be opened from the picker with #kingdom=nortfall, etc.
const charterRealms=[
 {key:'lumenaria',label:'Lumenaria',site:2,source:'f9'},
 {key:'nortfall',label:'Nortfall',site:21,source:'f37'},
 {key:'karanthia',label:'Karanthia',site:22,source:'f50'}
];
function charterOrigin(value){
 const key=String(value||'').trim().toLowerCase();
 const row=charterRealms.find((r,i)=>key===r.key||key===String(i+1)||key===political.countries.find(x=>x.id===i+1)?.name.toLowerCase());
 const site=row&&civLocation(row.site);
 return site?.source===row?.source&&site?site:null;
}
function charterField(site){
 const cell=site.id-1000000;
 const realm=polRecord(political.owners[cell]),prov=provinceRecord(political.provinceOwners[cell]);
 const lat=site.lat,lon=site.lon,climate=geoClimate(lat,lon);
 const box=$('charter-field')||destNode('section','',null);
 box.id='charter-field';box.replaceChildren();$('dispatch-head').after(box);
 $('office-kicker').textContent='Imperial land survey  ·  '+site.name;
 $('office-title').textContent=prov?.name||realm?.short||'Unclaimed territory';
 const nearest=political.locations.filter(x=>!x.parent&&x.lat!=null&&dispatch.network.net.names.has(x.id)&&(!realm||political.owners[trCell(x)]===realm.id))
 .map(x=>({x,km:trDistance(site,x)})).sort((a,b)=>a.km-b.km)[0];
 const stats=destNode('div','charter-readings','');
 function update(){
  const weather=RFWeather.at(lat,lon);
  stats.replaceChildren();
  for(const [title,v] of [['Local time',geoClock(geoTimeZone(lon)).slice(11,16)],['Weather',weather.condition.replaceAll('-',' ')],['Air',weather.temperature.toFixed(1)+' °C'],['Wind',Math.round(weather.windSpeed)+' km/h']]){
   const item=destNode('div','','');item.append(destNode('small','',title),destNode('strong','',v));stats.append(item);
  }
 }
 update();dispatch.surveyTimer=setInterval(update,30000);
 const info=destNode('p','charter-terrain',[realm?.short||'Unclaimed',climate.name,Math.abs(lat).toFixed(2)+'°'+(lat<0?'S':'N'),Math.abs(lon).toFixed(2)+'°'+(lon<0?'W':'E')].join('  ·  '));
 box.append(info,stats);
 if(nearest){
  const {x,km}=nearest;
  const b=destNode('button','charter-near','Nearest stop in realm · '+x.name+'  ·  '+Math.round(km).toLocaleString()+' km  ›');
  b.type='button';b.onclick=()=>officeOpen(x,'station',null,x);box.append(b);
 }
}
function charterClear(){
 clearInterval(dispatch.surveyTimer);$('charter-field')?.remove();
}
// A small seamless, static grain tile shared by every leather inset.
function charterLeather(){
 const tile=document.createElement('canvas'),n=192;tile.width=tile.height=n;
 const g=tile.getContext('2d'),img=g.createImageData(n,n);
 let seed=9381;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const layer=m=>{
  const values=Float32Array.from({length:m*m},rand);
  const at=(x,y)=>values[(y+m)%m*m+(x+m)%m];
  return (x,y)=>{
   x*=m/n;y*=m/n;const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);
   return (at(a,b)*(1-u)+at(a+1,b)*u)*(1-v)+(at(a,b+1)*(1-u)+at(a+1,b+1)*u)*v;
  };
 };
 const low=layer(7),skin=layer(55),fine=layer(110);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=skin(x,y),b=skin(x+1,y+1);
  const v=13+9*low(x,y)+6*fine(x,y)+21*(a-b)+6*(rand()-.5);
  img.data.set([v+1,v,v+1,255],4*(y*n+x));
 }
 g.putImageData(img,0,0);$('iae-lab').style.setProperty('--leather','url('+tile.toDataURL()+')');
}
