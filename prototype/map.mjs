import { places, routes } from '../src/simulation/district.mjs';
import { facility, markerArtwork } from './artwork.mjs';

const layout = { HP: [38, 100], G: [153, 100], C: [276, 100], W: [390, 100],
  H1: [105, 30], Z1: [30, 30], H2: [308, 30], Z2: [390, 30],
  H3: [308, 171], Z3: [390, 171], H4: [105, 171], Z4: [30, 171], R: [208, 171] };
const points=Object.fromEntries(Object.entries(layout).map(([id,[x,y]])=>[id,[x+3,Math.round(y*1.4)+13]]));
// actor.P.known.edgeRefs in local-population finalAuthoringBindings.
export const familiar = ['HP-G', 'G-C', 'G-R'];
const knowledge = { observed: '직접 방문', known: '기억·이정표', hearsay: '전언', undiscovered: '미발견' };
const paths = { near: '이동 가능', known: '알고 있는 길', walked: '다녀온 길', hearsay: '전해 들은 길',
  blocked: '진입 차단', retreat: '회항 필요', detour: '우회 지연', hazard: '위험 증가' };

export function mapState(v) {
  const nodes = Object.fromEntries(Object.keys(places).map(id => [id, 'undiscovered']));
  const edges = {};
  for (const { id, a, b } of routes) {
    const visited = [a, b].filter(k => v.visited.includes(k));
    const tip = id === 'C-W' && v.warehouseTip;
    if (!visited.length && !familiar.includes(id) && !tip) continue;
    const heard = !visited.length && tip;
    for (const k of [a, b]) {
      if (v.visited.includes(k)) nodes[k] = 'observed';
      else if (nodes[k] !== 'known') nodes[k] = heard ? 'hearsay' : 'known';
    }
    const to = a === v.location ? b : b === v.location ? a : null;
    const active = key => v.notices.some(e => e.key === key && (!e.target || e.target === to));
    if (v.transit && to === v.transit.to) edges[id] = 'retreat';
    else if (to && active('block')) edges[id] = 'blocked';
    else if (to && !v.transit) edges[id] = active('hazard') ? 'hazard' : active('detour') ? 'detour' : 'near';
    else edges[id] = visited.length === 2 ? 'walked' : heard ? 'hearsay' : 'known';
  }
  return { nodes, edges };
}

export function diagram(v) {
  const { nodes, edges } = mapState(v);
  const lines = routes.filter(e => edges[e.id]).map(({ id, a, b }) => {
    const label = places[a][0] + ' ↔ ' + places[b][0] + ' · ' + paths[edges[id]];
    return `<line x1="${points[a][0]}" y1="${points[a][1]}" x2="${points[b][0]}" y2="${points[b][1]}" class="${edges[id]}"><title>${label}</title></line>`;
  });
  const markers = Object.entries(points).map(([id, [x, y]]) => {
    const state = nodes[id], here = v.location === id && !v.transit;
    const title = state === 'undiscovered' ? knowledge[state] : places[id][0] + ' · ' + knowledge[state];
    const name = places[id][0].replace(' 주택', '').replace(' 가구', '').replace('임시 ', '');
    const content = state === 'undiscovered' ? '<text y="3">?</text>' :
      `<circle r="4"/><image href="${markerArtwork[facility[id]].src}" x="-32" y="-52" width="64" height="64"/>
      <text y="17">${name}</text><text class="evidence" y="30">${here ? '현재 위치' : knowledge[state]}</text>`;
    return `<g transform="translate(${x} ${y})" class="${state}${here ? ' here' : ''}"><title>${title}</title>${content}</g>`;
  });
  const location = v.transit ? places[v.transit.to][0] + ' 방향 이동 중단' : '현재 위치 ' + places[v.location][0];
  const names = Object.entries(nodes).filter(([, state]) => state !== 'undiscovered')
    .map(([id, state]) => places[id][0] + ' ' + knowledge[state]);
  return `<div class="mapWindow" tabindex="0" role="region" aria-label="가로로 살펴보는 연결도"><svg class="map" viewBox="0 0 432 300" role="img" aria-label="생활권 연결도. ${location}. ${names.join(', ')}">
    ${lines.join('')}${markers.join('')}</svg></div>`;
}

