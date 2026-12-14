from pathlib import Path
import hashlib,re,sys
root=Path(__file__).resolve().parent
base=Path(sys.argv[1] if len(sys.argv)>1 else root.parent)
s=Path('Imperial-Atlas-Continental.html').read_text()
assert hashlib.sha256(s.encode()).hexdigest()=='bb40a8a5e34c69f7ea71854b47d54df09c79db40b03514c77ff352fd07012f3a'
def change(old,new):
 global s
 assert s.count(old)==1,(old[:45],s.count(old))
 s=s.replace(old,new)
for i in range(1,4):
 name=f'iae-assets-{i}.js'
 change('<script>'+(base/name).read_text()+'</script>',f'<script src="{name}"></script>')
p=(root/'passage.js').read_text()
a=s.index('(function(){\n if(rfEmbedded||window.parent')
b=s.index('\n})();',a)+6
def segment(x,y):return p[p.index(x):p.index(y,p.index(x))]
live='(function(){\n'+segment(" const view=$('view')"," const fragment=").replace('preview traveller','traveller')
live+="""
 let trip=null,follow=false,auto=true,grid='auto',current=null,start=null;
 const foot=document.createElement('div');foot.id='dispatch-foot';
 $('office-begin').before(foot);foot.append($('office-begin'),$('office-post'));
 const validate=officeValidate;
 officeValidate=function(){
  validate();
  const plan=officeSelected!==''?officePlans[Number(officeSelected)]:null;
  ticketLedger(plan);
  if(plan?.legs)$('office-begin').textContent='Estimate · book each leg';
  $('office-post').textContent='Register ↗';
 };
"""
live+=segment(' let sea=null',' function locate()').replace('seaPoint(Date.now())','seaPoint(rfNow())').replace('const pos=livingCoords(trState());if(!pos)return;',"""const pos=livingCoords(trState());if(!pos||!current){$('ct-report').textContent='Sign in through the forum for your location.';return;}""")
live+="""
 $('ct-locate').onclick=()=>{panel(false);if(!current)return;officeClose();destinationClose();RF26_closeTicket();trLocate();follow=!!trip};
 function sync(){
  const state=trState();
  current=state?.current;
  const journey=state?.journey||null;
  if(journey?.id!==trip?.id){trip=journey;sea=null;window.ctShip=null;follow=false;startGlide();request()}
  const label=trip?'◈ Follow '+trip.to.name:current?'◈ '+current.name:'';
  $('ct-locate').hidden=!current;
  if($('ct-locate').textContent!==label)$('ct-locate').textContent=label;
  report();
 }
 sync();setInterval(sync,800);
})();
"""
s=s[:a]+live+s[b:]
s=s.replace('#ct-office-begin','#office-begin')
change("if(kind==='station'&&current&&current!==root.id&&!rfEmbedded)return throughTickets(current,root.id);","if(kind==='station'&&current&&current!==root.id)return throughTickets(current,root.id);")
change("kind==='station'&&officePlans[0]?.legs","kind==='station'&&officePlans[0]?.legs")
change(":'Through ticket';",":'Route estimate';")
change("Choose a station on the map for a through ticket.","Select a station to preview the full route. Purchase each leg at departure.")
change("From '+civLocation(p.fromId).name","Estimate from '+civLocation(p.fromId).name")
change('</head><body><main id="iae-lab">','''<style>
html.rf-stage-embed #iae-lab #iae-open{left:10px!important;bottom:13px!important;transform:none!important}
html.rf-stage-embed #iae-lab #ct-dock{right:10px;transform:none}
html.rf-stage-embed #iae-lab #ct-panel{right:0;transform:none}
#iae-lab #ct-locate[hidden]{display:none!important}
</style><meta name="atlas-release" content="Charter"></head><body><main id="iae-lab">''')
assert "account:900000001,character:'You'" not in s and 'rf-charter-preview' not in s and 'ctPosition=' not in s
Path('hosted.html').write_bytes(s.encode())
print(len(s),hashlib.sha256(s.encode()).hexdigest())
# Split immutable art from the HTML so returning visits can reuse cached files.
import base64
folder=Path('charter-v1');folder.mkdir(exist_ok=True)
def sky(m):
 data=base64.b64decode(m[1]);name=hashlib.sha256(data).hexdigest()[:14]+'.webp'
 (folder/name).write_bytes(data);return 'charter-v1/'+name
s=re.sub('data:image/webp;base64,([A-Za-z0-9+/=]{2600000,})',sky,s)
chunks=[];assets=[]
def extract(m):
 data=m[2];pos=sum(map(len,chunks));chunks.append(data)
 return 'window.__charterData.slice(%d,%d)'%(pos,pos+len(data))
k=s.index('<script>window.__rfAtlasImages[0]')
pack=re.compile(r"""(["'])((?:data:image/[a-z]+;base64,)?[a-zA-Z0-9+/=]{12000,})\1""")
body=pack.sub(extract,s[k:])
data=''.join(chunks)
for i in range(0,len(data),2300000):
 part='window.__charterData'+('+=' if i else '=')+'"'+data[i:i+2300000]+'";'
 name=hashlib.sha256(part.encode()).hexdigest()[:14]+'.js'
 (folder/name).write_text(part)
 assets.append('<script src="charter-v1/'+name+'"></script>')
s=s[:k]+''.join(assets)+body
s=s.replace('</body></html>','<script>delete window.__charterData;</script></body></html>')
Path('index.html').write_text(s)
