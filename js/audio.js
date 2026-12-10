/* ============================================================
   PINK LOVE — MUSIC
   A gentle, generative romantic piano / music-box loop built
   with the Web Audio API. No external files needed.
   If CONFIG.music.audioUrl is set, a real audio file is used.
   ============================================================ */

window.MusicEngine = (function () {
  "use strict";

  const cfg = (window.CONFIG && window.CONFIG.music) || {};
  let audioUrl = cfg.audioUrl || "";
  const BAR = 4.5;
  const BARS = 16;
  const LOOP = BAR * BARS; // 72s

  /* ---------- Real audio file mode ---------- */
  let audio = null;
  function prepareAudio() {
    if (audio) {
      audio.pause();
      audio = null;
    }
    if (!audioUrl) return;
    audio = new Audio(audioUrl);
    audio.loop = true;
    audio.preload = "metadata";
    audio.volume = 0.85;
  }
  prepareAudio();

  /* ---------- Generated score ---------- */
  // A major family: F#m · D · A · E (one chord every bar, 4 bars per chord)
  const CHORDS = [
    [185.0, 220.0, 277.18, 329.63], // F#m
    [146.83, 185.0, 220.0, 277.18], // D
    [220.0, 277.18, 329.63, 440.0], // A
    [164.81, 207.65, 246.94, 293.66], // E
  ];
  const ARP = [0, 1, 2, 3, 2, 1, 0, 2];
  // A major pentatonic, octave 5
  const PENT = [440.0, 493.88, 554.37, 659.25, 739.99, 880.0];
  const MELODY = [
    [2, 3], [4], [3, 2], [0],
    [1, 2], [3], [4, 3], [2],
    [3, 4], [5], [4, 3], [2, 1],
    [1, 3], [2], [0, 2], [3],
  ];

  let ctx = null;
  let master = null;
  let delaySend = null;
  let vinylGain = null;
  let playing = false;
  let started = false;
  let pausedElapsed = 0;
  let loopStart = 0;
  let nextBarTime = 0;
  let barIndex = 0;
  let timer = null;
  let playToken = 0;

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 24;
    comp.ratio.value = 3;
    comp.attack.value = 0.008;
    comp.release.value = 0.35;
    comp.connect(ctx.destination);

    master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(comp);

    // warm feedback delay (small room)
    delaySend = ctx.createGain();
    delaySend.gain.value = 0.8;
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.36;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    delaySend.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);

    // very soft vinyl texture
    try {
      const dur = 2;
      const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 900;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 5200;
      vinylGain = ctx.createGain();
      vinylGain.gain.value = 0.012;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(vinylGain);
      vinylGain.connect(master);
      src.start();
    } catch (e) {
      /* ignore */
    }

    started = true;
    return true;
  }

  function note(freq, when, dur, vel, pan) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc2.type = "triangle";
    osc2.frequency.value = freq * 2.001;
    osc2.detune.value = 3;

    const g = ctx.createGain();
    const harmonic = ctx.createGain();
    harmonic.gain.value = 0.16;
    osc.connect(g);
    osc2.connect(harmonic);
    harmonic.connect(g);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2400;
    filter.Q.value = 0.4;
    g.connect(filter);

    let out = filter;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan || 0;
      filter.connect(p);
      out = p;
    }
    out.connect(master);
    out.connect(delaySend);

    const peak = Math.max(0.0002, vel * 0.3);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.start(when);
    osc2.start(when);
    osc.stop(when + dur + 0.08);
    osc2.stop(when + dur + 0.08);
  }

  function scheduleBar(bar, time) {
    const chord = CHORDS[Math.floor(bar / 4) % 4];
    // warm bass root, one octave down
    note(chord[0] * 0.5, time, 4.2, 0.42, 0);
    note(chord[2] * 0.5, time, 4.2, 0.16, 0.1);

    const step = BAR / 8;
    for (let i = 0; i < 8; i++) {
      const f = chord[ARP[i]] * 2;
      const vel = i === 0 ? 0.3 : 0.16 + (i % 2 === 0 ? 0.05 : 0);
      note(f, time + i * step, 1.35, vel, ((i % 2) * 2 - 1) * 0.22);
    }

    const melody = MELODY[bar % 16];
    melody.forEach((idx, j) => {
      note(PENT[idx], time + 0.92 + j * 1.55, 1.7, 0.24, j === 0 ? -0.08 : 0.14);
    });
  }

  function scheduler() {
    if (!playing || !ctx) return;
    while (nextBarTime < ctx.currentTime + 1.6) {
      scheduleBar(barIndex, nextBarTime);
      barIndex = (barIndex + 1) % BARS;
      nextBarTime += BAR;
    }
  }

  function fade(to, seconds) {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
    master.gain.exponentialRampToValueAtTime(Math.max(to, 0.0001), now + seconds);
  }

  function generatedPlay() {
    if (!started && !build()) return Promise.resolve(false);
    const resume = ctx.state === "suspended" ? ctx.resume() : Promise.resolve();
    return resume.then(() => {
      if (!playing) {
        if (loopStart === 0) loopStart = ctx.currentTime;
        nextBarTime = Math.max(nextBarTime, ctx.currentTime + 0.12);
        if (!timer) {
          if (barIndex === 0 && nextBarTime <= ctx.currentTime + 0.12) {
            /* fresh start */
          }
          timer = setInterval(scheduler, 220);
        }
        fade(0.5, 0.9);
        playing = true;
        scheduler();
      }
      return true;
    });
  }

  function generatedPause() {
    playing = false;
    pausedElapsed = elapsed();
    clearInterval(timer);
    timer = null;
    fade(0.0001, 0.25);
    setTimeout(() => {
      if (!playing && ctx && ctx.state === "running") ctx.suspend();
    }, 320);
  }

  function elapsed() {
    if (audioUrl) return audio ? audio.currentTime || 0 : 0;
    if (!ctx || !started) return 0;
    if (!playing) return pausedElapsed % LOOP;
    return Math.max(0, ctx.currentTime - loopStart) % LOOP;
  }

  function duration() {
    if (audioUrl) {
      if (audio && isFinite(audio.duration) && audio.duration > 0) return audio.duration;
      return 0;
    }
    return LOOP;
  }

  function play() {
    if (audioUrl) {
      if (!audio) return Promise.resolve(false);
      const token = ++playToken;
      playing = true;
      let attempt;
      try {
        attempt = audio.play();
      } catch (err) {
        playing = false;
        return Promise.resolve(false);
      }
      return attempt.then(() => true).catch(() => {
        // Ignore a stale blocked attempt if a newer play() already won.
        if (token === playToken) playing = false;
        return false;
      });
    }
    return generatedPlay();
  }

  function pause() {
    if (audioUrl) {
      playToken++;
      if (audio) audio.pause();
      playing = false;
      return;
    }
    generatedPause();
  }

  function toggle() {
    return playing ? (pause(), Promise.resolve(false)) : play();
  }

  /* Switch to another track from the playlist managed in the admin panel. */
  function setTrack(url) {
    if (playing) pause();
    audioUrl = url || "";
    prepareAudio();
    playing = false;
    return audioUrl;
  }

  return {
    get isPlaying() {
      return playing;
    },
    get isGenerated() {
      return !audioUrl;
    },
    get url() {
      return audioUrl;
    },
    get loopLength() {
      return LOOP;
    },
    play,
    pause,
    toggle,
    setTrack,
    elapsed,
    duration,
    progress() {
      const d = duration();
      if (!d) return 0;
      return Math.min(1, Math.max(0, elapsed() / d));
    },
  };
})();
