export const audioFiles = {};
for (const [family, variant, roles] of [
  ['ui', 'base', ['accept', 'complete', 'receive', 'reject', 'review', 'select']],
  ['ambience', 'base', ['indoor', 'outdoor']],
  ['ambience', 'conditional', ['rain-loop', 'wind-gust']],
  ['action', 'base', ['footsteps', 'eat', 'drink', 'wearing']],
]) {
  for (const role of roles) audioFiles[role] = `./assets/audio/aud.${family}.${role}.${variant}.v001.wav`;
}

export let sound = false;
let loop;
const playing = new Set();

export function toggleSound() {
  sound = !sound;
  if (!sound) silence();
}

export function silence() {
  ambience(null);
  for (const audio of playing) audio.pause();
  playing.clear();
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
  audio.volume = 0.42;
  audio.play().catch(() => { if (loop === audio) loop = null; });
}

export function cue(name) {
  if (!sound) return;
  const audio = new Audio(audioFiles[name]);
  audio.volume = 0.24;
  playing.add(audio);
  const done = () => playing.delete(audio);
  audio.addEventListener('ended', done, { once: true });
  audio.play().catch(done);
}
