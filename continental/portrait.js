(function(){
 'use strict';
 if(location.origin!=='https://reverse-folklore.forumotion.me'||window.top!==window||window.rfAtlasPortraitV1)return;
 window.rfAtlasPortraitV1=true;
 const atlas='https://danijeltepic5-sys.github.io';
 const safe=v=>{try{if(!v||typeof v!=='string')return '';const url=new URL(v,location.origin);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}};
 function source(raw){
  if(typeof raw!=='string')return '';
  if(raw.includes('<')){
   const t=document.createElement('template');t.innerHTML=raw;
   return safe(t.content.querySelector('img')?.getAttribute('src'));
  }
  return /^(https?:|\/)/i.test(raw)?safe(raw):'';
 }
 let cached=null;
 async function find(user,id){
  const photo=source(user.avatar)||source(user.avatar_url)||source(user.user_avatar)||source(document.querySelector('#fa_avatar img, #fa_usermenu img.avatar')?.src);
  if(photo)return photo;
  if(cached?.id===id)return cached.photo;
  try{
   const res=await fetch('/u'+id,{credentials:'same-origin',redirect:'error'});
   if(!res.ok)return '';
   const t=document.createElement('template');t.innerHTML=await res.text();
   const img=t.content.querySelector('#profile-advanced-right .mod-login-avatar img,#profile-advanced-right .avatar img,#profile-advanced-right .module img.avatar,.profile-avatar img,.avatar-big img,#profile-advanced-right .module:first-child img');
   const url=safe(img?.getAttribute('src'));if(url)cached={id,photo:url};return url;
  }catch{return ''}
 }
 window.addEventListener('message',async e=>{
  if(e.origin!==atlas||e.data?.type!=='rf-atlas-portrait-request')return;
  const f=document.getElementById('rf-atlas-frame'),user=window._userdata,id=Number(user?.user_id);
  if(!f||f.contentWindow!==e.source||!f.src.startsWith(atlas+'/reverse-folklore-atlas/')||!(id>0)||id!==e.data.account||!Number(user.session_logged_in))return;
  const username=String(user.username||document.querySelector('a[href*="logout"]')?.textContent.match(/\[\s*(.*?)\s*\]/)?.[1]||'').trim().slice(0,80);
  if(username)e.source.postMessage({type:'rf-atlas-portrait',account:id,username},atlas);
  const avatar=await find(user,id).catch(()=>'');
  if(avatar&&id===Number(window._userdata?.user_id)&&f.contentWindow===e.source)e.source.postMessage({type:'rf-atlas-portrait',account:id,avatar,username},atlas);
 });
})();
