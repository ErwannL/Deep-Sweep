// Sons et musique : tout est synthétisé avec WebAudio, aucun fichier.
'use strict';

const Sound = {
  ctx: null, vol: { sfx: .8, music: .5 }, next: 0, step: 0, music: null, energy: 0,
  init() {
    // « interrupted » : état propre à Safari, après un appel ou un verrouillage de l'iPhone.
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => { /* geste refusé : on réessaie au suivant */ }); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      const c = this.ctx = new C(), comp = c.createDynamicsCompressor(); comp.connect(c.destination);
      this.sfxBus = c.createGain(); this.musBus = c.createGain(); this.sfxBus.connect(comp);
      // Écho doux pour donner l'impression d'être sous l'eau.
      const d = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter();
      d.delayTime.value = .33; fb.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 1400;
      this.musBus.connect(comp); this.musBus.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(comp);
      const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), a = buf.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      this.noise = buf;
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      this.vacF = c.createBiquadFilter(); this.vacF.type = 'bandpass'; this.vacF.Q.value = 1.4;
      this.vacG = c.createGain(); this.vacG.gain.value = 0;
      src.connect(this.vacF).connect(this.vacG).connect(this.sfxBus); src.start();
      this.apply();
    } catch (e) { this.ctx = null; }
  },
  apply() { if (!this.ctx) return; this.sfxBus.gain.value = this.vol.sfx; this.musBus.gain.value = this.vol.music * .8; },
  tone(f, d = .08, type = 'sine', vol = .12, slide = 0, delay = 0, bus = this.sfxBus) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(bus); o.start(t); o.stop(t + d + .02);
  },
  hiss(d = .3, f = 800, vol = .2, to = 200) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; b.type = 'lowpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    s.connect(b).connect(g).connect(this.sfxBus); s.start(t, Math.random() * .5); s.stop(t + d + .02);
  },
  vacuum(power) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.vacG.gain.setTargetAtTime(power ? .05 + power * .03 : 0, t, .12);
    this.vacF.frequency.setTargetAtTime(250 + power * 210, t, .2);
  },
  jingle() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .18, 'triangle', .13, 0, i * .08)); },
  fanfare() { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { this.tone(f, .35, 'triangle', .13, 0, i * .13); this.tone(f / 2, .35, 'square', .04, 0, i * .13); }); },
  boom() { this.hiss(.7, 900, .55, 60); this.tone(90, .5, 'sine', .4, -55); },
  honk(i) { const f = [220, 262, 175, 330][i]; this.tone(f, .22, 'sawtooth', .1); this.tone(f * 1.26, .22, 'square', .06); },
  talk() { for (let i = 0; i < 9; i++) this.tone(120 + Math.random() * 90, .07, 'square', .035, -20, i * .085); },
  // Musique générative : nappe + arpège, plus dense quand l'usine tourne et que la zone se nettoie.
  tick() {
    const c = this.ctx, m = this.music; if (!c || !m || c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime + .05;
    const s8 = 30 / m.bpm;
    while (this.next < c.currentTime + .2) {
      const dl = this.next - c.currentTime, bar = Math.floor(this.step / 16), k = this.step % 16;
      const deg = [0, 3, 1, 4][bar % 4], note = (d, o = 0) => m.root * Math.pow(2, (m.scale[((d % 5) + 5) % 5] + 12 * (Math.floor(d / 5) + o)) / 12);
      if (k === 0) for (const d of [deg, deg + 2, deg + 4]) this.pad(note(d, -1), s8 * 16, dl);
      if (k % 8 === 0) this.tone(note(deg, -2), s8 * 5, 'triangle', .16, 0, dl, this.musBus);
      if (Math.random() < .3 + this.energy * .5) this.tone(note(deg + [0, 2, 4, 5, 7, 4, 2, 5][k % 8]), s8 * 1.8, 'sine', .05 + this.energy * .03, 0, dl, this.musBus);
      if (this.energy > .45 && k % 4 === 2) this.tone(note(deg, 1), .05, 'square', .012, 0, dl, this.musBus);
      this.step++; this.next += s8;
    }
  },
  pad(f, d, delay) {
    const c = this.ctx, t = c.currentTime + delay, g = c.createGain(), b = c.createBiquadFilter();
    b.type = 'lowpass'; b.frequency.value = 600 + this.energy * 900;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.045, t + d * .35); g.gain.linearRampToValueAtTime(.0001, t + d * 1.1);
    for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(b); o.start(t); o.stop(t + d * 1.15); }
    b.connect(g).connect(this.musBus);
  },
};
