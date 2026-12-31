import { diagram, mapKey, geography, sourceFiles } from './map.mjs';
import { slots, select, deleteProfile, run, saveAgain, recover, backup, exportSave, desktop, ask, health } from './saves.mjs';

import { artwork, peopleArtwork, portraitArtwork, scaledPortraits, itemArtwork, placeImage, facility, markerArtwork,
  glyphArtwork, incidentVehicles, vehicleArtwork, endingArtwork } from './artwork.mjs';
import { ambience, cue, music, silence, sound, volume, toggleSound } from './audio.mjs';


import { bagLimits, capacity, clock, DAY, defaultPrep, items, places, price, profiles, reserves, seasons } from '../src/simulation/district.mjs';

const root = document.querySelector('#game');
const notice = document.querySelector('#notice');

const title = "'Til When?";
const tabs = { body: '생활', stock: '물자', bag: '배낭', move: '이동', people: '이웃', log: '기록' };
const tabGlyphs = { body: 'health', stock: 'search', bag: 'bag', move: 'move', people: 'talk', log: 'save' };
const actionGlyphs = {
  search: 'search', sleep: 'sleep', eat: 'eat', meal: 'eat', drink: 'drink', contact: 'talk',
  barter: 'trade', offer: 'trade', replace_cell: 'repair', wait: 'wait', withdraw: 'hide',
  treat: 'injury', resist: 'danger', access_or_return: 'move', claim_service: 'support',
};
const actionSounds = { eat: 'eat', meal: 'eat', drink: 'drink', wear_or_remove: 'wearing' };
const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const kg = grams => (grams / 1000).toFixed(2) + ' kg';
const pad = n => String(n).padStart(2, '0');
const hour = t => pad(Math.floor(clock(t) / 60)) + ':' + pad(clock(t) % 60);
const date = t => Math.floor((t + 1080) / DAY) + 1 + '일째';
const duration = m => [m >= 60 ? Math.floor(m / 60) + '시간' : '', m % 60 ? m % 60 + '분' : ''].filter(Boolean).join(' ');
let v, page='home',tab='body',prep,timer,busy=false,composing=false;
const settings={volume:80,large:false,reduce:false};
try {
  const stored=JSON.parse(localStorage.getItem('til:settings') || '{}');
  if(Number.isInteger(stored.volume)&&stored.volume>=0&&stored.volume<=100)settings.volume=stored.volume;
  settings.large=stored.large===true;
  settings.reduce=stored.reduce===true;
}catch{}
function applySettings(){
  volume(settings.volume/100);
  document.documentElement.classList.toggle('large',settings.large);
  document.documentElement.classList.toggle('reduce',settings.reduce);
}
applySettings();
const paths = {
  sound: '<path d="M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  back: '<path d="M21 12H4m6-6-6 6 6 6"/>',
  log: '<path d="M5 3h15v18H5zM3 7h4m-4 5h4m-4 5h4M10 8h6m-6 4h6"/>',
};
const icon = name => '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true">' + paths[name] + '</svg>';
const glyph = name => name ? `<img class="glyph" src="${glyphArtwork[name].src}" alt="" aria-hidden="true">` : '';
const btn = (key, html, cls = '', disabled = false) =>
  '<button type="button" data-key="' + key + '" class="' + cls + '"' + (disabled ? ' disabled' : '') + '>' + html + '</button>';

function notify(text) {
  clearTimeout(timer);
  notice.textContent = text;
  timer = setTimeout(() => { notice.textContent = ''; }, 4200);
}

const raining = () => v.weather === '호우';
function syncSound() {
  if (page === 'ending' && v.outcome === 'DEAD') return silence();
  ambience(page !== 'play' ? null : v.inside ? 'indoor' : raining() ? 'rain-loop' : 'outdoor');
  if (page !== 'play') return music('neutral');
  const minute = clock(v.t);
  const recovering = ['restore', 'release', 'clear', 'reunion', 'distribution'].includes(v.event?.type);
  music(recovering ? 'recovery' : v.transit || minute < 360 || minute >= 1140 ||
    ['fire', 'coerce', 'conflict', 'block'].includes(v.event?.type) ? 'tension' : 'neutral');
}

function actionCue(action, next) {
  if (next.outcome) {
    silence();
    if (next.outcome.startsWith('SURVIVED')) cue('complete');
    return;
  }
  cue(next.event ? 'receive' : 'accept');
  const effect = action.activity === 'move' ? 'footsteps' : actionSounds[action.id.split(':')[0]];
  if (effect) cue(effect);
  if (next.event?.id === 'ENV.strong_wind') cue('wind-gust');
}

function soundControl() {
  return btn('sound', icon(sound ? 'sound' : 'mute') + (sound ? '소리 켜짐' : '소리 꺼짐'), 'plain');
}

function illustration({ src, alt }, fallback, srcset) {
  return `<img class="illustration" src="${src}" alt="${alt}"${srcset ? ' srcset="' + srcset + '"' : ''}${fallback ? ' data-fallback="' + fallback + '"' : ''}>`;
}

function portrait(id, met = true) {
  const fallback = 'anon-' + (1 + id.charCodeAt(id.length - 1) % 3);
  const image = id === 'P' ? portraitArtwork.P : met && peopleArtwork[id];
  if (!image) return illustration(portraitArtwork[fallback]);
  const srcset = scaledPortraits[256][id] &&
    `${image.src} 1x, ${scaledPortraits[256][id].src} 2x, ${scaledPortraits[384][id].src} 3x`;
  return illustration(image, fallback, srcset);
}

function itemLabel(id, suffix, detail) {
  return `<div class="item">${illustration(itemArtwork[id])}
    <div>${items[id].name}${suffix}<small>${detail}</small></div></div>`;
}

