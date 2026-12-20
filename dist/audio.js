'use strict';

const ArcadeAudio = (() => {
  // Offsets and lengths in seconds in the dry, mono effects bank.
  const cues = {
    jump: [0, .18], recovery: [.211995, .40], land: [.643991, .13],
    dodge: [.805986, .20], swing: [1.037982, .12], hit: [1.189977, .17],
    heavy: [1.391973, .31], shield: [1.733968, .24], break: [2.005964, .47],
    grab: [2.507959, .15], throw: [2.689955, .31], blast: [3.03195, .27],
    ledge: [3.333946, .15], ko: [3.515941, .91], win: [4.457937, 1.26],
    lose: [5.749932, 1.12], draw: [6.901927, .96]
  };
  // Run music: each run gets a song picked at random, never the one just played.
  // Only the current track is kept decoded (a three-minute song is about 70 MB in memory).
  const scores = ['corridor-sprint.mp3', 'go.mp3', 'tiny-heroes.mp3', 'smash-jump.mp3', 'pick-your-runner.mp3', 'test-lab-dash.mp3', 'final-bosses.mp3', 'champion-run.mp3'];
  const titles = ['Corridor Sprint', 'Go', 'Tiny Heroes', 'Smash! Jump!', 'Pick Your Runner', 'Test Lab Dash', 'Final Bosses', 'Champion Run'];   // shown beside the Next song button, in the same order
  let track = Math.floor(Math.random() * scores.length);
  const assets = {score: scores[track], bank: 'arcade-cues.wav'};
  const buffers = {}, pending = {}, retryAt = {}, lastEffect = {};
  const root = new URL('assets/audio/', document.currentScript.src);
  let context, musicBus, effectBus, duckBus, voiceBus;
  let musicFilter, level = 3;                 // 0 muffled to 3 full: the run opens the music up as the coin streak grows
  const CUTOFF = [1700, 3800, 9000, 20000];
  let music = .46, effects = .78, playing = false;
  let scoreNode, scoreStart = 0, offset = 0;
  let voices = 0;

  function setGain(node, value) {
    node.gain.setTargetAtTime(value, context.currentTime, .02);
  }

  function levels(musicFraction, effectFraction) {
    if (Number.isFinite(musicFraction)) music = Math.min(1, Math.max(0, musicFraction));
    if (Number.isFinite(effectFraction)) effects = Math.min(1, Math.max(0, effectFraction));
    if (context) {
      setGain(musicBus, music);
      setGain(effectBus, effects);
    }
  }

  function reconcileScore() {
    if (!context || !buffers.score) return;
    if (playing && !scoreNode && context.state === 'running') {
      scoreNode = context.createBufferSource();
      scoreNode.buffer = buffers.score;
      scoreNode.loop = true;
      scoreNode.connect(duckBus);
      scoreStart = context.currentTime;
      scoreNode.start(0, offset);
    } else if (!playing && scoreNode) {
      offset = (offset + context.currentTime - scoreStart) % buffers.score.duration;
      scoreNode.stop();
      scoreNode.disconnect();
      scoreNode = null;
    }
  }

  function loadAsset(key) {
    if (buffers[key]) return Promise.resolve();
    if (pending[key]) return pending[key];
    if (Date.now() < (retryAt[key] || 0)) return Promise.resolve();
    const file = assets[key];
    const load = pending[key] = fetch(new URL(file, root))
      .then(response => {
        if (!response.ok) throw new Error('Audio asset unavailable');
        return response.arrayBuffer();
      })
      .then(data => context.decodeAudioData(data))
      .then(buffer => { if (assets[key] !== file) return; buffers[key] = buffer; reconcileScore(); })
      .catch(() => { if (assets[key] === file) retryAt[key] = Date.now() + 3000; })
      .finally(() => { if (pending[key] === load) delete pending[key]; });
    return load;
  }

  // Call from Start, a keyboard press, or another user gesture to unlock audio.
  function start() {
    if (!context) {
      const Constructor = window.AudioContext || window.webkitAudioContext;
      if (!Constructor) return;
      try { context = new Constructor(); } catch { return; }
      const master = context.createDynamicsCompressor();
      master.threshold.value = -9;
      master.ratio.value = 4;
      master.knee.value = 6;
      master.attack.value = .003;
      master.release.value = .13;
      musicBus = context.createGain();
      effectBus = context.createGain();
      duckBus = context.createGain();
      musicBus.gain.value = music;
      effectBus.gain.value = effects;
      voiceBus = context.createGain();
      voiceBus.gain.value = 1.5;
      voiceBus.connect(effectBus);
      musicFilter = context.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.Q.value = .5; musicFilter.frequency.value = CUTOFF[level];
      duckBus.connect(musicFilter); musicFilter.connect(musicBus);
      musicBus.connect(master);
      effectBus.connect(master);
      master.connect(context.destination);
      context.addEventListener('statechange', reconcileScore);
    }
    if (context.state === 'suspended' || context.state === 'interrupted') {
      context.resume().then(reconcileScore).catch(() => {});
    }
    loadSounds();
    if (buffers.score && buffers.bank) return;
    return Promise.all([loadAsset('bank'), loadAsset('score')]);
  }

  // Call with match && !paused. The score resumes at its previous beat.
  function sync(isPlaying) {
    const next = Boolean(isPlaying) && !document.hidden;
    if (playing === next) return;
    playing = next;
    reconcileScore();
  }

  // Moves on to another track from its start. The game calls it with `random` when a run ends, so the next run's song is loaded
  // before it starts; the Next song button steps through the list in order, and during a run the new track starts once loaded.
  function nextTrack(random) {
    track = (track + (random ? 1 + Math.floor(Math.random() * (scores.length - 1)) : 1)) % scores.length;
    if (scoreNode) { scoreNode.stop(); scoreNode.disconnect(); scoreNode = null; }
    assets.score = scores[track];
    delete buffers.score; delete pending.score; retryAt.score = 0; offset = 0;
    if (context) loadAsset('score');
  }
  // Starts the current track from the top the next time it plays. Call when a run is abandoned.
  function rewind() { if (!scoreNode) offset = 0; }

  // Character voices (see voices.js). Heroes and bosses each have one channel, so a boss can laugh while the hero yelps,
  // and a more urgent line cuts in on a lesser one.
  const voiceBuffers = {}, voiceLoading = {}, channels = {hero: {until: 0, rank: 0}, boss: {until: 0, rank: 0}}, spoken = {}, pick = {};
  const RANK = {ko: 5, panic: 5, punch: 5, win: 5, intro: 4, start: 4, gift: 4, laugh: 3, hurt: 3, angry: 2, attack: 2, tired: 2, taunt: 1};
  const bankOf = id => typeof voiceBank !== 'undefined' && voiceBank[id];
  function loadVoice(id) {
    const bank = bankOf(id);
    if (!context || !bank || voiceBuffers[id] || voiceLoading[id]) return;
    voiceLoading[id] = fetch(new URL('../voice/' + bank.file, root))
      .then(response => { if (!response.ok) throw new Error('Voice unavailable'); return response.arrayBuffer(); })
      .then(data => context.decodeAudioData(data))
      .then(buffer => { voiceBuffers[id] = buffer; })
      .catch(() => {})
      .finally(() => { delete voiceLoading[id]; });
  }
  function voice(id, kind) {
    const bank = bankOf(id);
    if (!context || !bank || !effects || document.hidden || context.state !== 'running') return;
    const buffer = voiceBuffers[id], lines = bank.cues[kind];
    if (!buffer) { loadVoice(id); return; }
    if (!lines?.length) return;
    const now = context.currentTime, rank = RANK[kind] || 1, channel = channels[bank.hero ? 'hero' : 'boss'], key = id + kind;
    if (now < channel.until && rank <= channel.rank) return;            // still talking, and this is no more urgent
    if (rank <= 2 && now < channel.until + 1.5) return;                  // let small talk breathe
    if (rank < 4 && now - (spoken[key] ?? -99) < (rank < 2 ? 10 : rank < 3 ? 6 : 2.5)) return;  // not the same kind of line again so soon
    if (channel.node) { try { channel.node.stop(); } catch {} }
    const [at, length] = lines[pick[key] = ((pick[key] ?? -1) + 1) % lines.length];
    const node = context.createBufferSource(), level = context.createGain(), top = bank.gain || 1;
    node.buffer = buffer;
    level.gain.setValueAtTime(0, now);                               // short fades so a line cut from the clip never clicks
    level.gain.linearRampToValueAtTime(top, now + .015);
    level.gain.setValueAtTime(top, now + Math.max(.02, length - .05));
    level.gain.linearRampToValueAtTime(0, now + length);
    node.connect(level); level.connect(voiceBus);
    node.onended = () => { node.disconnect(); level.disconnect(); if (channel.node === node) channel.node = null; };
    node.start(now, at, length);
    channel.node = node; channel.until = now + length; channel.rank = rank; spoken[key] = now;
    duckBus.gain.cancelScheduledValues(now);
    duckBus.gain.setTargetAtTime(.5, now, .03);
    duckBus.gain.setTargetAtTime(1, now + length, .18);
  }

  // One-shot sound effects that are files of their own (assets/audio/sfx-<name>.mp3).
  const sounds = {ram: .9, wave: 1, gift: .8, crash: .9, cheer: .8}, soundBuffers = {};
  function loadSounds() {
    for (const name of Object.keys(sounds)) {
      if (soundBuffers[name]) continue;
      soundBuffers[name] = 'loading';
      fetch(new URL('sfx-' + name + '.mp3', root))
        .then(response => { if (!response.ok) throw new Error('Sound unavailable'); return response.arrayBuffer(); })
        .then(data => context.decodeAudioData(data))
        .then(buffer => { soundBuffers[name] = buffer; })
        .catch(() => { delete soundBuffers[name]; });
    }
  }
  function sfx(name) {
    const buffer = soundBuffers[name];
    if (!context || !buffer || buffer === 'loading' || !effects || document.hidden || context.state !== 'running') return;
    const node = context.createBufferSource(), level = context.createGain();
    node.buffer = buffer; level.gain.value = sounds[name];
    node.connect(level); level.connect(effectBus);
    node.onended = () => { node.disconnect(); level.disconnect(); };
    node.start();
  }

  function intensity(n) {
    level = Math.max(0, Math.min(3, n | 0));
    if (!musicFilter) return;
    musicFilter.frequency.cancelScheduledValues(context.currentTime);
    musicFilter.frequency.setTargetAtTime(CUTOFF[level], context.currentTime, .15);
  }

  function effect(name) {
    if (!context || !buffers.bank || !effects || document.hidden || context.state !== 'running') return;
    const cue = cues[name];
    if (!cue || voices >= 18) return;
    const now = context.currentTime;
    const cooldown = name === 'land' ? .08 : .022;
    if (now - (lastEffect[name] ?? -Infinity) < cooldown) return;
    lastEffect[name] = now;
    const node = context.createBufferSource();
    node.buffer = buffers.bank;
    node.connect(effectBus);
    node.onended = () => { voices--; node.disconnect(); };
    voices++;
    node.start(now, cue[0], cue[1]);
    if (name === 'ko' || name === 'heavy' || name === 'break') {
      const gain = duckBus.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(name === 'ko' ? .35 : .65, now, .012);
      gain.setTargetAtTime(1, now + (name === 'ko' ? .38 : .09), .075);
    }
  }

  window.addEventListener('blur', () => sync(false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) sync(false); });
  function countIn(go) {
    if (!context || !effects || document.hidden) return;
    const now=context.currentTime, tone=context.createOscillator(), envelope=context.createGain();
    const length=go?.23:.09;
    tone.type='triangle';tone.frequency.value=go?880:440;
    envelope.gain.setValueAtTime(.0001,now);
    envelope.gain.exponentialRampToValueAtTime(.2,now+.006);
    envelope.gain.exponentialRampToValueAtTime(.0001,now+length);
    tone.connect(envelope);envelope.connect(effectBus);
    tone.onended=()=>{tone.disconnect();envelope.disconnect();};
    tone.start(now);tone.stop(now+length);
  }
  // A short synthesised blip through the effects bus: coins, dashes, alerts. `to` sweeps the pitch.
  function tone(frequency, length = .08, type = 'square', volume = .05, to) {
    if (!context || !effects || document.hidden || context.state !== 'running' || voices >= 18) return;
    const now = context.currentTime, osc = context.createOscillator(), envelope = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, now + length);
    envelope.gain.setValueAtTime(volume, now);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + length);
    osc.connect(envelope); envelope.connect(effectBus);
    osc.onended = () => { voices--; osc.disconnect(); envelope.disconnect(); };
    voices++;
    osc.start(now); osc.stop(now + length);
  }
  return {start, sync, effect, levels, countIn, tone, nextTrack, rewind, voice, loadVoice, sfx, intensity, get track() { return scores[track]; }, get title() { return titles[track] || scores[track]; }};
})();
