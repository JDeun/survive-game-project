// ICNS container only. Keep the shipped portrait pixels unchanged.
import {readFileSync,writeFileSync} from 'node:fs';
function block(id,data){
  const header=Buffer.alloc(8);
  header.write(id);header.writeUInt32BE(data.length+8,4);
  return Buffer.concat([header,data]);
}
const images=[['ic07','people'],['ic08','people-256']].map(([id,folder])=>
  block(id,readFileSync('prototype/assets/'+folder+'/P.png')));
writeFileSync('assets-source/til.icns',block('icns',Buffer.concat(images)));