root.addEventListener('error', e => {
  const img = e.target;
  if (!img.matches('img')) return;
  const fallback = portraitArtwork[img.dataset.fallback];
  if (fallback) {
    delete img.dataset.fallback;
    img.removeAttribute('srcset');
    img.alt = fallback.alt;
    img.src = fallback.src;
  } else if (img.closest('.scene')) img.replaceWith(img.alt);
  else img.remove();
}, true);

function home() {
  const hasSave = slots.hasSave || slots.unsaved;
  return `<section class="cover">
    ${illustration(artwork.title)}
    <div class="coverMenu">
      <h1>${title}</h1>
      <p>수도꼭지에서 물이 나오지 않는다.<br>전쟁이 끝날 때까지, 이 동네에서 버텨야 한다.</p>
      <div class="menu">
        ${hasSave ? btn('continue', '이어하기' + icon('arrow'), 'primary') : ''}
        ${btn('prepare', '새로 시작' + icon('arrow'), hasSave ? '' : 'primary')}
        ${slots.lastReceipt?hint('직전 요청 · '+({accepted:'저장 확인',rejected:'거절됨',unknown:'완료 여부 미확인'})[slots.lastReceipt]):''}
        ${btn('guide', '플레이 방법' + icon('log'), 'plain')}
        ${btn('settings','저장과 설정 · '+slots.slot+'번 칸','plain')}
        ${slots.blocked || slots.unsaved ? '<p class="warning">저장 불가 · 저장과 설정을 확인하세요.</p>':''}
      </div>
    </div>
    <footer><span>틸웬 · 서울, 가상의 생활권</span>${soundControl()}</footer>
  </section>`;
}

function preferences(){
  const canSave=slots.hasSave||slots.unsaved;
  return `<section class="sheet help settings">
    <header>${btn('home',icon('back')+' 처음으로','plain')}${soundControl()}</header>
    <h1>저장과 설정</h1>
    <h2>회차 보관 <span>${desktop?'SQLite':'이 브라우저'}</span></h2>
    <div class="slots">${[1,2,3].map(i=>btn('slot:'+i,i+'번 칸',slots.slot===i?'primary':'')).join('')}</div>
    <p class="hint">${slots.blocked?'저장소를 열 수 없습니다. 원본은 그대로입니다.':slots.unsaved?'저장되지 않은 진행이 있습니다. 먼저 파일로 내보내세요.':slots.hasSave?'저장된 회차가 있습니다.':'빈칸입니다.'}</p>
    <div class="choices">
      ${btn('export','기록 내보내기','',!canSave)}
      ${btn('import','기록 가져오기','',slots.blocked)}
      ${btn('backup',desktop?'전체 백업':'이 칸 백업','',!slots.hasSave||slots.unsaved)}
      ${desktop?btn('delete','이 칸의 프로필 삭제','danger',!slots.hasSave||slots.blocked):''}
      ${btn('recover',desktop?'전체 백업 복원':'이 칸 복원','',!slots.backup)}
    </div>
    <input type="file" id="file" accept=".json,application/json" hidden>
    <h2>화면과 소리</h2>
    <label>전체 음량 <output id="volume">${settings.volume}%</output><input type="range" name="volume" value="${settings.volume}" min="0" max="100"></label>
    <label><input type="checkbox" name="large" ${settings.large?'checked':''}>큰 글자</label>
    <label><input type="checkbox" name="reduce" ${settings.reduce?'checked':''}>움직임 줄이기</label>
    ${desktop?heading('이웃 대화')+hint('로컬 모델을 켠 경우 질문만 이 기기의 Ollama로 보냅니다. 연결이 끊기면 기본 대화를 사용합니다.')+btn('health',slots.available?'로컬 연결 확인됨':'로컬 연결 확인'):''}
    <details><summary>제작과 이용 고지</summary>
      <p>© OpenStreetMap contributors · ODbL 1.0</p>
      <p>글꼴 Noto Sans KR · © 2014–2021 Adobe</p>
      ${[['/licenses/NOTICE.txt','출처'],['/licenses/ODbL-1.0.txt','ODbL'],['./assets/font/OFL.txt','OFL'],['/licenses/Electron.txt','Electron'],['/licenses/Chromium.html','Chromium'],['/RegionPackage.json','지역 자료 목록']].map(([path,label])=>'<a download href="'+path+'">'+label+'</a>').join(' · ')}
    </details>
  </section>`;
}

function guide() {
  return `<section class="sheet help">
    <header>${btn('home', icon('back') + ' 처음으로', 'plain')}${soundControl()}</header>
    <h1>하루를 보내는 법</h1>
    <h2>시계는 선택할 때만 움직인다</h2>
    <p>화면을 읽고 탭을 옮기는 동안은 시간이 멈춥니다. 행동에 적힌 시간만큼 이웃들도 움직입니다. 전쟁이 끝나는 날은 미리 알 수 없습니다.</p>
    <h2>먼저, 오늘 먹을 것</h2>
    <p>물자에서 집에 둔 생수와 건조식을 챙기고 생활에서 먹고 마십니다. 수분과 영양이 바닥나거나 몸이 차가워지면 건강을 잃습니다. 잠을 자는 동안에도 물과 식량이 듭니다. 사기가 낮으면 이동이 길어집니다.</p>
    <h2>문 밖으로</h2>
    <p>이동하면 건물 입구에 섭니다. 생활에서 안으로 들어가야 쉽니다. 지원 회관은 09–17시, 임시 대피소는 09–19시에 배급합니다. 상점에서는 09–18시에 김현우와 생수나 여분의 가방을 건조식으로 바꿀 수 있습니다. 이웃에서 먼저 조건에 합의하세요.</p>
    <h2>다치면</h2>
    <p>부상은 매분 건강을 깎습니다. 집, 대피소, 운영 중인 회관 의원에서 처치하세요. 중상은 안정화 뒤 같은 곳에서 본처치를 받아야 합니다. 잃은 건강은 돌아오지 않습니다.</p>
    <p>선택한 칸에 행동마다 저장합니다. 집을 수색하면 차 열쇠를 찾습니다. 비축 상자의 습기와 냉장 식품의 노출 시간을 살피세요. 회차 포기는 되돌릴 수 없습니다. 모든 장소와 처치 효과는 게임 속 설정입니다.</p>
    ${btn('prepare', '시작 준비' + icon('arrow'), 'primary')}
  </section>`;
}

