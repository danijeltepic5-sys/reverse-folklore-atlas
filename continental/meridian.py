from pathlib import Path
p=Path('index.html')
s=p.read_text()
def fix(a,b):
 global s
 assert s.count(a)==1,a[:65]
 s=s.replace(a,b)
def span(a,b,v):
 global s
 i=s.index(a);j=s.index(b,i)
 s=s[:i]+v+s[j:]
fix('let portraitAccount=0','let portraitName="",portraitAccount=0')
fix("portraitAccount=travelUser;livingAvatar='';","portraitAccount=travelUser;livingAvatar='';portraitName='';")
fix("const url=livingURL(e.data.avatar);\n if(url&&url!==livingAvatar){livingAvatar=url;trPin();request()}","""const url=livingURL(e.data.avatar);
 if(typeof e.data.username==='string')portraitName=e.data.username.trim().slice(0,80);
 if(url)livingAvatar=url;
 trPin();request();""")
fix("const sig=a.character+'|'+trSummary(s)","const display=self&&portraitAccount===a.account&&portraitName?portraitName:a.character;const sig=display+'|'+trSummary(s)")
fix("fallback.textContent=a.character.slice(0,2).toUpperCase();n.querySelector('.living-name').textContent=a.character;n.title=a.character","fallback.textContent=display.slice(0,2).toUpperCase();n.querySelector('.living-name').textContent=display;n.title=display")
fix("function trSelectHex(j){if(civPlace)return;const w=territoryWorld(),r=visibleTravelDestination(j,w);","""function trSelectHex(j,x,y){
 if(civPlace)return;
 const w=territoryWorld();
 let r=visibleTravelDestination(j,w);
 if(r&&r.id<1000000&&dispatch.places.has(r.id)&&Number.isFinite(x)){
  const i=travelRepresentatives(w)[j];
  if(i<0||!TR_GRAPH[i])return;
  r=trHex(i);
 }
 """)
fix('const gap=19+25*smooth(clamp((zoom-1)/1.15,0,1));','const gap=22+26*smooth(clamp((zoom-1)/1.15,0,1));')
fix("const side=Math.round(gap)+'px';","""const side=Math.round(gap)+'px';
  const size=Math.round(8+17*smooth(clamp((zoom-1)/1.15,0,1)))+'px';
  if(b.style.getPropertyValue('--diam')!==size)b.style.setProperty('--diam',size);
  if(b.dataset.mode!==hit.shown)b.dataset.mode=hit.shown;
  b.classList.toggle('marked',hit.selected);""")
