import { sentencesOf } from './answers.js';

const ADVISE = /좋|추천|편(이|을|해|하)|실용|안전|활용|오래|센스|유용|무난|고르|선물하/;
const RANGE = String.raw`\s*[~∼～\-–]\s*`;
const SIZE = String.raw`(?<a>\d{2,3})(?:${RANGE}(?<b>\d{2,3}))?\s*(?:호|사이즈)`;
const MONTHS = String.raw`(?<c>\d{1,2})(?:개월)?${RANGE}(?<d>\d{1,2})\s*개월`;
const NUMBER = new RegExp(`${SIZE}|${MONTHS}`, 'g');
// 뒤에 이런 말이 붙은 크기는 권하는 것이 아니라 말리는 것이다. "50~60호는 금방 작아져요", "0~3개월용보다"
const WARNED = /^[^,.]{0,14}(금방|딱 맞는|작아)|^[^가-힣]{0,6}(용|호|사이즈)?\)?(용)?보다/;
const BIGGER = /(한|한두|두) ?(단계|치수|사이즈) ?(정도 ?)?(더 ?)?(큰|크게|넉넉|여유)|(큰|넉넉한|여유 ?있는) ?(사이즈|치수)|(사이즈|치수)[^.]{0,8}(넉넉|크게|여유)/;

function read(line) {
  if (!ADVISE.test(line) || /처럼|표기/.test(line)) return null;
  for (const m of line.matchAll(NUMBER)) {
    if (WARNED.test(line.slice(m.index + m[0].length))) continue;
    const { a, b, c, d } = m.groups;
    if (a && Number(b ?? a) >= 60 && Number(b ?? a) <= 110) return { type: 'size', from: Number(a), to: Number(b ?? a), said: m[0] };
    if (c && Number(c) > 0 && Number(d) > Number(c) && Number(d) <= 24) return { type: 'months', from: Number(c), to: Number(d), said: `${m[0]}용` };
  }
  const bigger = line.match(BIGGER);
  return bigger ? { type: 'bigger', said: bigger[0] } : null;
}

const cut = (line) => (line.length > 130 ? `${line.slice(0, 130)}…` : line);

// 답변 하나에서 크기를 권한 말과 계절을 챙기라는 말을 찾는다. 숫자를 말한 문장을 먼저 고른다.
export function adviceOf(text) {
  const lines = sentencesOf(text.replace(/\\/g, ''));
  const found = lines.flatMap((line) => {
    const advice = read(line);
    return advice ? [{ ...advice, quote: cut(line) }] : [];
  });
  return { size: found.find((a) => a.type !== 'bigger') ?? found[0] ?? null, season: lines.some((line) => /계절/.test(line)) };
}