export const sourceFiles = [
  '/docs/research-data/selected-region-osm-source-evidence-2026-12-08.json',
  '/docs/research-data/selected-region-source-and-fictional-bindings-2026-12-08.json',
];

export function mapKey(v) {
  const { nodes, edges } = mapState(v);
  const statuses = [...new Set(Object.values(edges))];
  const groups = Object.entries(knowledge).map(([state, label]) => {
    const ids = Object.keys(nodes).filter(k => nodes[k] === state);
    if (!ids.length) return '';
    const value = state === 'undiscovered' ? ids.length + '곳' : ids.map(k => places[k][0]).join(', ');
    return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  });
  const legend = statuses.map(s => `<span><i class="${s}"></i>${paths[s]}</span>`).join('');
  const blocked = routes.filter(r => edges[r.id] === 'blocked')
    .map(r => places[r.a === v.location ? r.b : r.a][0] + ' 방향 진입 차단');
  return `<div class="mapKey"><div class="lines">${legend}</div>
    <dl>${groups.join('')}</dl>
    ${blocked.length ? '<p class="warning">' + blocked.join(' · ') + '</p>' : ''}
    <p>가상 연결도입니다. 실제 거리나 방향, 통행 안전을 나타내지 않습니다.</p>
    <details class="geography"><summary>알고 있는 길의 원자료 보기</summary>
      <div class="geometry" role="status">지도를 불러오는 중입니다.</div>
      <p>선정한 도로 선형과 건물 윤곽입니다. 게임 속 출입구와 같은 건물 안의 연결은 생략했습니다. 장소의 용도와 인물은 허구입니다.</p>
      <a href="/licenses/osm-objects.json" download>선정 지리 데이터</a> · <a href="/licenses/osm-paths.json" download>도로 노드열</a>
    </details>
    <p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> ·
    <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a></p></div>`;
}

export function geography(v, source, bindings) {
  const { nodes, edges } = mapState(v);
  const objects = new Map(source.objects.map(o => [o.sourceRef, o]));
  const [west, south, , north] = bindings.bboxWgs84;
  const scale = 400 / (north - south);
  const xScale = scale * Math.cos((south + north) * Math.PI / 360);
  const xs = [], ys = [];
  const project = refs => refs.map(ref => {
    const [lon, lat] = objects.get(ref).coordinatesWgs84;
    const x = (lon - west) * xScale, y = (north - lat) * scale;
    xs.push(x);
    ys.push(y);
    return x.toFixed(2) + ',' + y.toFixed(2);
  }).join(' ');
  const roads = bindings.routes.filter(r => edges[r.id.slice(5)]);
  const footprints = new Set(bindings.places.filter(p => nodes[p.alias] !== 'undiscovered')
    .map(p => p.sourceGeometryRef));
  const lines = roads.map(r => `<polyline points="${project(r.sourcePathNodeRefs)}"><title>${places[r.from.slice(6)][0]} ↔ ${places[r.to.slice(6)][0]}</title></polyline>`);
  const buildings = [...footprints].map(ref => `<polygon points="${project(objects.get(ref).nodeRefs)}"/>`);
  const left = Math.min(...xs) - 10, top = Math.min(...ys) - 10;
  const bounds = [left, top, Math.max(...xs) + 10 - left, Math.max(...ys) + 10 - top];
  return `<svg viewBox="${bounds.join(' ')}" role="img" aria-label="선정 도로 ${roads.length}개 경로와 건물 윤곽 ${footprints.size}개">
    ${lines.join('')}${buildings.join('')}</svg>`;
}
