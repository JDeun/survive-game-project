export const audioFiles = {};
for (const [family, variant, roles] of [
  ['ui', 'base', ['accept', 'complete', 'receive', 'reject', 'review', 'select']],
  ['ambience', 'base', ['indoor', 'outdoor']],
  ['ambience', 'conditional', ['rain-loop', 'wind-gust']],
  ['action', 'base', ['footsteps', 'eat', 'drink', 'wearing']],
]) {
  for (const role of roles) audioFiles[role] = `./assets/audio/aud.${family}.${role}.${variant}.v001.wav`;
}
for (const role of ['neutral', 'tension', 'recovery'])
  audioFiles[role] = `./assets/audio/aud.music.shared-theme.${role}.v001.wav`;

export let sound = false;
let level=1;
export function volume(value) {
  level=Math.min(1,Math.max(0,value));
  if(loop) loop.volume=.42*level;
  for(const audio of playing)audio.volume=.24*level;
  if(track) {
    track.volume.cancelScheduledValues(context.currentTime);
    track.volume.setTargetAtTime(.19*level,context.currentTime,.03);
  }
}
let loop;
let context, track, request;
const scores = new Map();
const playing = new Set();

export function toggleSound() {
  sound = !sound;
  if (!sound) silence();
}

export function silence() {
  request?.controller.abort();
  request = null;
  track = null;
  scores.clear();
  context?.close().catch(() => {});
  context = null;
  ambience(null);
  for (const audio of playing) audio.pause();
  playing.clear();
}

// Use decoded PCM for sample-accurate looping. A late decode must never
// start a previous scene's music after a fast turn, mute or death.
export async function music(role) {
  if (!sound || !globalThis.AudioContext || request?.role === role) return;
  request?.controller.abort();
  const current = { role, controller: new AbortController() };
  request = current;
  try {
    const ctx = context ??= new AudioContext({ sampleRate: 48000 });
    await ctx.resume();
    let buffer = scores.get(role);
    if (!buffer) {
      const response = await fetch(audioFiles[role], { signal: current.controller.signal });
      if (!response.ok) throw Error('Music unavailable');
      buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    }
    if (current !== request) return;
    scores.set(role, buffer);
    if (track?.role === role) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(ctx.destination);
    const now = ctx.currentTime;
    if (track) {
      const volume = track.volume, level = volume.value;
      volume.cancelScheduledValues(now);
      volume.setValueAtTime(level, now);
      volume.linearRampToValueAtTime(0, now + 1.5);
      track.source.stop(now + 1.5);
    }
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.19*level, now + 1.5);
    source.start();
    track = { role, source, volume: gain.gain };
  } catch {
    if (current === request) request = null;
  }
}

export function ambience(name) {
  const src = sound && name ? audioFiles[name] : null;
  if (loop?.getAttribute('src') === src) return;
  loop?.pause();
  loop = null;
  if (!src) return;
  const audio = new Audio(src);
  loop = audio;
  audio.loop = true;
  audio.volume = 0.42*level;
  audio.play().catch(() => { if (loop === audio) loop = null; });
}

export function cue(name) {
  if (!sound) return;
  const audio = new Audio(audioFiles[name]);
  audio.volume = 0.24*level;
  playing.add(audio);
  const done = () => playing.delete(audio);
  audio.addEventListener('ended', done, { once: true });
  audio.play().catch(done);
}
