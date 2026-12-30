import { BRANDS } from './brands.js';

export const normalize = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const wordsOf = (text) => text.normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(normalize);

const PARTICLES = /^(은|는|이|가|을|를|의|와|과|도|만|나|이나|랑|이랑|로|으로|에|에서|에게|부터|까지|보다|처럼|같은|등|라면|이라면)$/;

// "홍삼정", "한우세트"처럼 품목 뒤에 붙어 같은 품목을 가리키는 말.
const FORMS = /^(정|톤|액|즙|환|진액|농축액|스틱|세트|선물세트)/;
const isForm = (rest) => FORMS.test(rest) && (rest.replace(FORMS, '') === '' || PARTICLES.test(rest.replace(FORMS, '')));

// 단어의 첫 글자부터 맞아야 같은 말로 본다. "인삼 성분"을 "삼성"으로, "프린트"를 "린트"로 세지 않는다.
// 로마자나 두 글자 이하의 말은 뒤에 조사만 올 수 있다. "가나슈"를 "가나"로, "Oasis"를 "Oa"로 세지 않는다.
function hasWord(words, key) {
  return words.some((_, start) => {
    let joined = '';
    for (const word of words.slice(start)) {
      joined += word;
      if (joined === key) return true;
      if (joined.length <= key.length) continue;
      if (!joined.startsWith(key)) return false;
      const rest = joined.slice(key.length);
      if (key.length === 1) return /^[은을]$/.test(rest);
      return PARTICLES.test(rest) || (/[가-힣]$/.test(key) && isForm(rest)) || (key.length > 2 && !/[a-z]$/.test(key));
    }
    return false;
  });
}

const BRAND_KEYS = BRANDS.map((names) => ({ name: names[0], keys: names.map(normalize) }));
const keysOf = (name) => BRAND_KEYS.find((b) => b.name === name)?.keys ?? [normalize(name)];

export function brandName(name) {
  const words = wordsOf(name);
  return BRAND_KEYS.find(({ keys }) => keys.some((key) => hasWord(words, key)))?.name ?? name;
}

