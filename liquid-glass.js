/* Cross-SUITE theme preference. No requests, media handling or playback changes. */
(() => {
 'use strict';
 const html=document.documentElement, key='musicSuiteAppearance';
 const read=()=>{try{return localStorage.getItem(key)==='classic'?'off':'on'}catch{return 'on'}};
 function apply(value){html.dataset.suiteGlass=value;const b=document.getElementById('suiteGlassToggle');if(b){b.textContent=value==='on'?'GLASS ON':'GLASS OFF';b.setAttribute('aria-pressed',String(value==='on'));b.title=value==='on'?'元の外観に戻す':'Liquid Glassの外観に切り替える';b.setAttribute('aria-label',b.title)}}
 apply(read());
 document.addEventListener('DOMContentLoaded',()=>{
   const target=document.querySelector('.top-right,.suite-nav,.skin-tools,.head-controls') || document.querySelector('main.guide>header,body>header');
   if(!target||document.getElementById('suiteGlassToggle'))return;
   const b=document.createElement('button');b.id='suiteGlassToggle';b.type='button';b.className='glass-toggle';target.appendChild(b);
   b.addEventListener('click',()=>{const next=html.dataset.suiteGlass==='on'?'off':'on';try{localStorage.setItem(key,next==='on'?'glass':'classic')}catch{}apply(next)});
   window.addEventListener('storage',e=>{if(e.key===key)apply(read())});
   apply(read());
 });
})();
