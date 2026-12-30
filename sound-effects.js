'use strict';

// Clubのキック強調・Vintageの柔らかな飽和。原音系統は常に確保する。
window.RadioSoundEffects = {
  loudness(volume) {
    // 低い音量ほど大きな補正を加え、最大音量では原音に戻す。
    const amount = Math.pow(1 - Math.max(0, Math.min(1, volume)), .65);
    return [Math.round(7 * amount), -Math.round(amount), Math.round(5 * amount)];
  },
  create(ctx, source, output) {
    const kick = ctx.createBiquadFilter();
    kick.type = 'peaking';
    kick.frequency.value = 85;
    kick.Q.value = 1.15;
    kick.gain.value = 0;
    source.connect(kick);
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = 2 * i / (curve.length - 1) - 1;
      curve[i] = Math.tanh(1.6 * x) / Math.tanh(1.6);
    }
    shaper.curve = curve;
    shaper.oversample = 'none';
    dry.gain.value = 1;
    wet.gain.value = 0;
    kick.connect(dry);
    dry.connect(output);
    kick.connect(shaper);
    shaper.connect(wet);
    wet.connect(output);
    return {
      setMode(mode) {
        const vintage = mode === 'vintage', now = ctx.currentTime;
        kick.gain.setTargetAtTime(mode === 'club' ? 2.5 : 0, now, .025);
        dry.gain.setTargetAtTime(vintage ? .35 : 1, now, .025);
        wet.gain.setTargetAtTime(vintage ? .65 : 0, now, .025);
      }
    };
  }
};
