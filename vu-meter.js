/* Draw independent audio-level needles without changing the playback path. */
(function(root) {
  'use strict';

  // VU目盛りの基準値と針描画で使う共通計算。
  const refs = [-36, -24, -16, -10, -6, -3, 0, 3, 6];
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

  // 音声サンプルの実効値を計算する。
  function rms(data) {
    let power = 0;
    for (const value of data) power += value * value;
    return Math.sqrt(power / Math.max(1, data.length));
  }
  // Digital audio has no analog reference voltage. Calibrate the graphic so -18 dBFS reads 0 VU.

  // 音声レベルを仮想VU目盛り上の針角度に変換する。
  function angle(level) {
    const vu = 20 * Math.log10(Math.max(level, .00001)) + 18;
    return -58 + 116 * (clamp(vu, -36, 6) + 36) / 42;
  }

  // 入力に合わせた針の動きを計算する。
  function response(shown, value, dt, reduce) {
    if (reduce) return value;
    return shown + (value - shown) * (1 - Math.exp(-dt / (value > shown?.105: .28)));
  }

  // 左右音声の解析器を用意し、再生グラフに影響せずレベルを取得する。
  function audioTap(ctx, source) {
    const stereo = ctx.createGain();
    stereo.channelCount = 2;
    stereo.channelCountMode = 'explicit';
    stereo.channelInterpretation = 'speakers';
    const splitter = ctx.createChannelSplitter(2);
    source.connect(stereo);
    stereo.connect(splitter);
    const bins = new Float32Array(2048);
    const nodes = [0, 1].map(channel => {
      const node = ctx.createAnalyser();
      node.fftSize = bins.length;
      splitter.connect(node, channel);
      return node;
    });
    return () => nodes.map(node => {
      node.getFloatTimeDomainData(bins);
      return rms(bins);
    });
  }

  // デコード済み音声バッファから左右レベルを求める。
  function forBuffer(audio) {
    const channels = audio.numberOfChannels;
    return [0, channels > 1?1: 0].map(channel => rms(audio.getChannelData(channel).subarray(Math.max(0, audio.length - 4096))));
  }

  // SVGのアナログVUメーターを作成し、表示モードの切替を管理する。
  function make(host, button, info) {
    let enabled = false;
    try {
      enabled = localStorage.getItem('musicSuiteMeter') === 'vu';
    } catch{}
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');

    // 左右個別の目盛り・針を描画する。
    function dial(side) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '20 -10 200 109');
      svg.setAttribute('aria-hidden', 'true');
      const points = (degrees, r) => {
        const rad = degrees * Math.PI / 180;
        return [120 + Math.sin(rad) * r, 92 - Math.cos(rad) * r];
      };
      const arc = (r, from, to) => 'M' + points(from, r).join(' ') + ' A' + r + ' ' + r + ' 0 0 1 ' + points(to, r).join(' ');
      const degree = db => -58 + 116 * (db + 36) / 42;
      const ticks = refs.map((db, i) => {
        const a = degree(db), [x, y] = points(a, 86), [x1, y1] = points(a, i % 2 === 0?69: 74), [tx, ty] = points(a, 99);
        return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x + '" y2="' + y + '" class="' + (db >= 0?'crest': 'mark') + '"/>' +
        ([-36, -24, -16, -10, -6, 0, 6].includes(db)
          ?'<text x="' + tx + '" y="' + (ty + 10) + '" class="' + (db >= 0?'crest': 'dial-value') + '">' + (db > 0?'+': '') + db + '</text>'
          : '');
      }).join('');
      svg.innerHTML = '<path d="' + arc(86, -58, degree(0)) + '" class="dial-rail"/><path d="' + arc(86, degree(0), 58) + '" class="dial-rail crest"/>' +
      '<path d="' + arc(63, -58, 58) + '" class="dial-dots"/>' + ticks +
      '<text x="120" y="57" class="dial-name">' + side + ' · VU</text>' +
      '<path class="vu-needle" d="M118.3 92 L120 11 L121.7 92 Z" transform="rotate(-58 120 92)"/><circle cx="120" cy="92" r="3.4" class="dial-hub"/>';
      return {svg, needle: svg.querySelector('.vu-needle')};
    }
    const meters = [dial('L'), dial('R')], panel = document.createElement('div');
    panel.className = 'vu-panel';
    panel.append(...meters.map(m => m.svg));
    host.append(panel);
    const positions = [-58, -58];

    // 実音の左右レベルに対応する針角度を更新する。
    function paint(levels, dt) {
      if (!enabled) return ;
      for (let i = 0; i < 2; i++) {
        const v = levels?response(positions[i], angle(levels[i]), dt, reduce.matches): -58;
        positions[i] = v;
        meters[i].needle.setAttribute('transform', 'rotate(' + v.toFixed(2) + ' 120 92)');
      }
    }

    // スペクトラムとVUメーターの表示切替。音声処理はそのまま維持する。
    function show() {
      host.closest('.display').dataset.meter = enabled?'vu': 'spectrum';
      host.setAttribute('aria-label', enabled?'左右の音量を示す実音連動VUメーター': '低音から高音までの実音連動スペクトラム');
      button.setAttribute('aria-pressed', String(enabled));
      button.title = enabled?'スペアナに切り替え': '針式VUに切り替え';
      if (enabled) paint (null, 0);
    }
    button.addEventListener('click', () => {
      enabled = !enabled;
      try {
        localStorage.setItem('musicSuiteMeter', enabled?'vu': 'spectrum');
      } catch{}
      show();
      info();
    });
    show();
    return {get enabled() {
      return enabled;
    }, paint};
  }
  const api = {rms, angle, response, audioTap, forBuffer, make};
  if (typeof module !== 'undefined' && module.exports) module .exports = api; else root.RadioVU = api;
})(typeof window === 'undefined'?{}: window);