function preparation() {
  return `<section class="sheet">
    <header>${btn('home', icon('back') + ' 처음으로', 'plain')}${soundControl()}</header>
    <h1>문을 닫기 전에</h1>
    <form id="start"><div class="preparation">
      <div>
        <h2>시작 조건</h2>
        <div class="pair">
          <label>이름<input name="name" maxlength="32" value="정민재" required></label>
          <label>회차 번호<input name="seed" type="number" value="${crypto.getRandomValues(new Uint32Array(1))[0]}" min="0" max="4294967295" required></label>
        </div>
        <p class="hint">시작 조건과 회차 번호가 같으면 같은 세계에서 시작합니다.</p>
        <fieldset><legend>계절</legend><div class="switches">${Object.entries(seasons).map(([k, name]) =>
          `<label><input type="radio" name="season" value="${k}" ${k === 'autumn' ? 'checked' : ''}><span>${name}</span></label>`).join('')}</div></fieldset>
        <label>준비 방식<select name="profile"><option value="">자유 준비 · 기존 규칙</option>${Object.entries(profiles).map(([id,[title]])=>'<option value="'+id+'">첫 지역 · '+title+'</option>').join('')}</select></label>
        <fieldset id="free-reserve"><legend>집에 남은 비축분</legend><div class="switches">${Object.keys(reserves).map(k =>
          `<label><input type="radio" name="reserve" value="${k}" ${k === '14' ? 'checked' : ''}><span>${k}일분</span></label>`).join('')}</div></fieldset>
        <p class="hint" id="reserve"></p>
        <p>배낭에는 겉옷, 손전등, 라디오, 빈 물통이 있습니다. 집에 둔 물건은 출발 뒤에 챙길 수 있습니다.</p>
      </div>
      <div>
        <div id="first-cart" hidden><label>추가 구매 · 예산 4P<select name="cart">
          <option value="00">구매 안 함</option><option value="10">생수 500 mL 한 병 · 2P</option><option value="20">생수 500 mL 두 병 · 4P</option>
          ${slots.unlocked?'<option value="01">빈 용기 750 mL · 2P</option><option value="11">생수 한 병과 빈 용기 · 4P</option>':''}
        </select></label><p>집에서 생수 한 병과 건조식 한 팩을 먼저 챙깁니다. 이 칸에서 생존한 뒤에는 빈 용기도 살 수 있습니다.</p></div>
        <div id="free-cart"><h2>준비 물품 <output id="price"></output></h2>
        ${Object.keys(defaultPrep).map(k => `<div class="line">
          ${itemLabel(k, ' · ' + items[k].p + 'P', items[k].note)}
          <div class="stepper">${btn('less:' + k, '−<span class="sr">' + items[k].name + ' 빼기</span>')}
            <output id="qty-${k}"></output>${btn('more:' + k, '+<span class="sr">' + items[k].name + ' 추가</span>')}</div>
          </div>`).join('')}
        <p class="hint">준비 포인트는 시작 후에 쓸 수 없습니다.</p></div>
        <button class="primary" type="submit">이대로 시작${icon('arrow')}</button>
      </div>
    </div></form>
  </section>`;
}

function updatePrep() {
  const profile=document.querySelector('[name=profile]').value;
  document.querySelector('#first-cart').hidden=!profile;
  document.querySelector('#free-cart').hidden=document.querySelector('#free-reserve').hidden=!!profile;
  if(profile){
    const [,large,medium,water,food,can,pouch,retort,snack]=profiles[profile];
    document.querySelector('#reserve').textContent='생수 '+(large*2+medium+water/2)+' L · 건조식 '+food+'팩 · 그 밖의 식품 '+(can+pouch+retort+snack)+'개';
    return;
  }
  const cost = price(prep);
  document.querySelector('#price').textContent = cost + ' / 100 P';
  const { water, food } = reserves[document.querySelector('[name=reserve]:checked').value];
  document.querySelector('#reserve').textContent = '생수 ' + water + '병 · 건조식 ' + food + '팩. 실제로 버티는 날수는 달라집니다.';
  for (const k in prep) {
    document.querySelector('#qty-' + k).textContent = prep[k];
    document.querySelector('[data-key="less:' + k + '"]').disabled = !prep[k];
    document.querySelector('[data-key="more:' + k + '"]').disabled = cost + items[k].p > 100;
  }
}

root.addEventListener('toggle', async e => {
  const details = e.target;
  if (!details.open || !details.matches('.geography')) return;
  const container = details.querySelector('.geometry');
  if (container.querySelector('svg')) return;
  try {
    if(desktop){
      const {svg}=await window.til.request({op:'geometry',slot:slots.slot,revision:slots.revision});
      if(details.isConnected)container.innerHTML=svg;
      return;
    }
    const data = await Promise.all(sourceFiles.map(async url => (await fetch(url)).json()));
    if (details.isConnected) container.innerHTML = geography(v, ...data);
  } catch {
    container.textContent = '지리 자료를 읽지 못했습니다. 위 연결도는 계속 사용할 수 있습니다.';
  }
}, true);

