import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {allowed} from '../prototype/server.mjs';

const directory='docs/evidence/';
const index=directory+'art-visual-check.json';
const hash=data=>createHash('sha256').update(data).digest('hex');
const digest=path=>hash(readFileSync(path));
const required=['title','preparation','living','vehicle','bag','settings-mobile','move-mobile','bag-mobile','ending-mobile','region-conflict','region-aid'];
function inputs(){
  const files=[...allowed.keys()].filter(k=>k.endsWith('.png')).map(k=>k.slice(1));
  files.push('assets-source/gallery.py',directory+'art-gallery.png','prototype/game.css','prototype/game.mjs','prototype/artwork.mjs','prototype/map.mjs','prototype/assets/font/NotoSansKR-VF.ttf');
  return Object.fromEntries(files.sort().map(path=>[path,digest(path)]));
}

export function verifyArt(){
  const data=JSON.parse(readFileSync(index));
  assert.deepEqual(data.inputs,inputs(),'Art or UI changed. Recapture with node tests/access.mjs --record-art');
  assert.deepEqual(data.captures.map(c=>c.name),required);
  for(const {name,sha256,rendered} of data.captures){
    assert.equal(sha256,digest(directory+name+'.png'),name);
    assert.ok(rendered.length||name==='settings-mobile',name);
    for(const {path,sha256,w,h} of rendered){
      assert.ok(path.endsWith('.png')&&data.inputs[path],path);
      assert.equal(sha256,data.inputs[path],path);
      const png=readFileSync(path);
      const factor=w/png.readUInt32BE(16);
      assert.ok([1,2,3].includes(factor)&&factor===h/png.readUInt32BE(20),name+' '+path+' '+w+'x'+h);
    }
  }
  assert.notEqual(data.inputs['prototype/assets/places/HP.png'],data.inputs['prototype/assets/endings/ending-survived.png']);
  console.log('Visual evidence:',data.captures.length,'screens,',Object.keys(data.inputs).filter(k=>k.startsWith('prototype/')&&k.endsWith('.png')).length,'PNG hashes and contact sheet');
}

export function artRecorder(page){
  const initial=inputs(),captures=[],served=new Map();
  page.on('response',response=>{
    const path=new URL(response.url()).pathname.slice(1);
    if(path.endsWith('.png')&&response.ok())served.set(path,response.body().then(hash));
  });
  return {
    async capture(name){
      const rows=await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.all([...document.images].map(img=>img.decode()));
        return [...document.querySelectorAll('img, .map image')].flatMap(img=>{
          const {width:w,height:h}=img.getBoundingClientRect();
          if(!w||!h)return [];
          const path=new URL(img.currentSrc||img.getAttribute('href'),location.href).pathname.slice(1);
          if(getComputedStyle(img).imageRendering!=='pixelated')throw Error(path);
          return [{path,w,h}];
        });
      });
      const rendered=[];
      for(const row of rows){
        const sha256=await served.get(row.path);
        assert.equal(sha256,initial[row.path],row.path);
        if(!rendered.some(r=>r.path===row.path&&r.w===row.w&&r.h===row.h))rendered.push({...row,sha256});
      }
      const png=await page.screenshot({fullPage:true,animations:'disabled'});
      captures.push({name,...page.viewportSize(),sha256:hash(png),rendered,png});
    },
    save(){
      assert.deepEqual(inputs(),initial);
      assert.deepEqual(captures.map(c=>c.name),required);
      for(const capture of captures){
        writeFileSync(directory+capture.name+'.png',capture.png);
        delete capture.png;
      }
      writeFileSync(index,JSON.stringify({inputs:initial,captures},null,2)+'\n');
      verifyArt();
    },
  };
}
if(import.meta.main)verifyArt();
