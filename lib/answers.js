import { BRANDS } from './brands.js';

const normalize = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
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

// GenRank.com 답변들을 브랜드별 { name, slug, ais }로 묶는다. ais는 그 이름을 꺼낸 AI의 id.
export function groupByBrand(responses, entities = []) {
  const slugs = new Map(entities.map((e) => [e.id, e.slug]));
  const groups = new Map();
  for (const response of responses) {
    for (const entity of response.entities ?? []) {
      const name = brandName(entity.name);
      if (name.length > 20) continue; // 20자가 넘으면 이름이 아니라 쇼핑몰 상품 제목이다.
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
  return [...groups].map(([name, { slug, ais }]) => ({ name, slug, ais: [...ais] })).sort((a, b) => b.ais.length - a.ais.length);
}

const NEGATIVE = /(포함되지|나오지|추천하지|권하지|보이지) ?않|찾지 못|피하는 (게|것이)|없었습니다|아닙니다/;

// 답변 원문을 서식 없는 문장으로 나눈다.
export const sentencesOf = (text) =>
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

const ENDED = /[다요][.!]?\)?$/;
const cut = (line) => (line.length > 110 ? `${line.slice(0, 110)}…` : line);

const BUT = /^(다만|단,|단 |하지만|그러나|참고로)/;
const EMPTY = /https?:|페이지로 이동|…|언급|순위|상위권|인기|꼽|스테디|(자주|많이) (언급|거론|올라|오르|나오|찾|선택|추천|쓰입)|거론|정답|무난|추천해요|추천합니다|추천됩니다|추천드립니다|비교해 보세요|소개(됩니다|되어)|가성비|세트(가|도) 있습니다|검색|찾습니다|답례품|\d원(에|부터|입니다)|\d만 ?원|원대|구매할 수|판매 ?중|할인|페이지에서|라는 구성|반면/;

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
    if (!ENDED.test(why) || why.length < 18 || others.some((k) => mentions(why, k)) || EMPTY.test(why) || /맞지 않/.test(why) || why.startsWith(`${name}의 `)) continue;
    const after = lines[next ? i + 2 : i + 1] ?? '';
    found.push({ text: cut(why), but: BUT.test(after) ? after : null, plain: why.length < 25 || why.length > 110 });
  }
  return found.find((f) => !f.plain) ?? found[0] ?? null;
}