function stats() {
  const bars = { H: ['건강', 'health'], W: ['수분', 'thirst'], N: ['영양', 'hunger'],
    S: ['체력', 'fatigue'], T: ['온열', 'cold'], M: ['사기', 'morale'] };
  return `<div class="stats">${Object.entries(bars).map(([k, [label, symbol]]) => {
    const n = k === 'M' ? v.morale : Math.ceil(v.body[k] / 60);
    return `<div class="stat ${n <= 25 ? 'critical' : ''}"><span>${glyph(symbol)}${label}</span><strong>${n}</strong>
      <meter min="0" max="100" value="${n}" aria-label="${label}"></meter></div>`;
  }).join('')}</div>`;
}

function buttons(actions) {
  const destination = { residential: 'home', commercial: 'shop', public: 'public', support: 'support', transport: 'transport' };
  return '<div class="choices">' + actions.map(a => btn('do:' + a.id,
    glyph(a.to ? destination[facility[a.to]] : actionGlyphs[a.id.split(':')[0]]) +
    '<span>' + a.label + (a.to ? '<small>부상 위험 ' + a.chance + '%</small>' : '') +
    '</span><span class="time">' + duration(a.minutes) + '</span>', a.confirm ? 'danger' : '')).join('') + '</div>';
}
const group = k => v.actions.filter(a => a.group === k);
const heading = s => '<h2>' + s + '</h2>';
const hint = s => '<p class="hint">' + s + '</p>';
const stockList = bag => Object.entries(bag).filter(([, n]) => n).map(([k, n]) =>
  `<span class="stockItem">${illustration(itemArtwork[k])}${items[k].name} ${n}</span>`).join(' · ');

function living() {
  const injury = v.injury;
  const care = group('body').filter(a => a.id.startsWith('treat'));
  const goIn = group('place').filter(a => a.id === 'access_or_return');
  const sleep = group('body').filter(a => a.id.startsWith('sleep'));
  const basics = group('body').filter(a => !care.includes(a) && !sleep.includes(a));
  let html = '';
  if (injury) {
    html += '<p class="warning">' + glyph('injury') + '부상 ' + v.body.I + '단계 · ' + (injury.stable ? '안정화됨. 떠나면 다시 안정화해야 합니다.' :
      '건강이 매시간 ' + (3 * v.body.I) + '씩 줄어듭니다.') + '</p>' + buttons(care);
    if (!care.length) html += hint('집이나 대피소 안, 또는 회관 의원 운영 중에 처치품이 필요합니다. 경상·안정화·본처치 각 1개, 응급 안정화 3개(도움이 있으면 2개).');
  }
  if (!v.inside) html += buttons(goIn) + hint(v.closed ? '현재 출입이 중단됐습니다.' :
    goIn.length ? '건물 안에서 쉬거나 물자를 받을 수 있습니다.' :
    v.location === 'W' ? '창고에는 관리인만 들어갑니다.' : '여기 사는 이웃의 신뢰를 얻어야 들어갈 수 있습니다.');
  html += heading('몸 돌보기') + buttons(basics);
  if (!v.bag.food || !v.bag.water) html += hint('물자에서 비축분을 챙기거나 배급소를 찾아보세요.');
  if (sleep.length) html += heading('잠들기') + buttons(sleep);
  html += heading('주변 살피기') + buttons(group('place').filter(a => !goIn.includes(a)));
  if (!v.searched && !group('place').some(a => a.id === 'search') && v.location !== 'W')
    html += hint(glyph('fog') + '어두운 곳은 배낭에서 손전등을 켠 뒤 수색합니다.');
  if (v.searched) html += hint('주변을 수색했습니다. 발견한 물건은 물자에서 챙길 수 있습니다.');
  return html;
}

function supplies() {
  const stock = group('stock');
  const claimed = stock.filter(a => a.id.startsWith('claim_service'));
  const care=v.stockCare;
  return (v.bottle750!=null?hint('추가 물통 '+v.bottle750+' / 750 mL'):'')+heading('이곳에 둔 물건') + (care && (care.lost || v.cache.food>40) ? hint((care.classic?'40팩을 넘는 비축분은 7일마다 ¼을 잃습니다. 방습 점검으로 막을 수 있습니다.':'40팩을 넘으면 매주 습기로 ⅙을 잃을 수 있습니다. 점검하면 손실 확률이 55%에서 25%로 낮아집니다.')+' 누적 손실 '+care.lost+'팩'+(care.until>v.t?' · 점검 효과 '+duration(care.until-v.t):'')):'') + quality() + hint(stockList(v.cache) || '챙길 물건이 없습니다. 주변을 수색하거나 다른 곳으로 이동하세요.') +
    buttons(stock.filter(a => !claimed.includes(a))) +
    (['G', 'R'].includes(v.location) ? heading('배급' + (v.location === 'G' ? ' · 의원' : '')) +
      hint(v.location === 'G' ? '배급과 진료 09–17시' : '배급 09–19시') +
      hint(v.depot ? '남은 배급분 · ' + (stockList(v.depot) || '소진') : '입구에서 안으로 들어가세요.') +
      buttons(claimed) : '') + (v.location === 'C' ? hint('이웃에서 김현우에게 교환을 제안할 수 있습니다.') : '') +
    hint('가방이 무거우면 한 번에 챙길 수 있는 양이 줄어듭니다.');
}

