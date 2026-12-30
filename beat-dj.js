'use strict';

// 実音の低域アタックからBPMを推定する。曲名・局名からの推測は行わない。
window.MusicBeatDJ = (() => {
  function detector() {
    let last = -Infinity, previous = [0, 0], average = [0, 0], primed = false;
    let intervals = [], bpm = null, fluxHistory = [], nextAnalysis = 0, pendingTempo = null;
    function reset() {
      last = -Infinity; primed = false; intervals = []; bpm = null;
      fluxHistory = []; nextAnalysis = 0; pendingTempo = null;
      previous.fill(0); average.fill(0);
    }
    // アタック間隔が不規則な曲は、約10秒の低域変化列の自己相関で補う。
    function analyzeFlux(now) {
      if (now < nextAnalysis || fluxHistory.length < 110) return;
      nextAnalysis = now + 1100;
      const x = fluxHistory.map(v=>v[1]), n=x.length;
      const step = (fluxHistory[n-1][0]-fluxHistory[0][0])/(n-1);
      if (step < 35 || step > 85) return;
      const mean = x.reduce((a,v)=>a+v,0)/n;
      const centered = x.map(v=>v-mean);
      const score = lag=>{
        let sum=0, a=0, b=0;
        for(let i=lag;i<n;i++){
          const p=centered[i],q=centered[i-lag];sum+=p*q;a+=p*p;b+=q*q;
        }
        return a*b > 1e-9 ? sum/Math.sqrt(a*b) : 0;
      };
      let best=null;
      for(let lag=Math.ceil(333/step);lag<=Math.floor(857/step);lag++){
        const s=score(lag);
        if(s>=score(lag-1)&&s>=score(lag+1)&&(!best||s>best.s)) best={lag,s};
      }
      if(!best||best.s<.30){pendingTempo=null; return;}
      const a=score(best.lag-1), b=best.s, c=score(best.lag+1);
      const denom=a-2*b+c;
      const correction=Math.abs(denom)>1e-6?Math.max(-.5,Math.min(.5,.5*(a-c)/denom)):0;
      const tempo=Math.round(60000/(step*(best.lag+correction)));
      if(tempo<70||tempo>180) return;
      if(pendingTempo!==null&&Math.abs(tempo-pendingTempo)<7&&bpm===null) bpm=Math.round((tempo+pendingTempo)/2);
      pendingTempo=tempo;
    }
    function sample(now, bands, active) {
      if (!active) {reset(); return {beat:false, bpm:null};}
      let onset = false, flux = 0;
      for (let i = 0; i < 2; i++) {
        const level = Number(bands[i]) || 0;
        const rise = level - previous[i], above = level - average[i];
        if (primed) flux = Math.max(flux, rise);
        if (primed && level > .15 && rise > .018 && (above > .012 || rise > .075)) onset = true;
        average[i] = primed ? average[i] + above * .13 : level;
        previous[i] = level;
      }
      primed = true;
      fluxHistory.push([now, flux]);
      if (fluxHistory.length > 220) fluxHistory.shift();
      if (now - last > 3000) {intervals = []; bpm = null; if (flux < .008) pendingTempo = null;}
      analyzeFlux(now);
      if (!onset || now - last < 260) return {beat:false, bpm};
      const interval = now - last;
      last = now;
      if (interval >= 260 && interval <= 1500) {
        // ハーフ／ダブルテンポの候補を70〜180 BPMへ正規化。
        let t = interval;
        while (t > 857.14) t /= 2;
        while (t < 333.33) t *= 2;
        intervals.push(t);
        if (intervals.length > 12) intervals.shift();
        // 少なくとも5間隔で、7割程度が同じテンポの時だけ表示。
        if (intervals.length >= 5) {
          let best = [];
          for (const candidate of intervals) {
            const cluster = intervals.filter(v => Math.abs(v - candidate) <= candidate * .12);
            if (cluster.length > best.length) best = cluster;
          }
          if (best.length >= Math.ceil(intervals.length * .67)) {
            const sorted = best.sort((a,b)=>a-b);
            const mid = sorted.length >> 1;
            const period = sorted.length % 2 ? sorted[mid] : (sorted[mid-1] + sorted[mid]) / 2;
            bpm = Math.round(60000 / period);
          } else {bpm = null;}
        }
      }
      return {beat:true, bpm};
    }
    return {sample, reset};
  }

  // 最終取得値は端末に保存。計測中の未検出時でも消さない。
  function tempoMemory(saved = null) {
    const valid = v => Number.isFinite(v) && v >= 70 && v <= 180;
    let held = valid(saved) ? Math.round(saved) : null;
    let candidate = null, since = 0, lastSeen = 0;
    function resetCandidate() {candidate = null; since = lastSeen = 0;}
    function observe(now, bpm) {
      let changed = false;
      if (valid(bpm)) {
        bpm = Math.round(bpm);
        if (held === null) {held = bpm; changed = true; resetCandidate();}
        else if (Math.abs(bpm - held) < 2) resetCandidate();
        else {
          // 瞬間的な推定値の乱れに追従せず、連続した安定値だけで間隔を変更。
          if (candidate === null || Math.abs(candidate - bpm) > 2 || now - lastSeen > 1800) {
            candidate = bpm; since = now;
          }
          lastSeen = now;
          if (now - since >= 1500) {held = bpm; changed = true; resetCandidate();}
        }
      } else if (now - lastSeen > 1800) resetCandidate();
      return {bpm:held, holding:held !== null && (!valid(bpm) || Math.abs(bpm - held) >= 2), changed};
    }
    return {observe, current:()=>held, resetCandidate};
  }

  return {detector, tempoMemory};
})();
