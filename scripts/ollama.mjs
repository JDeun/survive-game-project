import {createDialogue} from '../src/simulation/dialogue.mjs';
import {writeFileSync} from 'node:fs';
const model=createDialogue({enabled:true});
const rows=[];
for(const input of [null,'물은 얼마나 남았어요?', '골목길이 안전할까요?', '안녕하세요']){
  const start=performance.now();
  const result=input?await model.reply(input):await model.health();
  rows.push({input,result,ms:Math.round(performance.now()-start)});
}
console.table(rows);
writeFileSync('docs/evidence/ollama.json',JSON.stringify(rows,null,2)+'\n');
if (!model.available)process.exitCode=1;
