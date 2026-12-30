'use strict';
window.MusicDJLight=(()=>{
 const validBpm=b=>Number.isFinite(b)&&b>=70&&b<=180;
 const fxModes=['off','classic','wave','rgb','wave-rgb'];
 function bind(deck,button,output,select,tempo,hint){
  const key='musicSuite:',read=(k,d)=>{try{return localStorage.getItem(key+k)??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(key+k,String(v))}catch{}};
  let engine=window.MusicBeatDJ.detector(),memory=window.MusicBeatDJ.tempoMemory(),division=Number(read('autoDj','0')),fx=read('lightFx','rgb'),manual=read('djTempo','auto'),background=false,lit=false,previous=[0,0],lastAttack=-Infinity,until=0;
  if(![0,1,2,3].includes(division))division=0;if(!fxModes.includes(fx))fx='rgb';if(!['auto','120','150','160'].includes(manual))manual='auto';
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')||{matches:false};
  function stop(){
   delete deck.dataset.djTempo;delete deck.dataset.djDivision;delete deck.dataset.bassPulse;deck.style.removeProperty('--dj-period');deck.style.removeProperty('--dj-cycle');lit=false;until=0;
  }
  function reset(){engine.reset();memory=window.MusicBeatDJ.tempoMemory();previous=[0,0];lastAttack=-Infinity;stop();display(null,false)}
  function pause(){stop();engine.reset();memory.resetCandidate();previous=[0,0];display(memory.current(),true)}
  function display(bpm,hold){
   const value=background?'BPM OFF':manual!=='auto'?manual+' BPM · FIXED':validBpm(bpm)?bpm+' BPM':'BPM WAIT';
   if(output.textContent!==value)output.textContent=value;output.dataset.hold=String(!!hold&&validBpm(bpm)&&manual==='auto');
  }
  function sync(){
   button.textContent=division===0?'Auto DJ OFF':division===1?'Auto DJ ON':'Auto DJ ×'+division;button.setAttribute('aria-pressed',String(division>0));button.title='OFF → 1拍 → 2連 → 3連';
   select.value=fx;tempo.value=manual;deck.dataset.lightFx=fx;
   for(const el of [button,select,tempo])el.disabled=background||reduced.matches;
   hint.textContent=background?'BG PLAY中はイルミネーションを停止します。':reduced.matches?'モーション低減設定により発光を停止しています。':division===0?'Auto DJ OFF：低音連動。':'AUTOは実音から推定。BPM固定も選べます。';
   stop();display(memory.current(),false);
  }
  button.addEventListener('click',()=>{division=(division+1)%4;save('autoDj',division);sync()});
  select.addEventListener('change',()=>{if(fxModes.includes(select.value)){fx=select.value;save('lightFx',fx);sync()}});
  tempo.addEventListener('change',()=>{if(['auto','120','150','160'].includes(tempo.value)){manual=tempo.value;save('djTempo',manual);sync()}});
  reduced.addEventListener?.('change',sync);
  function setBackground(v){background=!!v;reset();sync()}
  function sample(now,bands,active){
   if(!active||background||reduced.matches||document.hidden){if(lit||deck.dataset.djTempo)pause();return}
   const estimated=engine.sample(now,bands,true),data=memory.observe(now,estimated.bpm),bpm=manual==='auto'?data.bpm:Number(manual);
   display(data.bpm,data.holding);
   if(fx==='off'){stop();return}
   if(division>0&&validBpm(bpm)){
    delete deck.dataset.bassPulse;
    const tempoText=String(bpm),divText=String(division);
    if(deck.dataset.djTempo!==tempoText||deck.dataset.djDivision!==divText){
     deck.style.setProperty('--dj-period',(60/bpm/division)+'s');deck.style.setProperty('--dj-cycle',(16*60/bpm)+'s');deck.dataset.djTempo=tempoText;deck.dataset.djDivision=divText;
    }
    lit=true;return
   }
   // Auto DJの計測ができるまでは、実際の低域変化との穏やかな連動。
   if(deck.dataset.djTempo)stop();
   if(now>=until){delete deck.dataset.bassPulse;lit=false}
   const attack=bands.some((v,i)=>i<2&&v>.16&&v-previous[i]>.045);
   previous=[bands[0]||0,bands[1]||0];if(attack&&now-lastAttack>=430){lastAttack=now;until=now+240;deck.dataset.bassPulse='true';lit=true}
  }
  sync();return {sample,reset,pause,setBackground};
 }
 return {bind,validBpm};
})();
