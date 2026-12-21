import { BRANDS } from './brands.js';

export const normalize = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const BRAND_KEYS = BRANDS.map((names) => ({ name: names[0], keys: names.map(normalize) }));

// 단어의 첫 글자부터 맞아야 같은 브랜드로 본다. "프린트"가 "린트"로 묶이지 않게 한다.
// 로마자로 된 말은 단어 끝까지 맞아야 한다. "Oasis"가 "Oa"로 묶이지 않게 한다.
export function brandName(name) {
  const words = name.normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(normalize);
  const matches = (key) => words.some((_, start) => {
    let joined = '';
    for (const word of words.slice(start)) {
      joined += word;
      if (joined === key) return true;
      if (joined.length > key.length) return joined.startsWith(key) && !/[a-z]$/.test(key);
    }
    return false;
  });
  return BRAND_KEYS.find(({ keys }) => keys.some(matches))?.name ?? name;
}

const keysOf = (name) => BRAND_KEYS.find((b) => b.name === name)?.keys ?? [normalize(name)];

// 질문 하나의 답변들을 브랜드별 { name, ais, weeks }로 묶는다. ais는 그 이름을 꺼낸 AI의 id.
export function groupByBrand(responses, history = { entities: [], points: [] }) {
  const groups = new Map();
  for (const response of responses) {
    for (const entity of response.entities ?? []) {
      const name = brandName(entity.name);
      if (!groups.has(name)) groups.set(name, new Set());
      groups.get(name).add(response.model_id);
    }
  }
  const weeks = weeksByBrand(history);
  return [...groups]
    .map(([name, ais]) => ({ name, ais: [...ais], weeks: weeks.get(name) ?? null }))
    .sort((a, b) => b.ais.length - a.ais.length);
}

function weeksByBrand({ entities, points }) {
  const nameOf = new Map(entities.map((e) => [e.id, brandName(e.name)]));
  const weeks = new Map([...nameOf.values()].map((name) => [name, new Set()]));
  for (const point of points) {
    if (point.mentioned && nameOf.has(point.entity_id)) weeks.get(nameOf.get(point.entity_id)).add(point.week_start);
  }
  return new Map([...weeks].map(([name, set]) => [name, set.size]));
}

// AI 6곳이 답했을 때 5곳부터 경보, 3곳부터 주의보다. 일부만 답한 주에는 비율로 맞춘다.
export function level(count, total) {
  if (count === 0) return 'none';
  if (count / total >= 0.8) return 'warning';
  return count / total >= 0.5 ? 'advisory' : 'low';
}

// 브랜드면 GenRank가 찾은 이름으로, 아니면 답변 원문에 그 말이 나온 횟수로 센다.
// 질문에 이미 들어 있는 말(선물, 추천 등)은 모든 답변에 나오므로 판정하지 않고 null을 돌려준다.
export function findGift(query, { groups, answers, question = '' }) {
  const key = normalize(query);
  if (key.length < 2) return null;
  const known = brandName(query);
  const group = groups.find((g) => g.name === known || normalize(g.name) === key);
  if (!group && normalize(question).includes(key)) return null;
  const ais = group ? group.ais : answers.filter((a) => normalize(a.text).includes(key)).map((a) => a.id);
  return { name: group?.name ?? query.trim(), kind: group ? 'brand' : 'word', ais, weeks: group?.weeks ?? null };
}

export function quote(text, name) {
  const keys = keysOf(name);
  const line = text
    .split(/\n|(?<=[.!?])\s/)
    .map((s) => s.replace(/\[(\d+|강조 표시 (시작|끝))\]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/[#>|]/g, ' ').replace(/^[\s\-\d.]+/, '').replace(/\s+/g, ' ').replace(/[\s:]+$/, '').trim())
    .find((s) => keys.some((key) => normalize(s).includes(key)));
  if (!line) return null;
  return line.length > 90 ? `${line.slice(0, 90)}…` : line;
}

// 한 AI만 꺼냈고, 다른 AI의 답변 원문에도 안 나오는 이름만 고른다.
export function rareNames({ groups, answers }) {
  return groups.filter((g) => {
    // 20자가 넘으면 이름이 아니라 쇼핑몰 상품 제목이라 후보로 보여 주지 않는다.
    if (g.ais.length !== 1 || g.name.length > 20) return false;
    return answers.every((a) => a.id === g.ais[0] || !keysOf(g.name).some((key) => normalize(a.text).includes(key)));
  });
}