function quality(){
  return Object.entries(v.lots).map(([k,lot])=>hint(items[k].name+' · '+(lot.exposure>=lot.limit?'변질됨':'섭취 가능')+' · 냉장 '+lot.cold+'분 / 상온 '+lot.warm+'분')).join('');
}
function packing(){
  return Object.entries(bagLimits).filter(([k])=>v.bag[k]).map(([k,limit])=>{
    const bag=v.packed[k]??{};
    return heading(items[k].name+' · '+Object.values(bag).reduce((a,b)=>a+b,0)+' / '+limit+'칸')+
      hint(stockList(bag)||'빈 가방입니다. 가방은 비워야 내려놓거나 교환할 수 있습니다.')+
      buttons(group('packing').filter(a=>a.id.split(':')[1]===k));
  }).join('');
}
function vehicle(){
  return v.vehicles.map(van=>heading(illustration(vehicleArtwork[van.key])+van.name)+
    hint('상태 '+van.condition+'% · 구간당 −'+van.wear+'%'+(van.condition<=van.wear?' · 운행 불가':'')+
      (van.motor?' · 연료 '+van.fuel+' / 5'+(van.atBase?' · 보관 연료 '+van.spare:''):'')+
      (van.load?' · 적재 생수 '+van.load.water+'병, 건조식 '+van.load.food+'팩':''))+
    hint(van.detail+' · 상태 50% 이하에서 가위로 한 번 정비할 수 있습니다.')+
    buttons(group('vehicle').filter(a=>a.vehicle===van.key))+buttons(group('move').filter(a=>a.vehicle===van.key))).join('')+
    hint('주변을 수색하면 이곳에 세워 둔 탈것을 찾을 수 있습니다.');
}
function inventory() {
  return heading('배낭 <span>' + kg(v.weightG) + ' / ' + kg(capacity) + '</span>') +
    '<div class="inventory">' + Object.entries(v.bag).filter(([, n]) => n).map(([k, n]) => {
      const ml = k === 'flask' ? v.flask : k === 'foldable-water-container' ? v.foldedWater : null;
      const detail = items[k].trade ? '상점 교환용' : items[k].nutrition ? '영양 +' + items[k].nutrition : items[k].note;
      return itemLabel(k, ' × ' + n, kg(items[k].g * n + (ml ?? 0)) +
        (ml === null ? '' : ' · ' + ml + '&nbsp;mL') + '<br>' + detail);
    }).join('') + '</div>' +
    hint('손전등 ' + (v.lit ? '켜짐 ' : '꺼짐 ') + v.power.light + '분 · 라디오 ' + Math.floor(v.power.radio / 2) + '분') +
    quality()+packing()+hint('나머지는 기본 배낭에 둡니다. 모든 가방의 합계는 10 kg 이내입니다.')+
    hint('전지 '+v.batteries.length+'개 장착 이력 · 누적 소모 '+v.batteries.reduce((a,b)=>a+b.spent,0)+'q · 조명 1q, 라디오 2q / 분')+
    buttons(group('bag').filter(a => !a.id.startsWith('leave'))) + heading('라디오') +
    (v.receiver?hint('휴대 '+v.receiver.channel+(v.receiver.hall?' · 회관 '+v.receiver.hall+' 남은 전력 '+v.receiver.hallQ+'q':'')+' · 매시 00·30분 공식, 15·45분 지역 방송. 주민 방송과 겹칩니다.'):'')+
    (group('radio').length ? buttons(group('radio')) : hint('전지가 소진됐습니다. 새 전지를 교체하세요.')) +
    heading('이곳에 두기') + buttons(group('bag').filter(a => a.id.startsWith('leave')));
}

function people() {
  let html = v.commitments.map(p=>hint((v.people.find(n=>n.id===p.npc)?.name??'약속한 이웃')+' · 물 한 병 · '+
    ({kept:'지킴',broken:'지키지 못함',closed:'종료',open:'남은 시간 '+duration(Math.max(0,p.due-v.t))})[p.status])).join('');
  if (v.location === 'C') html += heading('물물교환 · 09–18시') + (group('trade').length ?
    buttons(group('trade')) + hint('제안 후 30분 안에 이행하세요. 매시 정각부터 3분 간격으로 교환할 수 있습니다.') :
    hint('상점 안에서 김현우와 교환합니다. 밀봉된 생수나 여행 가방, 등산 배낭, 지퍼 파우치를 가져오세요.'));
  if (!v.people.length) html += hint('말을 걸 수 있는 사람이 보이지 않습니다. 이웃들은 시간에 따라 자리를 옮깁니다.');
  return html + v.people.map(n => heading(portrait(n.id, n.trust !== null) + n.name + ' <span>' +
    (n.trust === null ? glyph('unknown') + '첫 만남' : '신뢰 ' + n.trust + (n.hungry ? ' · 끼니를 거름' : '')) + '</span>') +
    buttons(group('people').filter(a => a.npc === n.id))+(n.trust===null?'':`<form class="ask" data-npc="${n.id}"><label>${n.name}에게 짧게 묻기<input required maxlength="120" name="question"></label><button>묻기 · ${slots.available?'로컬 분류':'기본 대화'}</button><p role="status"></p></form>`)).join('');
}

function entries(rows) {
  return rows.map(e => '<div class="entry"><time>' + date(e.at) + ' ' + hour(e.at) + '</time><span>' + esc(e.text) + (e.receivedAt?'<small>발행 '+(e.issuedAt==null?'미상':hour(e.issuedAt))+' · 수신 '+hour(e.receivedAt)+(e.fragments?.some(m=>v.corrections.includes(m))?' · 뒤에 정정됨':'')+(v.t-e.receivedAt>=1440?' · 하루 이상 지난 소식':'')+'</small>':'') + (e.cost ? '<small>' + duration(e.cost) + '</small>' : '') + '</span></div>').join('');
}