// 질문 하나의 답변들을 브랜드별 { name, slug, ais, weeks, recent, only }로 묶는다. ais는 그 이름을 꺼낸 AI의 id.
export function groupByBrand(responses, { history = { entities: [], points: [] }, entities = [], cells = [] } = {}) {
  const slugs = new Map(entities.map((e) => [e.id, e.slug]));
  const groups = new Map();
  for (const response of responses) {
    for (const entity of response.entities ?? []) {
      const name = brandName(entity.name);
      if (VAGUE.has(normalize(name))) continue; // "식물"처럼 넓은 말을 이름으로 뽑은 주가 있다.
      if (!groups.has(name)) groups.set(name, { slug: null, ais: new Set() });
      const group = groups.get(name);
      group.ais.add(response.model_id);
      group.slug ??= slugs.get(entity.id) ?? null;
    }
  }
  // GenRank가 이름으로 뽑지 않았어도 답변 문장에 그 이름이 있으면 꺼낸 것으로 센다.
  for (const { model_id, response_text } of responses) {
    const lines = sentencesOf(response_text ?? '').filter((line) => !NEGATIVE.test(line)).map(wordsOf);
    for (const [name, { ais }] of groups) {
      if (!ais.has(model_id) && lines.some((words) => keysOf(name).some((key) => hasWord(words, key)))) ais.add(model_id);
    }
  }
  const weeks = weeksByBrand(history);
  const lone = loneByBrand(cells, entities);
  const recent = recentByBrand(cells, entities, new Set(responses.map((r) => r.model_id)));
  // 문장에서 찾아 이번 주에 센 AI는 4주 기록이 0번이어도 1번으로 맞춘다.
  const recentOf = (name, ais) => {
    const found = recent.get(name);
    if (!found) return null;
    const byAi = Object.fromEntries(Object.entries(found.byAi).map(([id, n]) => [id, { ...n, count: Math.max(n.count, ais.has(id) ? 1 : 0) }]));
    const sum = (key) => Object.values(byAi).reduce((total, n) => total + n[key], 0);
    return { count: sum('count'), total: sum('total'), atLeast: found.atLeast && sum('count') < sum('total'), byAi };
  };
  return [...groups]
    .map(([name, { slug, ais }]) => {
      const only = lone.get(name);
      // 이번 주 답변 문장에서 다른 AI도 꺼냈으면 한 곳만 권한 이름이 아니다.
      const alone = only && [...ais].every((id) => id === only.by);
      return { name, slug, ais: [...ais], weeks: weeks.get(name) ?? null, recent: recentOf(name, ais), only: alone ? only : null };
    })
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

// 최근 4주 동안 AI 한 곳만 거듭 꺼낸 이름 { by, count, total }. 나머지 AI는 모두 0번이어야 한다.
function loneByBrand(cells, entities) {
  const nameOf = new Map(entities.map((e) => [e.id, brandName(e.name)]));
  const brands = new Map();
  for (const { entity_id, model_id, mentions, trials } of cells) {
    if (!mentions || !nameOf.has(entity_id)) continue;
    const name = nameOf.get(entity_id);
    if (!brands.has(name)) brands.set(name, new Map());
    const byModel = brands.get(name);
    byModel.set(model_id, { by: model_id, count: Math.max(mentions, byModel.get(model_id)?.count ?? 0), total: trials });
  }
  return new Map([...brands].flatMap(([name, byModel]) => {
    const [first] = byModel.values();
    return byModel.size === 1 && first.count >= 3 ? [[name, first]] : [];
  }));
}

// 20자가 넘으면 이름이 아니라 쇼핑몰 상품 제목이다.
const isTitle = (name) => name.length > 20;

export const loneNames = (groups) => groups.filter((g) => g.only && !isTitle(g.name)).sort((a, b) => b.only.count / b.only.total - a.only.count / a.only.total);

// 최근 4주 답변 가운데 그 이름이 나온 수를 AI마다 { count, total }로 센다.
// 한 브랜드가 여러 이름으로 나뉘어 있으면 어느 답변이 겹치는지 알 수 없어 AI마다 가장 큰 수만 센다. 그래서 "이상"이다.
function recentByBrand(cells, entities, models) {
  const nameOf = new Map(entities.map((e) => [e.id, brandName(e.name)]));
  const brands = new Map();
  for (const { entity_id, model_id, mentions, trials } of cells) {
    if (!models.has(model_id) || !nameOf.has(entity_id)) continue;
    const name = nameOf.get(entity_id);
    if (!brands.has(name)) brands.set(name, { ids: new Set(), byModel: new Map() });
    const { ids, byModel } = brands.get(name);
    ids.add(entity_id);
    byModel.set(model_id, { count: Math.max(mentions, byModel.get(model_id)?.count ?? 0), total: trials });
  }
  return new Map([...brands].map(([name, { ids, byModel }]) => [name, { atLeast: ids.size > 1, byAi: Object.fromEntries(byModel) }]));
}

// AI 6곳이 답했을 때 5곳부터 경보, 3곳부터 주의보다. 일부만 답한 주에는 비율로 맞춘다.
export function level(count, total) {
  if (count === 0) return 'none';
  if (count / total >= 0.8) return 'warning';
  return count / total >= 0.5 ? 'advisory' : 'low';
}

// 상황마다 이미 많이 나온 이름. 후보에서 빼고 "빼고 골랐어요"에 보여 준다.
export const commonNames = ({ groups, answers }) =>
  groups.filter((g) => ['warning', 'advisory'].includes(level(g.ais.length, answers.length)));

const NEGATIVE = /(포함되지|나오지|추천하지|권하지|보이지) ?않|찾지 못|피하는 (게|것이)|없었습니다|아닙니다/;

// 답변 원문을 서식 없는 문장으로 나눈다.
const sentencesOf = (text) =>
  text
    .split(/\n|(?<=[.!?])\s/)
    .map((s) =>
      s
        .replace(/\[(\d+|강조 표시 (시작|끝))\]/g, '')
        .replace(/\[+([^[\]]*)\]?([^[\]]*)\]\([^)]*\)/g, '$1$2')
        .replace(/\s?_[\w-]{16,}/g, '')
        .replace(/[*`]/g, '')
        .replace(/^[\s|]+|[\s|]+$/g, '')
        .replace(/\s*\|\s*/g, ' · ')
        .replace(/[#>]/g, ' ')
        .replace(/^([\s\-:•·]|\d+[.)]\s)+/, '')
        .replace(/\s+/g, ' ')
        .replace(/[\s:]+$/, '')
        .trim(),
    )
    .filter(Boolean);

const mentions = (sentence, keys) => {
  const words = wordsOf(sentence);
  return keys.some((key) => hasWord(words, key));
};

// 선물 이름 뒤에 붙는 말은 떼고 찾는다. "홍삼 세트"는 "홍삼"이다.
const TAIL = new Set(['세트', '선물', '선물세트', '선물용', '추천', '브랜드', '제품', '상품', '기프트']);
// 그 자체로는 선물이 아니어서 어느 답변에나 나오는 말.
const VAGUE = new Set(['술', '양주', '주류', '음식', '간식', '건강', '좋은', '인기', '고급', '실용', '가격', '예산', '식물', '화분', '나무', '화장품', '가전', '명품', '패션', '뷰티', '장난감', '아기', '부모님', '어머니', '아버지']);

// 브랜드면 GenRank가 찾은 이름으로, 아니면 답변 문장에 그 말이 나온 AI로 센다.
// 판정할 수 없는 말이면 null을 돌려준다.
export function findGift(query, { groups, answers, question = '' }) {
  const words = wordsOf(query).filter((word) => !TAIL.has(word));
  const key = words.join('');
  if (!key || (key.length === 1 && !/[가-힣]/.test(key))) return null;
  const known = brandName(query);
  const group = groups.find((g) => g.name === known || normalize(g.name) === key);
  if (group) return { ...group, kind: 'brand' };
  if (VAGUE.has(key) || mentions(question, [key])) return null;
  const name = query.trim();
  const said = (keys) => answers.filter((a) => sentencesOf(a.text).some((s) => !NEGATIVE.test(s) && keys.every((k) => mentions(s, [k])))).map((a) => a.id);
  const joined = said([key]);
  const ais = joined.length ? joined : said(words);
  return { name, kind: 'word', ais, weeks: null, similar: ais.length ? [] : similarNames(key, groups, answers) };
}

// 못 찾았을 때 앞 두 글자가 같은 말을 권한다. "안마의자"를 찾으면 "안마기"를 알려 준다.
function similarNames(key, groups, answers) {
  if (key.length < 2) return [];
  const head = key.slice(0, 2);
  const names = groups.map((g) => g.name).filter((name) => normalize(name).startsWith(head));
  const words = answers.flatMap((a) => wordsOf(a.text)).filter((w) => w.startsWith(head) && w.length <= 5 && !/^(없|있|좋|많|같)/.test(w)).map((w) => w.replace(/(?<=..)(은|는|이|가|을|를|와|과|나|도|의)$/, ''));
  return [...new Set([...names, ...words])].filter((name) => normalize(name) !== key).slice(0, 3);
}

const ENDED = /[다요][.!]?\)?$/;
const cut = (line) => (line.length > 110 ? `${line.slice(0, 110)}…` : line);

export function quote(text, name) {
  const words = wordsOf(name).filter((word) => !TAIL.has(word));
  const keys = [...new Set([...keysOf(name), words.join('')])];
  const lines = sentencesOf(text).filter((s) => !NEGATIVE.test(s));
  const named = lines.filter((s) => mentions(s, keys));
  // 링크 앞에서 끊긴 조각보다 끝까지 적힌 문장을 먼저 고른다.
  const line = named.find((s) => ENDED.test(s)) ?? named[0] ?? lines.find((s) => words.every((w) => mentions(s, [w])));
  return line ? cut(line) : null;
}

const BUT = /^(다만|단,|단 |하지만|그러나|참고로)/;
const EMPTY = /https?:|페이지로 이동|…|언급|순위|상위권|인기|꼽|스테디|(자주|많이) (언급|거론|올라|오르|나오|찾|선택|추천|쓰입)|거론|정답|무난|추천해요|추천합니다|추천됩니다|추천드립니다|비교해 보세요|소개(됩니다|되어)|가성비|세트(가|도) 있습니다|검색|찾습니다|답례품|\d원(에|부터|입니다)|구매할 수|판매 ?중|할인|페이지에서|라는 구성|반면/;

// 답변이 그 이름을 권한 까닭 { text, but, plain }. 이름만 늘어놓은 줄, 다른 이름이 섞인 줄,
// "인기가 많다"처럼 겹친다는 뜻인 줄은 까닭이 아니다. but은 바로 뒤에 붙은 단서, plain은 너무 짧거나 길다는 뜻이다.
export function reason(text, name, names) {
  const lines = sentencesOf(text);
  const keys = keysOf(name);
  const others = names.filter((n) => n !== name).map(keysOf);
  const found = [];
  for (const [i, line] of lines.entries()) {
    if (!mentions(line, keys) || NEGATIVE.test(line) || BUT.test(line)) continue;
    // "K2 / 노스페이스: …"처럼 제목을 함께 쓰면 맨 앞에 적힌 이름의 설명으로 본다. 설명에 다른 이름이 나오면 아래에서 뺀다.
    const shared = others.filter((k) => mentions(line, k)).length;
    if (shared > 2 || (shared && !mentions(line.split(/[/,]/)[0], keys))) continue;
    // "이름" 한 줄 다음에 "특징: …"이 오는 답변이 있다.
    // "이름 — 한마디" 제목 다음 줄에 바로 설명이 오는 답변도 있다.
    const below = lines[i + 1] ?? '';
    const next = /^(특징|추천 이유|장점|이유)\s*:/.test(below) ? below.replace(/^[^:]*:\s*/, '') : !ENDED.test(line) && / — /.test(line) && ENDED.test(below) ? below : null;
    // 카드에 이름이 따로 있으니 앞에 붙은 "이름:"은 뗀다.
    const lead = line.match(/^(.{1,40}?)( · |: | — )(.+)$/);
    // "합리적인 가격: 밀크마일. 가격이 …"은 이름 뒤의 설명만 남긴다.
    const titled = line.match(/^[^:.]{1,30}: ([^:.]{1,30})\. (.+)$/);
    // "차·먹거리: 오설록 — 차를 …"도 이름 뒤의 설명만 남긴다.
    const grouped = line.match(/^[^:]{1,20}: (.{1,40}?)( · |: | — )(.+)$/);
    const why = next ?? (lead && mentions(lead[1], keys) ? lead[3] : grouped && mentions(grouped[1], keys) ? grouped[3] : titled && mentions(titled[1], keys) ? titled[2] : line);
    if (!ENDED.test(why) || why.length < 18 || others.some((k) => mentions(why, k)) || EMPTY.test(why)) continue;
    const after = lines[next ? i + 2 : i + 1] ?? '';
    found.push({ text: cut(why), but: BUT.test(after) ? after : null, plain: why.length < 25 || why.length > 110 });
  }
  return found.find((f) => !f.plain) ?? found[0] ?? null;
}

// 뻔한 이름을 빼고 남은 후보. 까닭이 분명하고 적게 나온 순서로, 같은 AI가 이어지지 않게 섞는다.
// items는 상황마다 정해 둔 품목이다. 그 품목이 뻔해진 주에는 다른 브랜드의 같은 품목과 also에 적은 비슷한 품목도 뺀다.
export const commonItems = ({ answers }, items = []) =>
  items
    .map(({ name, also }) => ({ name, also, ais: answers.filter((a) => sentencesOf(a.text).some((s) => !NEGATIVE.test(s) && mentions(s, [normalize(name)]))).map((a) => a.id) }))
    .filter((item) => ['warning', 'advisory'].includes(level(item.ais.length, answers.length)));

// 같은 물건을 달리 부르는 말. 하나를 드렸다고 하면 함께 뺀다.
// ponytail: 자주 드리는 품목만 적었다. 빠진 말이 보이면 여기에 더한다.
const SAME = [['안마기', '마사지기'], ['신발', '운동화', '워킹화']];

// avoid는 이용자가 넣어 봤거나 이미 드렸다고 한 이름들이다.
export function candidates({ groups, answers }, { skip, items, avoid = [] } = {}) {
  const names = groups.map((g) => g.name);
  const total = answers.length;
  // "금전수"를 뺐으면 "보석금전수"도, "뱅갈고무나무"를 뺐으면 "고무나무"도 같은 선물로 본다.
  const common = commonNames({ groups, answers }).map((g) => normalize(g.name)).filter((key) => key.length > 2);
  const isKin = (name) => common.some((key) => name.includes(key) || (name.length > 2 && key.endsWith(name)));
  const banned = commonItems({ answers }, items).flatMap((item) => [item.name, ...item.also]);
  const avoided = avoid.map((name) => wordsOf(name).filter((word) => !TAIL.has(word)).join('')).filter(Boolean);
  banned.push(...avoided, ...SAME.filter((words) => words.some((word) => avoided.includes(word))).flat());
  // "스케쳐스 고워크"처럼 더 자세히 적어도 스케쳐스를 뺀다.
  const isAvoided = (name) => avoid.includes(name) || (normalize(name).length > 1 && avoided.some((key) => key.includes(normalize(name))));
  // "고려홍삼정"처럼 단어 중간에 있어도 같은 품목이다. 한 글자는 다른 말에 걸리므로 단어로만 본다.
  const isBanned = (text) => banned.some((key) => (key.length > 1 ? normalize(text).includes(key) : mentions(text, [key])));
  const found = groups.flatMap((g) => {
    if (level(g.ais.length, total) !== 'low' || isTitle(g.name) || skip?.test(g.name) || isAvoided(g.name) || isKin(normalize(g.name))) return [];
    // 이번 주에만 적게 나왔고 최근 4주 답변의 3분의 1을 넘게 차지한 이름은 뺀다.
    if (g.recent && g.recent.count / g.recent.total > 1 / 3) return [];
    const whys = answers.filter((a) => g.ais.includes(a.id)).flatMap((a) => {
      const why = reason(a.text, g.name, names);
      return why && !isBanned(`${g.name} ${why.text}`) ? [{ ...why, by: a.id }] : [];
    });
    const why = whys.find((w) => !w.plain) ?? whys[0];
    return why ? [{ ...g, why }] : [];
  });
  const turn = new Map();
  const used = new Set();
  return found
    .sort((a, b) => a.why.plain - b.why.plain)
    // 두 이름에 같은 문장이 붙으면 어느 쪽의 까닭인지 알 수 없으므로 하나만 남긴다.
    .filter((g) => !used.has(g.why.text) && used.add(g.why.text))
    .map((g) => {
      const n = turn.get(g.why.by) ?? 0;
      turn.set(g.why.by, n + 1);
      return { g, order: (g.why.plain ? 150 : 0) + n * 100 + g.ais.length * 5 + (g.recent?.count ?? 0) };
    })
    .sort((a, b) => a.order - b.order)
    .map(({ g }) => g);
}
