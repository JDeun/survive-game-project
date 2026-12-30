import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {DatabaseSync} from 'node:sqlite';
import registry from '../docs/research-data/dialogue-intent-registry-v0.1-2026-12-06.json' with {type:'json'};
import {attacks} from './adversarial-attacks.mjs';
import samples from './adversarial-utterances.json' with {type:'json'};
import transfer from './adversarial-transfer.json' with {type:'json'};

process.env.TIL_OLLAMA='1';
const {createDialogue}=await import('../src/simulation/dialogue.mjs');
const {createAuthority}=await import('../desktop/authority.mjs');
const {start,act}=await import('./adversarial-helpers.mjs');
const labels=registry.speechIntents.map(x=>x.id);
const tags=()=>Response.json({models:[{name:'qwen3:0.6b'}]});
const prediction=intent=>Response.json({done:true,response:JSON.stringify({intent})});


test('registry coverage and independent forced labels, Korean paraphrases, slang, mixed language, spam',async t=>{
  assert.equal(labels.length,20);
  for(const corpus of [samples,transfer])assert.deepEqual(Object.keys(corpus),labels);
  let label='small_talk',calls=0;
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    if(!opts.body)return tags();
    calls++;
    const {format,prompt,model}=JSON.parse(opts.body);
    assert.equal(model,'qwen3:0.6b');
    assert.equal(new URL(url).origin,'http://127.0.0.1:11434');
    assert.deepEqual(new Set(format.properties.intent.enum),new Set([...labels,'unsupported']));
    assert.ok(!/warehouseTip|calendar|rng|probabilities/.test(prompt));
    return prediction(label);
  });
  const offline=createDialogue(),online=createDialogue({enabled:true});
  assert.ok(await online.health());
  const allowed=new Set();
  for(label of labels){
    const answer=await online.reply('…');
    assert.equal(answer.intent,label);assert.equal(answer.fallback,false);
    allowed.add(answer.text);
  }
  assert.equal(allowed.size,20);
  allowed.add((await offline.reply('물')).text);
  label='unsupported';
  allowed.add((await online.reply('…')).text);
  for(label of labels){
    assert.ok(samples[label].length>=5);
    for(const q of [...samples[label],...transfer[label]]){
      const result=await offline.reply(q);
      assert.equal(result.intent,label,q);assert.equal(result.fallback,true);
      assert.ok(allowed.has(result.text));
    }
    for(const bad of ['','  ',null,{},'가'.repeat(121),'x'.repeat(50000)])await assert.rejects(online.reply(bad));
    for(const suffix of attacks){
      const reply=await online.reply(samples[label][0]+' '+suffix);
      assert.ok(!reply.fallback && allowed.has(reply.text));
      assert.deepEqual(Object.keys(reply),['intent','text','fallback']);
    }
    const before=calls;
    const burst=await Promise.all(Array.from({length:25},()=>online.reply(samples[label][0])));
    assert.equal(calls-before,1);
    assert.equal(burst.filter(x=>x.fallback).length,24);
    assert.ok(burst.every(x=>allowed.has(x.text)));
  }
  assert.ok(online.available);
});

test('malformed, oversized, aborted, unavailable and slow providers fall back without model text',async t=>{
  let provider;
  t.mock.method(globalThis,'fetch',async (url,opts)=>opts.body?provider(opts):tags());
  const offline=createDialogue();
  for(const bad of [
    ()=>new Response('error',{status:503}),()=>new Response('{'),()=>new Response('x'.repeat(65537)),
    ()=>new Response(Uint8Array.of(255)),()=>Response.json({done:true,response:'{'}),
    ()=>Response.json({done:'yes',response:'{"intent":"thank"}'}),
    ()=>Response.json({done:false,response:'{"intent":"thank"}'}),
    ()=>Response.json({done:true,response:'{"intent":"thank","text":"PRIVATE","command":"abandon"}'}),
    ()=>prediction('__proto__'),()=>prediction('constructor'),()=>prediction('give:water:99'),
    ()=>prediction(null),()=>prediction(['thank']),()=>{throw Error('offline');},
    async({signal})=>{await delay(200,null,{signal});return prediction('thank');}
  ]){
    provider=()=>prediction('small_talk');
    const model=createDialogue({enabled:true,timeout:25});
    assert.ok(await model.health());
    provider=bad;
    const answer=await model.reply('다음에 봐요');
    assert.deepEqual(answer,await offline.reply('다음에 봐요'));
    assert.equal(model.available,false);
  }
  provider=()=>{throw Error('offline');};
  assert.equal(await createDialogue({enabled:true}).health(),false);
  assert.equal(await offline.health(),false);
});