function panel() {
  if (v.transit) return heading(glyph('blocked') + '이동 중 · 진입로 차단') + buttons(group('body')) + mapKey(v);
  if (v.event) {
    const { id, heading: title, body } = v.event;
    const vehicle = vehicleArtwork[incidentVehicles[id]];
    const symbol = id === 'HLT.illness_context' ? 'illness' : id.startsWith('CON.') ? 'unknown' : null;
    return '<div class="incident">' + heading(glyph(symbol) + title) + (vehicle ? illustration(vehicle) : '') +
      '<p>' + body + '</p>' + (v.job?hint('남은 시간 '+(3-v.job.elapsed)+'분 · 건조식 '+v.job.reserved+'팩을 따로 두었다.'): '') + buttons(group('event')) + '</div>';
  }
  if (tab === 'stock') return supplies();
  if (tab === 'bag') return inventory();
  if (tab === 'people') return people();
  if (tab === 'move') return heading(glyph('route') + '걸어서 갈 수 있는 곳') + (group('move').length ? buttons(group('move').filter(a=>!a.drive)) : hint(glyph('blocked') + '현재 통행할 수 있는 길이 없습니다. 생활에서 시간을 보내고 다시 확인하세요.')) +
    hint('시간은 짐과 날씨, 몸 상태에 따라 달라집니다. 이동하면 펴 둔 담요를 접습니다.') +
    vehicle()+diagram(v) + mapKey(v);
  if (tab === 'log') return heading('받은 소식') + (entries(v.reports) || hint('방송을 듣거나 게시물을 확인하세요.')) +
    heading('최근 행동') + entries(v.log);
  return living();
}

const effects = {
  fire: '화재', close: '폐쇄', block: '통행 차단', detour: '이동 지연', blackout: '정전', signal: '통신 중단',
  heating: '난방 중단', sanitation: '위생 악화', supply: '배급 중단', clinic: '휴진', hazard: '통행 위험',
  admin: '회관 배급 중단', shelterGate: '대피소 출입 제한', care: '수면 제한', water: '물 배급 중단',
  restrict: '출입 제한', hold: '이용 보류', entry: '진입 차단', structure: '구조 손상', episode: '재난 발생', hygiene: '위생 제한',
};

function play() {
  const [name, text] = places[v.location];
  const low = [v.body.W < 1500 && '물이 필요합니다', v.body.N < 1500 && '끼니가 필요합니다',
    v.body.T < 1500 && '몸이 차갑습니다', v.morale < 25 && '사기 저하로 이동이 느립니다'].filter(Boolean);
  return `<div class="play">
    <header class="bar"><b>${title}</b>
      <div class="clock">${date(v.t)} <strong>${hour(v.t)}</strong> · ${seasons[v.start.season]} · ${v.weather}</div>
      <div class="tools">${soundControl()}${btn('save', glyph('save') + (slots.unsaved ? '저장 재시도' : '저장'), 'plain')}${btn('pause','정지','plain')}${btn('home', '처음으로', 'plain')}</div>
    </header>
    <div class="workspace">
      <aside>
        <div class="scene ${v.inside ? 'inside' : ''}">${v.transit ? diagram(v) : illustration(placeImage(v.location, clock(v.t), raining(), v))}</div>
        <div class="location">${v.transit ? glyph('route') : illustration(markerArtwork[facility[v.location]])}<h1>${v.transit ? '이동 중' : name}</h1><span>${v.transit ? places[v.transit.to][0] + ' 방향' : v.inside ? '실내' : '입구'}</span></div>
        <p class="description">${text}</p>
        <div class="identity">${portrait('P')}<div><strong>${esc(v.start.name)}</strong>
          ${v.body.I ? glyph('injury') + '부상 ' + v.body.I + '단계' : '부상 없음'} · ${v.parka ? '방한 외투 착용' : v.worn ? '겉옷 착용' : '겉옷 미착용'}${v.installed ? ' · 담요 사용' : ''}</div></div>
        ${stats()}
        ${v.notices.length ? hint(v.notices.map(e => glyph(e.key === 'block' ? 'blocked' : 'hazard') + (e.target ? (e.key==='signal'?e.target+' 채널':places[e.target]?.[0]??e.target) + ' ' : '') + effects[e.key]).join(' · ')) : ''}
        <div class="carry">${glyph('bag')} 생수 ${v.bag.water}병 · 건조식 ${v.bag.food}팩 · 처치품 ${v.bag.aid}개 <span>${kg(v.weightG)}</span></div>
        ${low.length ? '<p class="warning">' + glyph('danger') + low.join(' · ') + '</p>' : ''}
      </aside>
      <section class="panel">
        <nav aria-label="행동">${Object.entries(tabs).map(([k, label]) =>
          btn('tab:' + k, glyph(tabGlyphs[k]) + label, k === tab && !v.event ? 'active' : '', !!v.event || !!v.transit)).join('')}</nav>
        <div class="result" role="status"><time>${hour(v.t)}</time><span>${esc(v.log[0].text)}</span></div>
        <div class="contents">${panel()}</div>
      </section>
    </div>
    <footer><span>${slots.unsaved ? '저장 실패 · 처음으로 → 저장과 설정에서 내보내세요' : '자동 저장됨'} · 회차 ${v.start.seed}</span>${btn('do:abandon', '회차 포기', 'plain danger')}</footer>
  </div>`;
}

