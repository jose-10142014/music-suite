'use strict';
(() => {
const $=id=>document.getElementById(id), fxAudio=$('audio'), directAudio=$('backgroundAudio');
const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let audio=fxAudio, background=false;
const ext=/\.(mp3|flac|m4a|aac|wav|ogg|opus|aiff|alac|aif|wma)$/i;
const playlist=[]; let current=null, objectUrl=null, serial=0, shuffle=false, repeat=0, eightD=false, ctx, analyser, pan, volumeNode, filters, soundFx, stereoLevels, bins, blockedAudio=false, previousTime=0, playRequest=0;
const presets={flat:[0,0,0],voice:[-3,4,1],bass:[4,0,0],hibass:[7,-1,0],live:[6,0,2],club:[4,-1,3],loudness:[4,-1,3],vintage:[1,2,-4]};
const read=(key,fallback)=>{try{return localStorage.getItem('musicSuite:'+key)??fallback}catch{return fallback}};
const write=(key,val)=>{try{localStorage.setItem('musicSuite:'+key,String(val))}catch{}};
const message=s=>$('status').textContent=s;
const fmt=n=>Number.isFinite(n)&&n>=0?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'0:00';
const mode=s=>$('mode').textContent=s;
const pressed=(id,v)=>$(id).setAttribute('aria-pressed',String(v));
const bars=Array.from({length:12},()=>{const x=document.createElement('div');x.className='bar';x.append(document.createElement('i'),document.createElement('b'));$('meter').append(x);return x});
let vu,vis,dj,beatAnalyser,beatBins,levels=Array(12).fill(0),peaks=Array(12).fill(0);
function draw(ts=performance.now()) {
 const delta=Math.min(.15,Math.max(.01,(ts-previousTime)/1000));previousTime=ts;
 const active=!background&&!!analyser&&ctx?.state==='running'&&!audio.paused&&!audio.ended;
 const freq=[36,66,120,220,400,730,1350,2450,4200,6500,10000,14500,22000];
 if(active) analyser.getByteFrequencyData(bins);
 const raw=bars.map((_,i)=>{if(!active)return 0;const lo=Math.min(bins.length-1,Math.floor(freq[i]*analyser.fftSize/ctx.sampleRate));const hi=Math.min(bins.length,Math.max(lo+1,Math.ceil(freq[i+1]*analyser.fftSize/ctx.sampleRate)));let total=0;for(let j=lo;j<hi;j++)total+=bins[j];return Math.min(1,Math.pow(total/(255*Math.max(1,hi-lo)),.8));});
 bars.forEach((bar,i)=>{levels[i]=Math.max(raw[i],levels[i]-delta*1.4);peaks[i]=Math.max(levels[i],peaks[i]-delta*.55);bar.firstChild.style.clipPath='inset('+((1-levels[i])*100)+'% 0 0 0)';bar.lastChild.style.bottom=peaks[i]>0?Math.min(98,peaks[i]*100)+'%':'0';bar.lastChild.style.opacity=peaks[i]>0?'1':'0'});
 let djBands=raw;
 if(active&&beatAnalyser){
  beatAnalyser.getFloatFrequencyData(beatBins);
  const hz=ctx.sampleRate/beatAnalyser.fftSize;
  djBands=[[40,100],[100,230]].map(([low,high])=>{let db=-100;for(let j=Math.max(1,Math.ceil(low/hz));j<=Math.min(beatBins.length-1,Math.floor(high/hz));j++)db=Math.max(db,beatBins[j]);return Math.max(0,Math.min(1,(db+90)/90));});
 }
 dj?.sample(ts,djBands,active);
 vis?.paint(levels,active,delta,!!vu?.enabled,raw);vu?.paint(active&&stereoLevels?stereoLevels():null,delta);
 if(pan&&ctx)pan.pan.setTargetAtTime(eightD&&active?Math.sin(ts/16000*Math.PI*2)*.85:0,ctx.currentTime,.05);
}
try{vu=window.RadioVU?.make($('meter'),$('displayMeter'),()=>draw());vis=window.RadioVisualFX?.make($('meter'),$('visualFxToggle'),()=>draw())}catch{}
try{dj=window.MusicDJLight?.bind(document.querySelector('.deck'),$('autoDj'),$('bpmValue'),$('lightFX'),$('djTempo'),$('djHint'))}catch{}
let tick=0;function animate(ts){if(!document.hidden&&ts-tick>45){draw(ts);tick=ts}requestAnimationFrame(animate)}requestAnimationFrame(animate);
function setEq(){
 const eq=$('eq').value;write('eq',eq);
 if(!ctx||!filters)return;
 const values=eq==='loudness'&&window.RadioSoundEffects?window.RadioSoundEffects.loudness(Number($('volume').value)/100):presets[eq]||presets.flat;
 filters.forEach((f,i)=>f.gain.setTargetAtTime(values[i],ctx.currentTime,.04));
 soundFx?.setMode(eq);
}
function setVolume(){const v=Number($('volume').value)/100;$('volumeValue').textContent=Math.round(v*100)+'%';write('volume',v);if(!background&&volumeNode)volumeNode.gain.setTargetAtTime(v,ctx.currentTime,.025);else if(!ios||!background)audio.volume=v;}
async function ensureAudio(){
 if(background||blockedAudio)return;
 if(ctx){if(ctx.state==='suspended')await ctx.resume();return}
 const C=window.AudioContext||window.webkitAudioContext;
 if(!C){blockedAudio=true;message('この端末では音質効果を使用できません。通常再生します。');return}
 try{
  ctx=new C();const source=ctx.createMediaElementSource(fxAudio);
  filters=[['lowshelf',85],['peaking',1200],['highshelf',7000]].map(([type,hz])=>{const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;return f});
  source.connect(filters[0]);beatAnalyser=ctx.createAnalyser();beatAnalyser.fftSize=2048;beatAnalyser.smoothingTimeConstant=.10;beatBins=new Float32Array(beatAnalyser.frequencyBinCount);source.connect(beatAnalyser);filters[0].connect(filters[1]);filters[1].connect(filters[2]);
  const sum=ctx.createGain();soundFx=window.RadioSoundEffects?.create(ctx,filters[2],sum);if(!soundFx)filters[2].connect(sum);
  pan=ctx.createStereoPanner?.();const output=ctx.createDynamicsCompressor();if(pan){sum.connect(pan);pan.connect(output)}else sum.connect(output);
  analyser=ctx.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.75;bins=new Uint8Array(analyser.frequencyBinCount);output.connect(analyser);
  volumeNode=ctx.createGain();analyser.connect(volumeNode);volumeNode.connect(ctx.destination);stereoLevels=window.RadioVU?.audioTap(ctx,analyser);audio.volume=1;
  setEq();setVolume();await ctx.resume();
 }catch(e){blockedAudio=true;message('音質効果の初期化に失敗しました。再生状態を確認してください。');if(ctx?.state==='suspended')try{await ctx.resume()}catch{}}
}
function render(){
 const q=$('search').value.trim().toLowerCase();
 const visible=playlist.filter(t=>[t.title,t.artist,t.album].join(' ').toLowerCase().includes(q));
 $('count').textContent=String(playlist.length);$('tracks').replaceChildren();
 for(const t of visible){
  const row=document.createElement('button');row.className='track'+(current===t?' active':'');row.type='button';row.setAttribute('role','listitem');
  const number=document.createElement('span');number.textContent=String(playlist.indexOf(t)+1).padStart(2,'0');
  const name=document.createElement('span');name.className='name';name.textContent=t.title;
  if(t.artist||t.album){const detail=document.createElement('small');detail.textContent=[t.artist,t.album].filter(Boolean).join(' / ');name.append(detail)}
  const badge=document.createElement('span');badge.className='source';badge.textContent='LOCAL';
  row.append(number,name,badge);row.setAttribute('aria-label',t.title+'を再生');row.addEventListener('click',()=>choose(t));$('tracks').append(row);
 }
 $('empty').hidden=visible.length>0; if(!visible.length&&q)$('empty').textContent='検索条件に一致する曲がありません。';else if(!visible.length)$('empty').textContent=playlist.length?'この音源には曲がありません。':'MP3 / FLAC / M4A / WAV などを追加できます。ファイルはアップロードされません。';
}
function addFiles(files){
 let added=0;
 for(const f of files){if(!f.type.startsWith('audio/')&&!ext.test(f.name))continue;
  const identity=[f.name,f.size,f.lastModified,f.webkitRelativePath].join('|');if(playlist.some(t=>t.identity===identity))continue;
  playlist.push({id:'local-'+(++serial),title:f.name.replace(/\.[^.]+$/,''),artist:'',album:f.webkitRelativePath?.split('/').slice(0,-1).join(' / ')||'',kind:'local',file:f,identity});added++;
 }
 render();message(added?added+'曲追加しました。曲を選ぶと再生します。':'追加できる音楽ファイルがありません（重複を除外）。');
}
function mediaState(state){try{if(navigator.mediaSession)navigator.mediaSession.playbackState=state}catch{}}
function mediaInfo(){
 try{
  if(!navigator.mediaSession)return;
  navigator.mediaSession.metadata=current?new MediaMetadata({title:current.title,artist:current.artist||'MUSIC SUITE',album:current.album||'MUSIC SUITE'}):null;
 }catch{}
}
function mediaPosition(){try{if(Number.isFinite(audio.duration)&&audio.duration>0&&audio.currentTime>=0&&audio.currentTime<=audio.duration)navigator.mediaSession?.setPositionState({duration:audio.duration,position:audio.currentTime,playbackRate:audio.playbackRate})}catch{}}
function sessionPlayback(){try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}}
function updatePlaybackMode(){
 pressed('backgroundMode',background);$('backgroundMode').textContent=background?'BG PLAY ON':'BG PLAY OFF';
 for(const id of ['eq','eightD','displayMeter','visualFxToggle','autoDj','lightFX','djTempo'])$(id).disabled=background;
 $('volume').disabled=background&&ios;
 $('playbackHint').textContent=background?'バックグラウンド優先：音質効果・スペクトラム・Auto DJ OFF。'+(ios?'音量はiPhone本体で調節。':''):'音質効果・スペクトラム優先：iPhoneでは画面ロック時に音が止まる場合があります。';
 dj?.setBackground(background);setVolume();if(background)sessionPlayback();
}
async function switchPlayback(){
 const old=audio, src=old.getAttribute('src'), position=old.currentTime, wasPlaying=!old.paused&&!old.ended;
 ++playRequest;old.pause();old.removeAttribute('src');old.load();
 background=!background;write('background',background);audio=background?directAudio:fxAudio;
 if(src){audio.src=src;try{audio.currentTime=position}catch{const target=audio;target.addEventListener('loadedmetadata',()=>{if(audio===target&&target.getAttribute('src')===src)try{target.currentTime=position}catch{}},{once:true})}}
 updatePlaybackMode();if(wasPlaying)await play();else{seekDisplay();mediaState(current?'paused':'none')}
}
function stopTrack(){dj?.reset();++playRequest;audio.pause();try{audio.currentTime=0}catch{};mode('STOP');mediaState(current?'paused':'none');$('play').textContent='▶';$('play').setAttribute('aria-label','再生');}
function clearAudio(){stopTrack();audio.removeAttribute('src');audio.load();if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}}
async function play(){if(!current){if(playlist[0])return choose(playlist[0]);message('先に音楽ファイルを追加してください。');return}
 const req=++playRequest;try{sessionPlayback();const ready=ensureAudio();const started=audio.play();await Promise.all([ready,started]);if(req===playRequest){mode('PLAY');message('再生中');}}catch(e){if(req===playRequest){mode('ERROR');message('再生できません。ファイル形式や接続・ログイン状態を確認してください。')}}
}
async function choose(t){if(current!==t||!audio.getAttribute('src')){clearAudio();current=t;audio.src=(objectUrl=URL.createObjectURL(t.file));$('title').textContent=t.title;$('artist').textContent=[t.artist,t.album].filter(Boolean).join(' / ')||('LOCAL FILE');render();mediaInfo();}await play()}
function step(dir,ended=false){
 if(!playlist.length)return;
 if(ended&&repeat===1&&current){audio.currentTime=0;play();return}
 let i=playlist.indexOf(current);
 if(shuffle&&playlist.length>1){const others=playlist.filter(t=>t!==current);choose(others[Math.floor(Math.random()*others.length)]);return}
 let j=i+dir;if(ended&&j>=playlist.length&&repeat===0){mode('END');mediaState('paused');return}
 if(j<0||j>=playlist.length)j=(j+playlist.length)%playlist.length;
 choose(playlist[j]);
}
function set8D(){pressed('eightD',eightD);$('eightD').textContent='8D AUDIO '+(eightD?'ON':'OFF');write('8d',eightD);}
function setRepeat(){pressed('repeat',repeat!==0);$('repeat').textContent=['REPEAT OFF','REPEAT ONE','REPEAT ALL'][repeat];write('repeat',repeat)}
function setShuffle(){pressed('shuffle',shuffle);write('shuffle',shuffle)}
function skin(){document.body.dataset.skin=$('skin').value;write('skin',$('skin').value)}
$('add').onclick=()=>$('file').click();$('folder').onclick=()=>$('folderInput').click();
for(const id of ['file','folderInput'])$(id).onchange=e=>{addFiles(e.target.files);e.target.value=''};
$('backgroundMode').onclick=switchPlayback;
$('play').onclick=()=>{if(!audio.paused)audio.pause();else play()};
$('stop').onclick=stopTrack;$('prev').onclick=()=>{if(audio.currentTime>4){audio.currentTime=0}else step(-1)};$('next').onclick=()=>step(1);
$('shuffle').onclick=()=>{shuffle=!shuffle;setShuffle()};$('repeat').onclick=()=>{repeat=(repeat+1)%3;setRepeat()};$('eightD').onclick=()=>{eightD=!eightD;set8D()};
$('volume').oninput=()=>{setVolume();setEq()};$('eq').onchange=setEq;$('skin').onchange=skin;$('search').oninput=render;
$('seek').oninput=()=>{if(Number.isFinite(audio.duration))audio.currentTime=Number($('seek').value)/1000*audio.duration};
function seekDisplay(){mediaPosition();const d=audio.duration;$('currentTime').textContent=fmt(audio.currentTime);$('duration').textContent=fmt(d);$('seek').value=Number.isFinite(d)&&d>0?Math.round(audio.currentTime/d*1000):0;$('seek').disabled=!Number.isFinite(d)||d<=0}
for(const element of [fxAudio,directAudio]){
 for(const e of ['timeupdate','loadedmetadata','durationchange','emptied'])element.addEventListener(e,()=>{if(element===audio)seekDisplay()});
 element.addEventListener('playing',()=>{if(element!==audio){element.pause();return}mode('PLAY');mediaState('playing');mediaInfo();$('play').textContent='Ⅱ';$('play').setAttribute('aria-label','一時停止')});
 element.addEventListener('pause',()=>{if(element!==audio)return;dj?.pause();$('play').textContent='▶';$('play').setAttribute('aria-label','再生');mediaState(current?'paused':'none');if($('mode').textContent==='PLAY')mode('PAUSE')});
 element.addEventListener('ended',()=>{if(element===audio){dj?.reset();step(1,true)}});
 element.addEventListener('seeking',()=>{if(element===audio)dj?.reset()});
 element.addEventListener('error',()=>{if(element!==audio)return;dj?.reset();mode('ERROR');mediaState('paused');message('音源を読み込めませんでした。対応形式、接続状態を確認してください。')});
}
try{
 const handlers={play:()=>play(),pause:()=>audio.pause(),stop:stopTrack,previoustrack:()=>{if(audio.currentTime>4)audio.currentTime=0;else step(-1)},nexttrack:()=>step(1),seekbackward:e=>{audio.currentTime=Math.max(0,audio.currentTime-(e.seekOffset||10))},seekforward:e=>{if(Number.isFinite(audio.duration))audio.currentTime=Math.min(audio.duration,audio.currentTime+(e.seekOffset||10))},seekto:e=>{if(Number.isFinite(e.seekTime)&&Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(audio.duration,e.seekTime))}};
 for(const [action,handler] of Object.entries(handlers))try{navigator.mediaSession?.setActionHandler(action,handler)}catch{}
}catch{}
$('clear').onclick=()=>{if(current?.kind==='local'){clearAudio();current=null;mediaInfo();mediaState('none');$('title').textContent='NO TRACK SELECTED';$('artist').textContent='曲を選択してください'}for(let i=playlist.length-1;i>=0;i--)if(playlist[i].kind==='local')playlist.splice(i,1);render()};
const library=document.querySelector('.library');library.addEventListener('dragover',e=>{e.preventDefault();library.classList.add('drag')});library.addEventListener('dragleave',()=>library.classList.remove('drag'));library.addEventListener('drop',e=>{e.preventDefault();library.classList.remove('drag');addFiles(e.dataTransfer.files)});
$('skin').value=['neon','chrome','arcade'].includes(read('skin','neon'))?read('skin','neon'):'neon';skin();
 background=read('background',String(ios))==='true';audio=background?directAudio:fxAudio;
 const eq=read('eq','flat');$('eq').value=Object.hasOwn(presets,eq)?eq:'flat';$('volume').value=Math.min(100,Math.max(0,Number(read('volume','.7'))*100||0));setVolume();eightD=read('8d','false')==='true';set8D();shuffle=read('shuffle','false')==='true';setShuffle();repeat=Math.min(2,Math.max(0,Number(read('repeat','0'))||0));setRepeat();updatePlaybackMode();render();seekDisplay();
 if(!('webkitdirectory' in $('folderInput')))$('folder').hidden=true;
 document.addEventListener?.('visibilitychange',()=>{if(document.hidden)dj?.pause()});
 // OSによる画面ロック・バックグラウンド移行で再生を停止しない。
 // object URLは曲変更・クリア時に解放し、文書破棄時はブラウザの自動解放に任せる。
})();