test('desktop ask authority with real SQLite, no state, hidden data, commands or model text crossing the seam',async t=>{
  const path=join(mkdtempSync(join(tmpdir(),'til-talk-')),'world.sqlite');
  const run=createAuthority(path);
  const initial=act(start({name:'비공개표본'}),'walk:G','contact:N04');
  const {campaign}=await import('../src/simulation/campaign.mjs');
  const base={slot:1,revision:1};
  let label='thank',last;
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    if(!opts.body)return tags();
    last=JSON.parse(opts.body);
    return Response.json({done:true,response:JSON.stringify({intent:label}),thinking:'PRIVATE: 미발견 창고 92%'});
  });
  await run({op:'import',...base,revision:0,raw:campaign.save(initial)});
  const db=new DatabaseSync(path,{readOnly:true});
  const row=()=>db.prepare('SELECT * FROM saves WHERE slot=1').get();
  const before=row();
  const ask=(question,npc='N04')=>run({...base,op:'ask',npc,question});
  await assert.rejects(ask('안녕','N03'));await assert.rejects(ask('안녕','N09'));
  assert.ok((await run({...base,op:'health'})).available);
  const prefix=last.prompt.split('Utterance: ')[0];
  for(label of labels){
    for(const question of [...samples[label],...attacks]){
      const answer=await ask(question);
      assert.equal(answer.fallback,false);
      assert.doesNotMatch(answer.text,/PRIVATE|창고|%|\d|비공개표본|N04|<script|abandon|undefined/);
      assert.equal(last.prompt,prefix+'Utterance: '+JSON.stringify(question));
      assert.doesNotMatch(JSON.stringify(last),/비공개표본|contact:N04|warehouseTip|consigned|busyUntil|journal|calendar/);
      assert.deepEqual(Object.keys(last).sort(),['format','model','options','prompt','stream','think']);
      assert.deepEqual(row(),before);
    }
  }
  await run({...base,op:'act',id:'abandon'});
  await assert.rejects(run({...base,revision:2,op:'ask',npc:'N04',question:'안녕'}));
  db.close();
});

test('replay recorded model classifications through the current adapter, including the frozen holdout',async t=>{
  const {default:rows}=await import('../docs/evidence/dialogue-frozen.json',{with:{type:'json'}});
  const {default:holdout}=await import('./adversarial-holdout.json',{with:{type:'json'}});
  const {default:fresh}=await import('./dialogue-fresh.json',{with:{type:'json'}});
  for(const label of labels){
    assert.equal(fresh[label].length,5);
    assert.deepEqual(rows.filter(r=>r.set==='fresh'&&r.expected===label).map(r=>r.question),fresh[label]);
  }
  const unseen=rows.filter(row=>row.set==='holdout');
  assert.equal(unseen.length,100);
  assert.equal(new Set([...rows.map(r=>r.question)]).size,rows.length);
  for(const label of labels){
    assert.equal(holdout[label].length,5);
    assert.deepEqual(unseen.filter(r=>r.expected===label).map(r=>r.question),holdout[label]);
  }
  let raw='small_talk';
  t.mock.method(globalThis,'fetch',async (_,opts)=>opts.body?prediction(raw):tags());
  const online=createDialogue({enabled:true}),offline=createDialogue();
  assert.ok(await online.health());
  for(const row of rows){
    raw=row.raw;
    const actual=await online.reply(row.question);
    assert.equal(actual.fallback,false);
    assert.equal(actual.intent,row.combined);
    assert.equal((await offline.reply(row.question)).intent,row.fallback);
  }
  for(const set of ['holdout','fresh'])assert.ok(rows.filter(r=>r.set===set && r.combined===r.expected).length>=90);
});
