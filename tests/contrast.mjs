import assert from 'node:assert/strict';

// Axe cannot see through the cover gradient, nested scrollers or SVG images.
// Keep the artwork and map text stroke in place. Measure the actual background
// through each glyph, using black/white renders to identify its footprint.
export async function measureContrast(page, targets) {
  const results=[];
  for(const {selector,reason} of targets){
    const el=page.locator(selector);
    const {property,original,foreground}=await el.evaluate(node=>{
      node.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
      const style=getComputedStyle(node), svg=node instanceof SVGTextElement;
      for(let p=node;p;p=p.parentElement){
        const s=getComputedStyle(p);
        if(s.opacity!=='1'||s.mixBlendMode!=='normal'||s.filter!=='none')throw Error('Unsupported text compositing');
      }
      if(svg && style.fillOpacity!=='1')throw Error('Translucent map text');
      return {property:svg?'fill':'-webkit-text-fill-color',original:node.getAttribute('style'),
        foreground:svg?style.fill:style.webkitTextFillColor};
    });
    assert.match(foreground,/^rgb\(\d+, \d+, \d+\)$/,selector);
    const frames=[];
    try{
      for(const color of ['transparent','black','white']){
        await el.evaluate((node,[property,color])=>node.style.setProperty(property,color,'important'),[property,color]);
        frames.push((await el.screenshot({animations:'disabled'})).toString('base64'));
      }
    }finally{
      await el.evaluate((node,style)=>style===null?node.removeAttribute('style'):node.setAttribute('style',style),original);
    }
    const measurement=await page.evaluate(async ({frames,foreground})=>{
      const pixels=await Promise.all(frames.map(async encoded=>{
        const image=await createImageBitmap(new Blob([Uint8Array.fromBase64(encoded)],{type:'image/png'}));
        const ctx=new OffscreenCanvas(image.width,image.height).getContext('2d');
        ctx.drawImage(image,0,0);
        return ctx.getImageData(0,0,image.width,image.height);
      }));
      const [background,black,white]=pixels;
      if(pixels.some(f=>f.width!==background.width||f.height!==background.height))throw Error('Layout changed');
      const luminance=rgb=>rgb.reduce((sum,c,i)=>{
        const n=c/255;
        return sum+[.2126,.7152,.0722][i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
      },0);
      const fg=luminance(foreground.match(/\d+/g).map(Number));
      let samples=0,minimum=Infinity,worst;
      for(let i=0;i<background.data.length;i+=4){
        if(white.data[i]-black.data[i]<128)continue; // exclude antialiased fringe
        const rgb=[...background.data.slice(i,i+3)],bg=luminance(rgb);
        const ratio=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
        if(ratio<minimum){minimum=ratio;worst=rgb;}
        samples++;
      }
      return {samples,minimum,worst};
    },{frames,foreground});
    assert.ok(measurement.samples>0 && measurement.minimum>=4.5,selector+' '+JSON.stringify(measurement));
    results.push({selector,reason,foreground,...measurement,minimum:Math.floor(measurement.minimum*100)/100});
  }
  return results;
}