// Approved closing copy from 300 §29.2.1. Details below come from the run receipt.
const endings = {
  DEAD: ['사망', '문이 잠기지 않았다. 수도꼭지에서는 물이 나오지 않았다.\n식탁 위에는 나눠 먹다 남은 한 끼가 그대로 있었다.\n당신은 끝까지 버텼다. 버티는 것만으로는 부족한 날이 있었다.\n오늘 아침, 이 생활권에는 당신 자리가 하나 비었다.\n당신이 남긴 물건은 그대로 남았다. 당신의 선택은 기록에 남았다.'],
  ABANDONED: ['포기', '당신은 문을 나섰다. 짐은 챙기지 않았다.\n수도꼭지는 잠가 두었다. 식탁은 치우지 않았다.\n누군가 이 집에 다시 들어올 것이다. 그 사람이 당신이 아닐 수도 있다.\n포기는 패배가 아니다. 계속할 수 없음을 인정한 선택이다.\n그 선택의 대가는, 이 회차에 그대로 남는다.'],
  SURVIVED: ['생존', '마지막 날. 수도꼭지에서 물이 다시 나왔다.\n식탁에는 나눠 먹을 한 끼가 있었다. 충전 케이블은 콘센트에 꽂혀 있었다.\n당신은 살아남았다. 전쟁이 끝났다고, 일상이 돌아왔다고 말할 수는 없다.\n잃은 것은 돌아오지 않는다. 남은 것은, 아직 손에 있다.\n내일 아침, 당신은 다시 문을 열 것이다. 그 문이 어디로 이어질지는 모른다.'],
  SURVIVED_IN_TRANSIT: ['이동 중 생존', '마감 시각, 당신은 길 위에 있었다.\n배낭에 남은 것은 그 기록 그대로였다. 충전할 곳은 보이지 않았다.\n당신은 살아남았다. 도착했다는 말은 할 수 없다. 오늘 밤 잘 곳도 정해지지 않았다.\n길은 아직 이어져 있다. 내일도 걸을 수 있을지는, 아직 모른다.'],
};

function ending() {
  const r = v.receipt, [name, text] = endings[r.outcome], st = r.stats;
  const kept = '지킨 것 · 남은 생수 ' + r.inventory.water + '병, 건조식 ' + r.inventory.food + '팩' +
    (r.connections.length ? ' · 인연 ' + r.connections.join(', ') : '');
  const losses = [v.body.H < 6000 && '건강 ' + Math.ceil((6000 - v.body.H) / 60) + ' 감소',
    st.lost && '빼앗긴 식량 ' + st.lost + '팩'].filter(Boolean);
  const lost = losses.length ? '잃은 것 · ' + losses.join(' · ') : '';
  const lines = r.outcome.startsWith('SURVIVED') ? [kept, lost] : [lost, kept];
  return `<section class="sheet ending">
    <div class="endingScene">${illustration(endingArtwork[r.outcome])}
      <h1>${name} <small>${r.outcome}</small></h1></div>
    <p class="prose">${text}</p>
    ${lines.filter(Boolean).map(line => '<p>' + line + '</p>').join('')}
    ${r.causes.length ? hint('마지막 건강 손실 · ' + r.causes.join(', ')) : ''}
    <details><summary>회차 기록</summary>
      <p>${esc(v.start.name)} · ${seasons[v.start.season]} · 회차 ${v.start.seed} · ${r.turns}번의 선택</p>
      <p>${Math.floor(r.at / DAY)}일 ${duration(r.at % DAY)} 경과 · ${r.transit ? places[r.transit.from][0] + '에서 ' + places[r.transit.to][0] + ' 방향으로 이동 중' : places[r.location][0]} · 방문 ${r.visited}곳</p>
      <p>준비 ${r.spent}P · 휴대량 ${kg(r.grams)} · ${stockList(r.inventory)}</p>
      <p>배급 ${st.claimed}개 · 교환 ${st.traded}팩 · 나눈 물품 ${st.given}개 · 부상 ${st.injuries}회 · 사건 ${st.incidents}건</p>
    </details>
    <details><summary>선택 돌아보기</summary>
      <p>${r.causes.includes('부상') ? '다친 후, 처치를 받을 곳까지 얼마나 걸렸을까?' : '다음에 같은 날이 온다면, 무엇을 남겨 둘까?'}</p>
      ${entries(v.log)}
    </details>
    <div class="menu">${btn('prepare', '새 회차 준비' + icon('arrow'), 'primary')}${btn('home', '기록만 보고 닫기', 'plain')}${soundControl()}</div>
  </section>`;
}

function render(reset = false) {
  const focus = document.activeElement?.dataset.key;
  const scroll = document.querySelector('.contents')?.scrollTop;
  root.innerHTML = ({ home, guide, preparation, play, ending,settings:preferences,
    pause:()=>'<section class="sheet help"><h1>잠시 멈춤</h1><p>기록과 시간은 그대로입니다.</p><div class="menu">'+btn('continue','계속하기','primary')+btn('home','처음으로')+'</div></section>' })[page]();
  syncSound();
  if (page === 'preparation') updatePrep();
  const anchor=root.querySelector(v?.event && page==='play'?'.incident h2':'h1');
  if(anchor)anchor.tabIndex=-1;
  if (reset) {window.scrollTo(0,0);anchor?.focus({preventScroll:true});}
  else {
    if (scroll && document.querySelector('.contents')) document.querySelector('.contents').scrollTop = scroll;
    const previous = Array.from(root.querySelectorAll('button')).find(b => b.dataset.key === focus);
    if(previous&&!previous.disabled)previous.focus({preventScroll:true});
    else if(focus)(root.querySelector('.contents button')??anchor)?.focus();
  }
}

function playView(next, reset) {
  v = next;
  page = v.outcome ? 'ending' : 'play';
  render(reset || !!v.outcome);
  if (!v.outcome && (v.event || v.transit)) root.querySelector('.panel')?.scrollIntoView({ block: 'nearest' });
}

