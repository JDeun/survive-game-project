import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import ffmpeg from 'ffmpeg-static';
import { audioFiles } from '../prototype/audio.mjs';

const rows = [];
for (const [role,path] of Object.entries(audioFiles)) {
  const file = 'prototype/'+path, pcm = readFileSync(file);
  const step=pcm.readUInt16LE(32), seconds=(pcm.length-44)/step/pcm.readUInt32LE(24);
  let peak=0,seam=0;
  for(let i=44;i<pcm.length;i+=2) peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));
  for(let i=0;i<step;i+=2) seam=Math.max(seam,Math.abs(pcm.readInt16LE(i+44)-pcm.readInt16LE(pcm.length-step+i)));
  const {stderr,status}=spawnSync(ffmpeg,['-nostats','-i',file,'-af','apad=whole_dur=0.4,ebur128=peak=true:framelog=verbose','-f','null','-'],{encoding:'utf8'});
  if(status) throw Error(stderr);
  const lufs=Number(stderr.match(/I:\s+(-?[\d.]+) LUFS/)[1]);
  const tp=Number(stderr.match(/Peak:\s+(-?[\d.]+) dBFS/)[1]);
  const sp=Number((20*Math.log10(peak/32768)).toFixed(2));
  const music=path.includes('.music.'), ui=path.includes('.ui.'), ambient=path.includes('.ambience.');
  const pass=music ? Math.abs(lufs+23)<=1 && tp<=-3 : ui ? Math.abs(sp+9)<=1 && tp<=-6 :
    ambient ? Math.abs(lufs+30)<=2 && tp<=-6 : tp<=-6;
  rows.push({role,seconds:+seconds.toFixed(3),lufs,tp,sp,seam:music||ambient&&role!=='wind-gust'?seam:null,pass});
}
console.table(rows);
writeFileSync('docs/evidence/audio.json',JSON.stringify({ffmpeg:spawnSync(ffmpeg,['-version'],{encoding:'utf8'}).stdout.split('\n')[0],shortCue:'pad silence to 400 ms',seam:'max abs(first-last) PCM16',rows},null,2)+'\n');
if(rows.some(x=>!x.pass))process.exitCode=1;
