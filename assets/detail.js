(function(){
  'use strict';
  const id=document.body.dataset.classId,button=document.getElementById('favorite'),back=document.getElementById('back');
  const storageKey=document.body.dataset.storageKey||'hku-sem2-favorites';
  let state={};try{state=JSON.parse(decodeURIComponent(location.hash.slice(1)))}catch(e){}
  if(!state||typeof state!=='object'||Array.isArray(state))state={};
  let fav=[];try{fav=JSON.parse(localStorage.getItem(storageKey)||'[]')}catch(e){}
  if(Array.isArray(state.favorites))fav=state.favorites;fav=Array.isArray(fav)?[...new Set(fav.map(String).filter(x=>/^\d+$/.test(x)))]:[];
  const C=window.HKUCore, classes=window.HKU_DATA.classes;
  const warning=document.getElementById('favorite-site-conflict');
  function update(){
    const siteConflict=C.hasSiteConflict(classes,fav);
    warning.hidden=!siteConflict;
    warning.textContent=siteConflict?C.siteConflictMessage:'';
    state.favorites=fav;const hash=encodeURIComponent(JSON.stringify(state));back.href='../calendar.html#'+hash;button.textContent=fav.includes(id)?'已收藏 · 点击取消':'收藏这个班别';button.setAttribute('aria-pressed',String(fav.includes(id)));try{localStorage.setItem(storageKey,JSON.stringify(fav));history.replaceState(null,'','#'+hash)}catch(e){}}
  button.addEventListener('click',()=>{fav=fav.includes(id)?fav.filter(x=>x!==id):[...fav,id];update();});update();
})();
