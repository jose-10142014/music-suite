/* スペアナの周波数データを借りる軽量ネオン映像。音声処理とは独立。 */
(function(root) {
  'use strict';
  const modes = ['tunnel', 'shockwave', 'particles', 'wireframe', 'laser', 'grid', 'plasma', 'off'];
  const labels = {tunnel: 'TUNNEL', shockwave: 'SHOCKWAVE', particles: 'PARTICLES', wireframe: 'WIREFRAME', laser: 'LASER SHOW', grid: 'CYBER GRID', plasma: 'PLASMA', off: 'OFF'};
  const tau = 2 * Math.PI;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  // 既存メーターの実音から、移動速度・発光の強さを滑らかに更新する。
  function advance(state, bands, active, dt, reduced) {
    const bass = active ? (bands[0] + bands[1]) / 2 : 0;
    const treble = active ? (bands[8] + bands[9] + bands[10] + bands[11]) / 4 : 0;
    const easing = 1 - Math.exp(-dt * 5);
    state.bass += (bass - state.bass) * easing;
    state.treble += (treble - state.treble) * easing;
    if (active && !reduced) state.phase = (state.phase + dt * (.15 + state.bass * .48)) % 1;
    return state;
  }

  // 低音の立ち上がりを検出し、衝撃波のリングを発生させる。連続音では点滅させない。
  function pulse(state, level, active, dt) {
    state.cooldown = Math.max(0, state.cooldown - dt);
    state.rings = state.rings.filter(r => (r.age += dt) < 1.2);
    if (active && state.cooldown === 0 && level > .18 && level - state.floor > .045 && level > state.last) {
      state.rings.push({age: 0, strength: level});
      if (state.rings.length > 4) state.rings.shift();
      state.cooldown = .36;
    }
    state.last = level;
    state.floor += (level - state.floor) * (1 - Math.exp(-dt * 2.8));
  }

  function make(host, toggle, redraw) {
    const canvas = document.createElement('canvas');
    canvas.className = 'spectrum-visual';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) { toggle.hidden = true; return null; }
    host.prepend(canvas);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const state = {phase: 0, bass: 0, treble: 0};
    const wave = {rings: [], cooldown: 0, floor: 0, last: 0};
    let mode = 'tunnel', dirty = true, idle = false, travel = 0;
    let width = 0, height = 0;
    try {
      const saved = localStorage.getItem('musicSuiteVisualFx');
      if (modes.includes(saved)) mode = saved;
    } catch {}

    // Canvasを画面サイズに合わせ、端末の解像度・負荷が増えすぎないよう上限を設定。
    function resize() {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(1, 760 / w, 300 / h);
      width = Math.max(1, Math.round(w * scale));
      height = Math.max(1, Math.round(h * scale));
      canvas.width = width;
      canvas.height = height;
      dirty = true;
    }
    if (root.ResizeObserver) new root.ResizeObserver(() => { resize(); redraw(); }).observe(host);
    else root.addEventListener('resize', () => { resize(); redraw(); });
    function sync() {
      host.dataset.visualFx = mode;
      toggle.setAttribute('aria-pressed', String(mode !== 'off'));
      toggle.textContent = 'VIS FX · ' + labels[mode];
      toggle.title = '映像エフェクト：' + labels[mode] + '（タップで次の演出）';
      toggle.setAttribute('aria-label', toggle.title);
      dirty = true;
    }
    toggle.addEventListener('click', () => {
      mode = modes[(modes.indexOf(mode) + 1) % modes.length];
      wave.rings.length = 0;
      wave.cooldown = wave.floor = wave.last = 0;
      try { localStorage.setItem('musicSuiteVisualFx', mode); } catch {}
      sync();
      redraw();
    });
    sync();
    resize();

    // 奥行きのある八角形リング。幅広い淡い光と細い芯でネオンらしさを出す。
    function ring(x, y, rx, ry) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i + .5) * Math.PI / 4;
        const px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
        if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
    function tunnel() {
      const w = width, h = height, x = w / 2, y = h * .50;
      if (!w || !h) return;
      // 放射方向のレールは固定し、リングだけ滑らかに手前へ移動する。
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const a = (i + .5) * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * w * .84, y + Math.sin(a) * h * .84);
        ctx.strokeStyle = 'rgba(77,111,255,.22)';
        ctx.stroke();
      }
      for (let i = 0; i < 10; i++) {
        const z = (i + state.phase) / 10;
        const size = Math.pow(z, 2.15) * 1.2 + .035;
        const alpha = Math.min(.68, (.25 + state.bass * .27 + state.treble * .10) * Math.sin(Math.PI * z));
        const color = i % 2 ? '164,91,255' : '42,189,255';
        ring(x, y, w * .69 * size, h * .77 * size);
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(' + color + ',' + alpha * .23 + ')';
        ctx.stroke();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = 'rgba(' + color + ',' + alpha + ')';
        ctx.stroke();
      }
    }

    // 衝撃波：低音のアタックで円が中心から広がり、徐々に消えていく。
    function shockwave() {
      const x = width / 2, y = height / 2;
      const radius = Math.hypot(x, y);
      const rings = wave.rings.length ? wave.rings : [{age: .22, strength: .12}];
      for (const r of rings) {
        const t = r.age / 1.2;
        const size = 5 + radius * t;
        const alpha = (.28 + r.strength * .5) * Math.sin(Math.PI * clamp(t, .035, 1));
        ctx.beginPath();
        ctx.ellipse(x, y, size, size * .72, 0, 0, tau);
        ctx.lineWidth = 10 + r.strength * 6;
        ctx.strokeStyle = 'rgba(104,70,255,' + alpha * .23 + ')';
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(121,209,255,' + alpha + ')';
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x, y, size * .82, size * .59, 0, 0, tau);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(232,100,255,' + alpha * .75 + ')';
        ctx.stroke();
      }
    }

    // 粒子：高音のエネルギーに合わせ、小さな光の粒が中心から飛び出す。
    function particles() {
      const x = width / 2, y = height / 2;
      for (let i = 0; i < 42; i++) {
        const angle = i * 2.399963;
        const d = (i * .618034 + travel * (1 + i % 3) * .45) % 1;
        const dx = Math.cos(angle) * width * .61, dy = Math.sin(angle) * height * .75;
        const r = d * d;
        const px = x + dx * r, py = y + dy * r;
        const alpha = (.20 + state.treble * .65) * Math.sin(Math.PI * d);
        const rgb = i % 3 === 0 ? '212,107,255' : i % 3 === 1 ? '74,224,255' : '125,145,255';
        ctx.beginPath();
        ctx.moveTo(x + dx * Math.max(0, r - .035 - state.treble * .10), y + dy * Math.max(0, r - .035 - state.treble * .10));
        ctx.lineTo(px, py);
        ctx.lineWidth = 1 + state.treble * 1.5;
        ctx.strokeStyle = 'rgba(' + rgb + ',' + alpha * .72 + ')';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, .9 + d * 1.4 + state.treble * .9, 0, tau);
        ctx.fillStyle = 'rgba(' + rgb + ',' + alpha + ')';
        ctx.fill();
      }
    }

    // 3Dワイヤーフレーム：球の緯線・経線を透視投影し、音で膨らむ球体を回転させる。
    function wireframe() {
      const cx = width / 2, cy = height / 2;
      const scale = Math.min(width * .35, height * .43) * (.82 + state.bass * .3);
      const rotation = travel * 2.2, c = Math.cos(rotation), s = Math.sin(rotation);
      const tilt = .43, ct = Math.cos(tilt), st = Math.sin(tilt);
      function point(lat, lon) {
        const xx = Math.cos(lat) * Math.cos(lon), yy = Math.sin(lat), zz = Math.cos(lat) * Math.sin(lon);
        const x = xx * c + zz * s, z = -xx * s + zz * c;
        const y = yy * ct - z * st, depth = yy * st + z * ct;
        const p = scale * 3.5 / (3.5 - depth);
        return [cx + x * p * 1.30, cy + y * p];
      }
      function curve(fn, count, rgb) {
        ctx.beginPath();
        for (let j = 0; j <= count; j++) {
          const [x, y] = fn(j / count);
          if (!j) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        const intensity = .52 + state.treble * .26;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(' + rgb + ',' + intensity * .18 + ')';
        ctx.stroke();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(' + rgb + ',' + intensity + ')';
        ctx.stroke();
      }
      for (let i = 1; i < 9; i++) {
        const lat = -Math.PI / 2 + Math.PI * i / 9;
        curve(t => point(lat, tau * t), 24, '85,200,255');
      }
      for (let i = 0; i < 12; i++) {
        const lon = tau * i / 12;
        curve(t => point(Math.PI * (t - .5), lon), 16, '175,105,255');
      }
    }

    // レーザーショー：左右の光源からビームを扇状に投射。低音で開き、高音で輝く。
    function laser() {
      const w = width, h = height;
      const spread = .45 + state.bass * .8;
      const brightness = .4 + state.treble * .35;
      for (const side of [-1, 1]) {
        const x = w * (side < 0 ? .10 : .90), y = h * .94;
        const center = -Math.PI / 2 - side * .42 + Math.sin(travel * 2.7 + side) * .38;
        const rgb = side < 0 ? '55,221,255' : '194,77,255';
        for (let i = -4; i <= 4; i++) {
          const a = center + i * spread / 4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(a) * w * 1.1, y + Math.sin(a) * w * 1.1);
          ctx.lineWidth = 6;
          ctx.strokeStyle = 'rgba(' + rgb + ',' + brightness * .13 + ')';
          ctx.stroke();
          ctx.lineWidth = 1.15 + state.bass * .6;
          ctx.strokeStyle = 'rgba(' + rgb + ',' + brightness + ')';
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(x, y, 3 + state.bass * 2, 0, tau);
        ctx.fillStyle = 'rgba(' + rgb + ',.7)';
        ctx.fill();
      }
    }

    // CYBER GRID：遠近法で奥行きを作り、周波数の強さで格子の地面を波打たせる。
    function grid(bands) {
      const w = width, h = height, cx = w / 2, horizon = h * .37;
      const offset = (travel * .85) % 1;
      const amp = h * (.012 + state.bass * .055);
      function point(column, depth) {
        const z = Math.pow(depth, 2);
        const n = (column + 10) / 20;
        const band = bands[Math.round(n * 11)] || 0;
        const x = cx + column * w * .077 * (.025 + z);
        const wave = Math.sin(column * .65 + depth * 11 - travel * 4);
        return [x, horizon + h * .74 * z + wave * amp * band * z];
      }
      function line(points, color, opacity) {
        ctx.beginPath();
        points.forEach(([x,y], i) => { if (!i) ctx.moveTo(x,y); else ctx.lineTo(x,y); });
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(' + color + ',' + opacity * .18 + ')';
        ctx.stroke();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = 'rgba(' + color + ',' + opacity + ')';
        ctx.stroke();
      }
      for (let col = -10; col <= 10; col++) {
        line(Array.from({length: 12}, (_, i) => point(col, i / 11)), '103,129,255', .48);
      }
      for (let i = 0; i < 12; i++) {
        const depth = (i + offset) / 12;
        line(Array.from({length: 21}, (_, j) => point(j - 10, depth)), '215,79,255', .25 + depth * .45);
      }
      // 水平線と逆光の太陽（レトロCGのシンボル）。点滅させず、静かな発光。
      ctx.beginPath();
      ctx.arc(cx, horizon - h * .075, h * .145, Math.PI, 0);
      ctx.strokeStyle = 'rgba(207,93,255,.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0,horizon);
      ctx.lineTo(w,horizon);
      ctx.strokeStyle = 'rgba(161,92,255,.55)';
      ctx.stroke();
    }

    // PLASMA：複数の光の帯を螺旋状にねじり、音で波のうねりを変化させる。
    function plasma() {
      const w = width, h = height, cx = w / 2, cy = h / 2;
      const flow = travel * 2;
      const swell = .78 + state.bass * .36;
      const rgb = ['67,181,255','184,74,255','94,105,255','238,77,202'];
      for (let i = 0; i < 4; i++) {
        const twist = i * tau / 4;
        ctx.beginPath();
        for (let j = 0; j <= 72; j++) {
          const t = j / 72, a = t * tau * 1.6 + twist - flow;
          const r = (.07 + t * .86) * swell;
          const wobble = 1 + .12 * Math.sin(a * 3 + flow);
          const x = cx + Math.cos(a) * w * .49 * r * wobble;
          const y = cy + Math.sin(a) * h * .53 * r * wobble;
          if (!j) ctx.moveTo(x,y); else ctx.lineTo(x,y);
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = 12 + state.bass * 14;
        ctx.strokeStyle = 'rgba(' + rgb[i] + ',.11)';
        ctx.stroke();
        ctx.lineWidth = 5 + state.bass * 4;
        ctx.strokeStyle = 'rgba(' + rgb[i] + ',.32)';
        ctx.stroke();
        ctx.lineWidth = 1.5 + state.treble * 1.4;
        ctx.strokeStyle = 'rgba(' + rgb[i] + ',.78)';
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }

    // 追加タイマーは作らず、既存55ms描画と連動。信号無し・VU・非表示時は停止。
    function paint(bands, active, dt, vu, bassSignal) {
      if (mode === 'off' || vu || document.hidden) { dirty = true; wave.rings.length = 0; return; }
      if (!width || !height) resize();
      dt = clamp(dt, 0, .15);
      advance(state, bands, active, dt, reduce.matches);
      if (active && !reduce.matches) travel += dt * (.18 + state.treble * .48 + state.bass * .24);
      if (mode === 'shockwave' && !reduce.matches) {
        const signal = bassSignal || bands;
        pulse(wave, active ? (signal[0] + signal[1]) / 2 : 0, active, dt);
      }
      const quiet = !active && state.bass < .008 && state.treble < .008 && !wave.rings.length;
      if ((quiet || reduce.matches) && idle && !dirty) return;
      ctx.clearRect(0, 0, width, height);
      if (mode === 'tunnel') tunnel();
      else if (mode === 'shockwave') shockwave();
      else if (mode === 'particles') particles();
      else if (mode === 'wireframe') wireframe();
      else if (mode === 'laser') laser();
      else if (mode === 'grid') grid(bands);
      else if (mode === 'plasma') plasma();
      idle = quiet || reduce.matches;
      dirty = false;
    }
    return {paint};
  }
  root.RadioVisualFX = {make, advance, pulse};
})(window);