span(' const near=smooth(clamp((zoom-1)/1.15,0,1));\n for(const row of nodes)', ' c.globalAlpha=1;\n}', '')
fix("if(zooming&&adaptive&&mobileDevice){if(!zoomRenderScale)zoomRenderScale=Math.max(scale*.82,Math.min(scale,1.5));","if(mobileDevice&&adaptive&&zooming){if(!zoomRenderScale)zoomRenderScale=Math.min(scale,1.05);")
fix("goal=Math.min(dpr,limit,","goal=Math.min(mobileDevice&&adaptive?1.45:dpr,limit,")
fix("Math.min(window.devicePixelRatio||1,1.5)","Math.min(window.devicePixelRatio||1,mobileDevice?1.15:1.5)")
fix("function ink(rows,color,r,gap,speed,reverse=false){if(!rows.length)return;","function ink(rows,color,r,gap,speed,reverse=false){if(!rows.length||mobileDevice&&atlasInput()&&r<1.1)return;")
fix('mobileDevice?68:40','mobileDevice?100:40')
fix('const scale=orbital+(deep-orbital)*mix;', 'const scale=orbital+(deep-orbital)*mix;')
span('function destinationPosition(forceHide=false)', 'function destinationOpen(id,source=null)',"""function destinationPosition(forceHide=false){
 if(!destinationId)return;
 if(forceHide||$('iae-drawer').classList.contains('is-open')){destHide();return}
 if(!destinationShown){
  $('destination-dialog').hidden=false;destinationShown=true;destinationSource=null;destinationPendingMorph=false;
 }
}
""")
fix("if(!destinationLocal)steadyInspect();","if(!destinationLocal)steadyInspect();")
fix('</head><body>',"""<style>
#iae-lab #view .living-pin{width:max-content;max-width:150px;scale:1!important;transition:none!important}
#iae-lab #view .living-pin .living-face{width:44px!important;height:44px!important;min-width:44px;min-height:44px;box-sizing:border-box;flex:none;transform:none!important;scale:1!important}
#iae-lab #view .living-name{font:600 14px Georgia;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#iae-lab #view #transport-markers .dispatch-point:before{content:'';position:absolute;pointer-events:none;left:50%;top:50%;width:var(--diam);height:var(--diam);box-sizing:border-box;transform:translate(-50%,-50%);border-radius:50%;border:2px solid #f1d59b;background:radial-gradient(circle,#ffe7b0 0 17%,#291d17 22% 50%,#b98248 53%,#402416 65%);box-shadow:0 1px 3px #000b;transition:transform .16s,box-shadow .16s,filter .16s}
#iae-lab #view .dispatch-point[data-mode=ship]:before{background:center/86% no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cg stroke='%23fff0ba' stroke-width='2' fill='none'%3E%3Ccircle cx='12' cy='5' r='2.5'/%3E%3Cpath d='M12 8V21M7 10H17M3 13Q4 20 12 21Q20 20 21 13M2 17L3 13L7 15M17 15L21 13L22 17'/%3E%3C/g%3E%3C/svg%3E") #113f56!important;border-color:#a4ddeb!important}
#iae-lab #view .dispatch-point[data-mode=portal]:before{background:radial-gradient(circle,#fff4ed 0 11%,#642b63 18% 36%,#dfaeeb 40% 48%,#331831 53%)!important;border-color:#d4b0eb!important}
#iae-lab #view #transport-markers .dispatch-point.marked:before{outline:1px solid #fff2c1;outline-offset:2px}
#iae-lab #view #transport-markers .dispatch-point:is(:active,:focus-visible):before{transform:translate(-50%,calc(-50% - 5px)) scale(1.15);box-shadow:0 0 14px #ffe6a6;filter:brightness(1.45)}
@media(hover:hover){
 #iae-lab #view #transport-markers .dispatch-point:hover:before{transform:translate(-50%,calc(-50% - 6px)) scale(1.15);box-shadow:0 0 13px #ffe6a6,0 7px 4px #0009;filter:brightness(1.45)}
 #iae-lab #view .civ-pin:hover .civ-medallion{translate:0 -6px;filter:brightness(1.35) drop-shadow(0 0 6px #ffdd94)}
}
#iae-lab #view #civ-markers .civ-pin,#iae-lab #view #civ-markers .civ-medallion{width:48px!important;height:48px!important;box-sizing:border-box}
#iae-lab #view .civ-pin-label{pointer-events:none}
#iae-lab #view .dispatch-point[data-town]:after{top:calc(50% + 16px)}
#iae-lab #view #destination-dialog:not([hidden]){display:block;position:absolute;inset:50% 12px auto auto;width:min(360px,92%);height:min(460px,90%);translate:0 -50%;z-index:66;--dx:108%;--dy:0px;--kick:-8px;--lift:0px;animation:drawer-run .54s both}
#iae-lab #view #destination-pointer{display:none}
#iae-lab #view #destination-dialog #destination-card{grid-template-rows:59px 24px minmax(0,1fr) auto;box-sizing:border-box;transform:none!important}
#iae-lab #view #destination-dialog #destination-hero #destination-emblem:not([hidden]){left:30px;top:50%;width:32px;height:32px;font-size:19px}
#iae-lab #view #destination-dialog #destination-heading{left:58px;top:50%;bottom:auto;transform:translateY(-50%);right:48px}
#iae-lab #view #destination-dialog #destination-hero:before{display:none}
#iae-lab #view #destination-dialog #destination-footer{display:flex;flex-wrap:nowrap;overflow:auto;scrollbar-width:thin}
#iae-lab #view #destination-dialog #destination-footer>*{flex:0 0 auto;min-height:32px;padding:6px 9px}
@media(orientation:portrait),(max-width:650px){
 #iae-lab #view #destination-dialog:not([hidden]){inset:auto auto 10px 50%;translate:-50% 0;width:min(94%,560px);height:min(305px,44%);--dx:0px;--dy:110%;--kick:0px;--lift:-8px}
 #iae-lab #view #destination-dialog #destination-content{display:block}
 #iae-lab #view #destination-dialog #destination-children{display:flex;flex-wrap:nowrap;overflow-x:auto}
}
@media(prefers-reduced-motion:reduce){#iae-lab #view #destination-dialog:not([hidden]){animation:none}}
</style></head><body>""")
p.write_text(s)
