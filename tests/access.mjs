import {browserSession} from './browser-session.mjs';
import axeCore from 'axe-core';
import {strict as assert} from 'node:assert';
import {writeFileSync,readFileSync} from 'node:fs';
const {context,url,close}=await browserSession(4192,{width:1280,height:800});
const page=await context.newPage();
page.setDefaultTimeout(6000);
const checks=[],screens=[],loads=[],errors=[];
const test=(v,name)=>{assert.ok(v,name);checks.push(name);};
const click=async (id,p=page)=>{
  await p.locator('[data-key="'+id+'"]').click();
  await p.locator('#game:not([aria-busy])').waitFor();
};
const ready=async p=>p.locator('#game:not([aria-busy]) h1').waitFor();
const snap=async name=>{
  await page.evaluate(()=>document.fonts.ready);
  const audit=await page.evaluate(async ()=>{
    const {violations,incomplete}=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
    return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
      violations:violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),incomplete:incomplete.map(v=>v.id)};
  });
  screens.push({name,...audit});
  console.log(name,JSON.stringify(audit));
  await page.screenshot({path:'docs/evidence/'+name+'.png',fullPage:true});
};
const read=()=>page.evaluate(()=>localStorage.getItem('survive:WAR-KR-01:v1'));
try{
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept());
  for(let i=0;i<5;i++){
    const t=performance.now();
    const response=await page.goto(url);
    await ready(page);await page.evaluate(()=>document.fonts.ready);
    loads.push(Math.round(performance.now()-t));
    if(!i)test(response.headers()['content-security-policy'].includes("script-src 'self'")&&response.headers()['x-content-type-options']==='nosniff','security headers');
  }
  await page.evaluate(axeCore.source);
  await snap('title');
  await page.keyboard.press('Tab');
  test(await page.locator(':focus').getAttribute('data-key')==='prepare','first tab opens preparation');
  await page.keyboard.press('Enter');
  test(await page.locator('h1').evaluate(el=>el===document.activeElement),'heading receives focus');
  await snap('preparation');
  await page.locator('[name=seed]').fill('2026');
  await page.locator('[name=name]').fill('가을');
  await page.locator('[name=name]').evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true})));
  await page.keyboard.press('Enter');
  test(await page.locator('#start').count(),'synthetic composition Enter does not submit');
  await page.locator('[name=name]').evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})));
  await page.locator('button[type=submit]').click();
  await page.locator('.identity').waitFor();
  test((await page.locator('.identity').innerText()).includes('가을'),'NFC name');
  await snap('living');
  const layouts=[];
  for(const width of [1280,1440,1920]){
    await page.setViewportSize({width,height:width===1280?720:width===1440?900:1080});
    for(const scale of [1,2]){
      layouts.push(await page.evaluate(scale=>{
        document.documentElement.style.fontSize=16*scale+'px';
        return {width:innerWidth,scale,overflow:document.documentElement.scrollWidth-innerWidth,
          clipped:[...document.querySelectorAll('.contents,button')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)};
      },scale));
    }
  }
  await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
  await page.setViewportSize({width:1280,height:800});
  console.log('layouts',layouts);
  writeFileSync('docs/evidence/layouts.json',JSON.stringify(layouts,null,2)+'\n');
  test(layouts.every(l=>!l.overflow&&!l.clipped.length),'100% and 200% text desktop fits');
  const ratios=await page.evaluate(()=>{
    const luminance=color=>{
      const rgb=color.match(/\d+/g).slice(0,3).map(n=>Number(n)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
      return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
    };
    return ['.result span','.result time','.choices button','.choices .time','nav .active','.description'].map(selector=>{
      const el=document.querySelector(selector);
      let bg=el;
      while(getComputedStyle(bg).backgroundColor==='rgba(0, 0, 0, 0)') bg=bg.parentElement;
      return [selector,+((luminance(getComputedStyle(el).color)+.05)/(luminance(getComputedStyle(bg).backgroundColor)+.05)).toFixed(2)];
    });
  });
  writeFileSync('docs/evidence/contrast.json',JSON.stringify(ratios)+'\n');
  test(ratios.every(([,ratio])=>ratio>=4.5),'six computed text contrasts');
  const first=await read();
  await page.keyboard.press('Escape');await page.locator('[data-key=continue]').waitFor();
  await page.keyboard.press('Tab');await page.keyboard.press('Enter');
  await page.locator('.clock').waitFor();
  test(await read()===first,'explicit resume without progress');
  await click('do:search');await click('tab:move');
  await snap('vehicle');
  await click('do:refuel');await click('do:drive:G');
  test((await page.locator('.location').innerText()).includes('지원 회관'),'drive from search');
  await click('do:access_or_return');await click('tab:people');await click('do:contact:N04');
  await page.locator('.ask input').first().fill('물은 있나요?');
  await page.locator('.ask button').first().click();
  await page.getByText(/직접 세어/).waitFor();
  test((await page.locator('.ask p').first().innerText()).includes('기본 대화'),'offline template');
  await click('tab:bag');await snap('bag');
  const other=await context.newPage();
  await other.goto(url);await click('continue',other);
  await click('do:radio:A');const newer=await read();
  await click('do:wait:15',other);
  test(await read()===newer && (await other.locator('footer').innerText()).includes('저장 실패'),'stale tab cannot overwrite newer record');
  await other.close();
  await click('home');await click('settings');await click('backup');
  const download=page.waitForEvent('download');
  await click('export');
  const data=readFileSync(await (await download).path());
  test(JSON.parse(data).journal.includes('drive:G'),'export includes vehicle');
  await click('slot:2');
  const upload=async buffer=>{
    await page.locator('#file').setInputFiles({name:'save.json',mimeType:'application/json',buffer});
    await page.locator('#game:not([aria-busy])').waitFor();
  };
  await upload(data);await upload(Buffer.from('{'));
  test((await page.locator('#notice').innerText()).includes('가져오지 못'),'corrupt import refused');
  await click('home');await click('continue');
  test((await page.locator('.location').innerText()).includes('지원 회관'),'import and slot separation');
  await click('home');await click('settings');await click('slot:1');
  await click('recover');await page.locator('[name=reduce]').check();await page.locator('[name=large]').check();
  await page.locator('[name=volume]').fill('35');
  await page.setViewportSize({width:320,height:740});
  await snap('settings-mobile');
  await click('home');await click('continue');
  test(await page.evaluate(()=>getComputedStyle(document.documentElement).fontSize==='20px'&&getComputedStyle(document.querySelector('button')).transitionDuration==='0s'),'large text / reduced motion');
  await click('tab:move');await snap('move-mobile');
  await click('tab:bag');await snap('bag-mobile');
  await click('do:abandon');await snap('ending-mobile');
  await page.reload();await ready(page);
  test(await page.evaluate(()=>document.documentElement.classList.contains('reduce')&&JSON.parse(localStorage.getItem('til:settings')).volume===35),'settings survive reload');
  test(!errors.length,'no page exceptions');
  test(Math.max(...loads)<4000,'local title and font under 4 s');
  test(screens.every(s=>!s.overflow&&!s.violations.length),'axe WCAG tags and horizontal fit');
} finally {
  writeFileSync('docs/evidence/access.json',JSON.stringify({checks,loads,screens,errors},null,2)+'\n');
  console.log(checks.length,loads,errors);
  await close();
}
