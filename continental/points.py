from pathlib import Path
p=Path('index.html')
s=p.read_text()
def fix(a,b):
 global s
 assert s.count(a)==1,a[:80]
 s=s.replace(a,b)
fix('#iae-lab #view.dispatch-open #transport-markers button{pointer-events:none}', '''#iae-lab #view #transport-markers .dispatch-point{pointer-events:auto!important;appearance:none;transition:none!important;touch-action:none;z-index:1}
#iae-lab #view #transport-markers .dispatch-point:disabled{pointer-events:none!important}
#iae-lab #view .living-face [hidden]{display:none!important}
#iae-lab #view .living-face img:not([hidden]){display:block;width:100%;height:100%;object-fit:cover}
#iae-lab #view #travel-pin,#iae-lab #view #travel-pin *{pointer-events:none!important}''')
fix("const gap=15+21*smooth(clamp((zoom-1)/1.15,0,1));","const gap=19+25*smooth(clamp((zoom-1)/1.15,0,1));")
fix("const px=(row.selected?1.95:row.minor?1.44:1.68)+.62*smooth(clamp((zoom-2.15)/2.35,0,1));","const px=(row.shown==='railway'&&!row.capital?3.25:2.4);")
fix(".53+(px-.53)*near",".66+(px-.66)*near")
fix("b.addEventListener('click',()=>{if(!b.hidden&&!b._drag)dispatchSelect(b._group[0].sites[0],b._group)});","""b.addEventListener('click',e=>{if(e.detail&&performance.now()-b._handled<700)return;
   if(!b.hidden&&!b.disabled&&(!e.detail||!b._drag))dispatchSelect(b._group[0].sites[0],b._group)});""")
fix("b._drag=false;b._start=e;","if(e.button!==0)return;b._drag=false;b._start=e;b._press=b._group;")
fix("b.onpointerup=b.onpointercancel=()=>{b._start=null};","""b.onpointerup=e=>{
    const a=b._start; b._start=null;
    if(!a||a.pointerId!==e.pointerId)return;
    b._handled=performance.now();
    if(b._drag){cv.dispatchEvent(new PointerEvent('pointerup',e));return}
    if(Math.hypot(a.clientX-e.clientX,a.clientY-e.clientY)<9){e.preventDefault();dispatchSelect(b._press[0].sites[0],b._press)}
   };
   b.onpointercancel=e=>{if(b._drag)cv.dispatchEvent(new PointerEvent('pointercancel',e));b._start=null};""")
fix('dispatch.pending=true;\n if(kind',"""dispatch.pending=true;dispatch.deadline=performance.now()+580;
 clearTimeout(dispatch.timer);dispatch.timer=setTimeout(()=>{if(dispatch.pending)officeDraw()},600);
 if(kind""")
fix('if(zoomAnchor?.flightStart!=null||Math.abs(Math.log(zoom/targetZoom))>.009){request();return}\n if(zoomAnchor&&cameraMoving){request();return}',"if(performance.now()<dispatch.deadline&&(zoomAnchor?.flightStart!=null||Math.abs(Math.log(zoom/targetZoom))>.009||zoomAnchor&&cameraMoving)){request();return}")
fix('function rfAcceptTravel(v){',"""let portraitAccount=0,portraitTime=-Infinity;
function refreshPortrait(){
 if(!rfEmbedded||!travelUser)return;
 if(portraitAccount!==travelUser){portraitAccount=travelUser;livingAvatar='';portraitTime=-Infinity}
 if(performance.now()-portraitTime<25000)return;
 portraitTime=performance.now();
 window.parent.postMessage({type:'rf-atlas-portrait-request',account:travelUser},DEST_FORUM);
}
window.addEventListener('message',e=>{
 if(!rfEmbedded||e.source!==window.parent||e.origin!==DEST_FORUM||e.data?.type!=='rf-atlas-portrait'||!travelUser||e.data.account!==travelUser)return;
 const url=livingURL(e.data.avatar);
 if(url&&url!==livingAvatar){livingAvatar=url;trPin();request()}
});
function rfAcceptTravel(v){""")
fix('travelUser=v.actor.account;travelActor={...v.actor};','travelUser=v.actor.account;travelActor={...v.actor};refreshPortrait();')
fix('img.dataset.url=url;img.hidden=!url;',"""img.referrerPolicy='no-referrer';img.dataset.url=url;img.hidden=!url;""")
p.write_text(s)