// HTML maxlength counts UTF-16 units. Campaign names are limited to 16 code points.
function limitName(field){
  if(field.name==='name' && [...field.value].length>16)field.value=[...field.value].slice(0,16).join('');
}
root.addEventListener('compositionstart',()=>{composing=true;});
root.addEventListener('compositionend',e=>{composing=false;limitName(e.target);});
root.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&(composing||e.isComposing||e.keyCode===229))e.preventDefault();
});
root.addEventListener('input',e=>{
  const field=e.target;
  if(!composing)limitName(field);
  if(!Object.hasOwn(settings,field.name))return;
  notice.textContent='';
  settings[field.name]=field.type==='range'?Number(field.value):field.checked;
  applySettings();
  document.querySelector('#volume').textContent=settings.volume+'%';
  try {localStorage.setItem('til:settings',JSON.stringify(settings));}catch{notify('설정을 저장하지 못했습니다.');}
});
async function exclusive(fn){
  if(busy)return;
  busy=true;root.setAttribute('aria-busy','true');
  try {await fn();}catch(error){cue('reject');notify(error.message);}finally{busy=false;root.removeAttribute('aria-busy');}
}
root.addEventListener('change',e=>{
  if(['profile','reserve'].includes(e.target.name))updatePrep();
  if(e.target.id!=='file')return;
  const file=e.target.files[0];
  e.target.value='';
  if(!file)return;
  exclusive(async()=>{
    if(file.size>4000000)throw Error('저장 파일이 너무 큽니다.');
    if(!confirm('선택한 칸의 기록을 가져온 회차로 바꿀까요?'))return;
    try{await run('import',{raw:await file.text()});}
    catch{throw Error('가져오지 못했습니다. 기존 기록은 그대로입니다.');}
    render();notify('기록을 가져왔습니다.');
  });
});
function show(result,reset,resuming=false){
  if(result.warning)notify(result.warning);
  if(result.paused){v=result.view;page='pause';render(true);return;}
  if(!resuming && page==='pause' && busy && result.view.t!==v.t){v=result.view;return;}
  playView(result.view,reset);
}
root.addEventListener('submit', e=>{
  e.preventDefault();
  if(composing)return;
  exclusive(async()=>{
    const data=Object.fromEntries(new FormData(e.target));
    if(e.target.matches('.ask')){
      const result=await ask(e.target.dataset.npc,data.question);
      e.target.querySelector('p').textContent=result.text+(result.fallback?' · 기본 대화':' · 로컬 분류');
      return;
    }
    if((slots.hasSave||slots.unsaved)&&!confirm('이전 회차와 그 기록을 새 회차로 교체할까요?'))return;
    const {cart,profile,...fields}=data;
    const start={...fields,seed:Number(data.seed),reserve:profile||Number(data.reserve),
      prep:profile?{full500:Number(cart[0]),empty750:Number(cart[1])}:prep};
    const result=await run('start',{start});
    tab='body';cue('accept');show(result,true);
  });
});

root.addEventListener('click',e=>{
  if(busy&&desktop&&e.target.closest('[data-key=pause]')){
    window.til.pause().then(pause,error=>notify(error.message));
    return;
  }
  if(!e.target.closest('[data-key]'))return;
  return exclusive(async()=>{
  const key=e.target.closest('button')?.dataset.key;
  if(!key)return;
  notice.textContent='';
  const [command,arg]=key.split(':');
  if(command==='slot'){
    if(slots.unsaved&&!confirm('저장하지 못한 진행이 사라집니다. 칸을 다시 열까요?'))return;
    await select(Number(arg));render();return;
  }
  if(key==='export')return exportSave();
  if(key==='import')return root.querySelector('#file').click();
  if(key==='health'){await health();render();notify(slots.available?'로컬 모델에 연결했습니다.':'기본 대화를 사용합니다.');return;}
  if(key==='backup'){await backup();render();notify('백업했습니다.');return;}
  if(key==='delete' && desktop){
    if(confirm('이 칸의 기록과 복구 사본을 삭제할까요? 전체 백업은 남은 칸의 현재 상태로 교체됩니다. 되돌릴 수 없습니다.')){
      await deleteProfile();render();notify('프로필을 삭제했습니다.');
    }
    return;
  }
  if(key==='recover'){
    if(confirm(desktop?'세 칸 모두 백업 시점으로 돌릴까요?':'이 칸을 백업 시점으로 돌릴까요?')){
      await recover();render();notify('복원했습니다. 이어하기로 확인하세요.');
    }
    return;
  }
  if(command==='more'||command==='less'){
    prep[arg]+=command==='more'?1:-1;
    updatePrep();cue('select');return;
  }
  if(command==='do'){
    const id=key.slice(3),action=v.actions.find(a=>a.id===id);
    if(action.confirm&&!confirm(id==='abandon'?'지금 회차를 포기할까요? 이 선택은 되돌릴 수 없습니다.':'관계를 잃거나 다칠 수 있습니다. 실행할까요?'))return;
    const result=await run('act',{id});
    const moved=!!action.to||!!v.transit;
    if(moved||id==='access_or_return')tab='body';
    if(id==='search')tab='stock';
    if(!result.paused)actionCue(action,result.view);
    show(result,moved||id==='search'||!!result.view.event||!!v.event);return;
  }
  if(key==='continue'){
    if(page!=='pause')tab='body';
    try{show(await run('load'),true,true);}
    catch{notify('저장 기록을 읽지 못했습니다. 원본은 그대로 남아 있습니다.');}
    return;
  }
  if(key==='pause')await window.til?.pause();
  if(key==='save'){await saveAgain();notify('이 기기에 저장했습니다.');}
  else if(key==='prepare'){prep={...defaultPrep};page='preparation';}
  else if(key==='sound'){
    toggleSound();syncSound();
    e.target.closest('button').outerHTML=soundControl();
    root.querySelector('[data-key=sound]').focus({preventScroll:true});cue('select');return;
  }
  else if(command==='tab')tab=arg;
  else page=key;
  cue(command==='tab'?'select':'review');
  render(!['tab','save'].includes(command));
  if(command==='tab')document.querySelector('.contents').scrollTop=0;
  });
});
function pause(){
  if(page==='play'){page='pause';render(true);}
}
window.til?.onPause(pause);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!busy&&!composing && page==='play'){window.til?.pause();pause();}});
window.addEventListener('error',()=>notify('오류가 발생했습니다. 새로고침 후 마지막 저장본을 확인하세요.'));
try {await select(1);render();}
catch {root.textContent='기록을 열 수 없습니다. 앱을 다시 실행하세요.';}
