import { html } from './html.js';
import { KINDS, ROOM, SIZES, bestKind, count, dateAt, fullDate, heightAt, korean, monthsOld, sizeOf, suits, tempAt } from './fit.js';

// 화면에 쓰는 문장. 서버가 첫 화면을 그릴 때와 브라우저가 다시 그릴 때 같은 문장을 쓴다.
export const toKind = (kind) => (kind === '털옷' ? '털옷으로' : `${kind}로`);
export const period = ({ birth }, { start, end }) => {
  const [a, b] = [dateAt(birth, start), dateAt(birth, end)];
  return `${fullDate(a)}쯤부터 ${a.getUTCFullYear() === b.getUTCFullYear() ? korean(b) : fullDate(b)}쯤까지`;
};

// 그날의 제목. 서버가 그린 첫 화면과 달력을 민 뒤의 화면이 같은 말을 쓴다.
export function headline(gift, day) {
  const date = dateAt(gift.birth, day);
  const t = tempAt(date, gift.city);
  const h = heightAt(day, gift.sex, gift.plus);
  const gap = h - gift.size;
  const age = monthsOld(day);
  const when = korean(date);
  const title = gap < -ROOM ? `${when},\n아직 옷이 커요` : gap > ROOM ? `${when},\n이제 작아졌어요` : suits(gift.kind, t) ? `${when},\n옷도 날씨도 맞아요` : `${when}, 옷이 맞는데\n바깥은 ${Math.round(t)}도예요`;
  return { title, now: `${date.getUTCFullYear()}년 · ${age ? `${age}개월` : '갓 태어난'} 아기 · 키 ${h.toFixed(1)}cm · 바깥 ${Math.round(t)}도` };
}

// AI들이 권한 크기를 이 아기에게 옮겨, 60·70·80을 입을 날수와 함께 견준다. advice는 [{ name, type, from, to }].
export function verdict(gift, advice = []) {
  const { when } = KINDS[gift.kind];
  const sizes = SIZES.map((size) => ({ ...count({ ...gift, size }), ais: advice.filter((a) => sizeOf(a, gift) === size) }));
  const now = sizes.find((s) => s.size === gift.size);
  const said = sizes.filter((s) => s.ais.length);
  const top = said.reduce((a, b) => (b.good > a.good ? b : a), said[0]);
  const names = said.map((s) => s.size).join('과 ');
  const same = said.length > 1 && said.every((s) => s.good === top.good);
  const mine = now.all ? `${gift.size} 사이즈가 맞는 ${now.all}일 중 ${when}은 ${now.good}일` : `${gift.size} 사이즈는 벌써 작아요`;
  const title = !top ? mine
    : !top.good ? `AI 말대로 사면\n${when}에는 못 입어요`
    : same ? `AI 말대로 ${names},\n어느 쪽이든 ${when}에 ${top.good}일 입어요`
    : said.length > 1 ? `AI 말은 ${names}으로 갈려요.\n${top.size}이 ${when} ${top.good}일로 더 길어요` : `AI 말대로 ${names}을 사면\n${when}에 ${top.good}일 입어요`;
  const kind = bestKind(gift);
  return {
    title, mine, sizes, now,
    text: now.all ? `${period(gift, now)} 맞아요.` : '더 큰 사이즈를 골라 주세요.',
    best: Math.max(...sizes.map((s) => s.good)),
    top: top?.good ? top.size : null,
    // 옷까지 바꾸라는 말은 지금 옷을 거의 못 입을 때만 한다.
    kind: kind.kind !== gift.kind && kind.good > now.good * 2 ? kind : null,
  };
}

export function verdictCard(gift, advice) {
  const v = verdict(gift, advice);
  const { when } = KINDS[gift.kind];
  return html`<h2 tabindex="-1">${v.title}</h2>
<ul class="sizes">${v.sizes.map((s) => html`<li${s.size === gift.size && html` class="on"`}><b>${s.size}</b><p>${when} <strong>${s.good}일</strong>${s.good > 0 && s.good === v.best && html` <em>가장 오래</em>`}${advice.length > 0 && html`<small>${s.ais.length ? s.ais.map((a) => `${a.name} “${a.said}”`).join(', ') : '권한 AI 없음'}</small>`}</p>${s.size === gift.size ? html`<i>입는 중</i>` : html`<button type="button" data-set="size" value="${s.size}" aria-label="${s.size} 사이즈 입혀 보기">입혀 보기</button>`}</li>`)}</ul>
<p>${advice.length > 0 && `${v.mine}${v.now.all ? '이에요' : ''}. `}${v.text}</p>
${v.kind && html`<div class="swap"><p>${gift.size} 사이즈를 살 거라면 ${v.kind.kind}이 ${KINDS[v.kind.kind].when}에 ${v.kind.good}일로 가장 길어요.</p><button type="button" data-set="kind" value="${v.kind.kind}">${toKind(v.kind.kind)} 바꾸기</button></div>`}`;
}

// AI가 권한 크기를 이 아기에게 대 본 결과.
export function tryAdvice(advice, gift) {
  const size = sizeOf(advice, gift);
  if (!size) return { size, text: '이 아기에게는 90 사이즈부터예요. 두 돌 뒤의 키가 필요해 계산하지 않아요.' };
  const c = count({ ...gift, size });
  return {
    size,
    text: c.all ? `이 아기에게는 ${size} 사이즈예요. ${period(gift, c)} 맞고, 그중 ${gift.kind} 입을 ${KINDS[gift.kind].when}은 ${c.good}일이에요.` : `이 아기에게는 ${size} 사이즈인데, 벌써 작아요.`,
  };
}

// 지난주와 이번 주 AI 말을 견주고, 이 아기에게 무엇이 달라지는지 한 줄로 말한다.
export function weekCard(gift, advice, before) {
  const names = [...new Set([...advice, ...before].map((a) => a.name))];
  const said = (list, name) => list.find((a) => a.name === name)?.said;
  const rows = names.map((name) => ({ name, was: said(before, name), is: said(advice, name) }));
  const [was, is] = [verdict(gift, before).top, verdict(gift, advice).top];
  const { when } = KINDS[gift.kind];
  const result = !is ? '이번 주 말로는 이 아기에게 맞는 사이즈가 없어요.' : !was ? `지난주 말로는 고를 사이즈가 없었는데, 이번 주는 ${is}이에요.` : was === is ? `그래도 이 아기에게는 지난주도 이번 주도 ${is}이 가장 길어요.` : `그래서 이 아기에게 가장 긴 사이즈가 ${was}에서 ${is}으로 바뀌었어요.`;
  return html`<p>${rows.some((r) => r.was !== r.is) ? 'AI는 같은 질문에도 매주 다르게 답해요. ' : '이번 주는 지난주와 똑같이 말했어요. '}${result} (${gift.kind}, ${when} 기준)</p>
<ul class="weeks">${rows.map((r) => html`<li><strong>${r.name}</strong> <span>${r.was ? `“${r.was}”` : '크기 말 없음'}</span> <span aria-label="에서">→</span> <span>${r.was === r.is ? '그대로' : r.is ? `“${r.is}”` : '크기 말 없음'}</span></li>`)}</ul>`;
}

const SHOP = { 털옷: '아기 겨울 우주복', 긴팔: '아기 긴팔 우주복', 반팔: '아기 반팔 바디슈트' };
export const shopUrl = (words) => `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(words)}`;
export const shopWords = (kind, size = '', brand = '') => [brand, SHOP[kind], size].filter(Boolean).join(' ');
