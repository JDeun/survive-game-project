// Rasterize the local historical scene drawings without a remote resource.
import {drawings} from './scenes.mjs';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
const browser=await chromium.launch();
try{
  const page=await browser.newPage();
  for(const [name,draw] of Object.entries(drawings)){
    if(name==='HP')continue; // The kitchen is now drawn directly in rooms.py.
    const png=await page.evaluate(async svg=>{
      const img=new Image();
      const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
      try{
        img.src=url;await img.decode();
        const c=document.createElement('canvas');c.width=256;c.height=144;
        const pen=c.getContext('2d');pen.drawImage(img,0,0,256,144);
        return c.toDataURL().split(',')[1];
      }finally{URL.revokeObjectURL(url);}
    },draw());
    writeFileSync(join(process.argv[2],name+'.png'),Buffer.from(png,'base64'));
  }
}finally{await browser.close();}
