import { BRANDS } from './brands.js';

export const normalize = (text) => text.toLowerCase().replace(/[\s·'"’‘]/g, '');

const aliasesOf = (brand) => brand.map(normalize);

export function brandName(name) {
  const key = normalize(name);
  const brand = BRANDS.find((b) => aliasesOf(b).some((alias) => key.includes(alias)));
  return brand ? brand[0] : name;
}

// 질문 하나의 답변들을 브랜드별 { name, ais, weeks }로 묶는다. ais는 그 이름을 꺼낸 AI의 id.
export function groupByBrand(responses, history = { entities: [], points: [] }) {
  const groups = new Map();
  for (const response of responses) {
    for (const entity of response.entities) {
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

export function level(count) {
  if (count >= 5) return 'warning';
  if (count >= 3) return 'advisory';
  return count >= 1 ? 'low' : 'none';
}

// 브랜드면 GenRank가 찾은 이름으로, 아니면 답변 원문에 그 말이 나온 횟수로 센다.
export function findGift(query, { groups, answers }) {
  const key = normalize(query);
  if (key.length < 2) return null;
  const known = brandName(query);
  const group = groups.find((g) => g.name === known || normalize(g.name) === key);
  const ais = group ? group.ais : answers.filter((a) => normalize(a.text).includes(key)).map((a) => a.id);
  return { name: group?.name ?? query.trim(), kind: group ? 'brand' : 'word', ais, weeks: group?.weeks ?? null };
}

export function quote(text, name) {
  const words = BRANDS.find((b) => b[0] === name) ?? [name];
  const line = text
    .split(/\n|(?<=[.!?])\s/)
    .map((s) => s.replace(/\[(\d+|강조 표시 (시작|끝))\]/g, '').replace(/[*#>|`]/g, ' ').replace(/^[\s\-\d.]+/, '').replace(/\s+/g, ' ').trim())
    .find((s) => words.some((w) => normalize(s).includes(normalize(w))));
  if (!line) return null;
  return line.length > 90 ? `${line.slice(0, 90)}…` : line;
}

// 한 AI만 꺼냈고, 다른 AI의 답변 원문에도 안 나오는 이름만 고른다.
export function rareNames({ groups, answers }) {
  return groups.filter((g) => {
    if (g.ais.length !== 1) return false;
    return answers.every((a) => a.id === g.ais[0] || !normalize(a.text).includes(normalize(g.name)));
  });
}
