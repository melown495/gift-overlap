import { html } from './html.js';
import { KINDS, SIZES, count, dateAt, daysBetween, iso, korean, sizeOf, suits, tempAt } from './fit.js';

// 365코 뜨개 달력. 생일 하나가 뜨개코 하나이고, 태어나자마자 받은 옷을 입기 좋은 날이 하루도 없는 생일은 코가 빠진다.
const FIRST = '2027-01-01'; // 기온은 날짜로만 정해져서 어느 해로 세어도 하루 이상 다르지 않다. 윤년이 아닌 해로 고정한다.
const DAYS = 365;

// 사이즈마다 생일 365일의 입기 좋은 날수. 맞는 기간은 생일과 상관없이 같아서 누적합으로 한 번에 센다.
export function yearOf({ sex, city, kind }, advice = []) {
  const baby = { birth: FIRST, sex, city, kind };
  const upTo = [0];
  for (let i = 0; i < DAYS + 731; i++) upTo.push(upTo[i] + suits(kind, tempAt(dateAt(FIRST, i), city)));
  const sizes = SIZES.map((size) => {
    const { start, end } = count({ ...baby, size });
    const good = Array.from({ length: DAYS }, (_, b) => upTo[b + end + 1] - upTo[b + start]);
    const [low, high] = [Math.min(...good), Math.max(...good)];
    return { size, good, low, high, none: good.filter((g) => !g).length, ais: advice.filter((a) => sizeOf(a, baby) === size) };
  });
  const said = sizes.filter((s) => s.ais.length);
  // AI가 말한 어느 크기보다 말하지 않은 크기가 더 긴 생일
  const missed = said.length ? sizes[0].good.filter((_, b) => Math.max(...sizes.map((s) => s.good[b])) > Math.max(...said.map((s) => s.good[b]))).length : 0;
  const worst = (said.length ? said : sizes).reduce((a, b) => (b.none > a.none ? b : a));
  return { sizes, said, missed, worst: worst.size };
}

const bornOn = (b) => korean(dateAt(FIRST, b));
// "2028-02-29"처럼 이 달력에 없는 날은 하루 앞의 코로 본다.
export const stitchOf = (birth) => daysBetween(FIRST, `2027${birth.slice(4) === '-02-29' ? '-02-28' : birth.slice(4)}`);

export function yearWords(year, size, kind) {
  const s = year.sizes.find((x) => x.size === size);
  const { when } = KINDS[kind];
  const buy = s.ais.length ? `“${s.ais[0].said}”, AI 말대로\n${size}을 사면` : `AI가 말하지 않은\n${size}을 사면`;
  return {
    title: s.none ? `${buy} ${when} 하루도\n못 입는 생일이 ${s.none}일이에요` : `${buy} 어느 생일이든\n${when} ${s.low}일 이상 입어요`,
    text: s.low === s.high ? `어느 생일이든 ${s.low}일이에요.` : `같은 ${size}인데 ${bornOn(s.good.indexOf(s.high))}생은 ${s.high}일, ${bornOn(s.good.indexOf(s.low))}생은 ${s.low}일 입어요.`,
  };
}

// 뜨개코 그림. 달이 가로, 날이 세로다. 같은 경로를 화면(svg)과 공유 그림(canvas)이 함께 쓴다.
export const CHART = { width: 366, height: 444, left: 34, top: 28, across: 27.5, down: 13 };
export const LEVELS = [
  { least: 90, color: '#fff1d6', label: '90일 이상' },
  { least: 30, color: '#efb65c', label: '30~89일' },
  { least: 1, color: '#d4603f', label: '1~29일' },
  { least: 0, color: '#8a5a4a', label: '0일, 빠진 코' },
];
const { left, top, across, down } = CHART;
export const spot = (b) => {
  const date = dateAt(FIRST, b);
  return [left + date.getUTCMonth() * across, top + (date.getUTCDate() - 1) * down];
};
const knit = (x, y) => `M${x + 2} ${y}l11.5 8v8l-11.5 -8zM${x + 25} ${y}l-11.5 8v8l11.5 -8z`;
const hole = (x, y) => `M${x + 11.5} ${y + 8}a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z`;
export function stitches(good) {
  const paths = LEVELS.map(() => '');
  good.forEach((g, b) => {
    const level = LEVELS.findIndex((l) => g >= l.least);
    paths[level] += (g ? knit : hole)(...spot(b));
  });
  return paths;
}
// 그림에서 누른 곳의 생일. 없는 날이면 null.
export function stitchAt(x, y) {
  const month = Math.floor((x - left) / across);
  const date = Math.floor((y - top) / down);
  if (month < 0 || month > 11 || date < 0) return null;
  const at = new Date(Date.UTC(2027, month, date + 1));
  return at.getUTCMonth() === month ? daysBetween(FIRST, iso(at)) : null;
}

export const chart = (s, kind, mark) => html`<svg viewBox="0 0 ${CHART.width} ${CHART.height}" role="img" aria-label="${s.size} ${kind}을 입기 좋은 날수를 생일마다 뜨개코로 그린 달력. 하루도 없는 생일 ${s.none}일은 코가 빠져 있다.">
<g class="names">${Array.from({ length: 12 }, (_, i) => html`<text x="${left + (i + 0.5) * across}" y="17" text-anchor="middle">${i + 1}</text>`)}<text x="26" y="17" text-anchor="end">월</text>${[1, 10, 20, 30].map((d) => html`<text x="26" y="${top + (d - 1) * down + 13}" text-anchor="end">${d}</text>`)}</g>
${stitches(s.good).map((d, i) => d && html`<path d="${d}" fill="${LEVELS[i].color}"/>`)}
${mark !== undefined && html`<rect x="${spot(mark)[0]}" y="${spot(mark)[1] - 1}" width="27" height="18" rx="5" class="mark"/>`}
</svg>`;

const legend = (when) => html`<ul class="legend" aria-label="${when} 입는 날수">${LEVELS.map((l) => html`<li><svg viewBox="0 0 27 17" width="27" height="17" aria-hidden="true"><path d="${(l.least ? knit : hole)(0, 0)}" fill="${l.color}"/></svg>${l.label}</li>`)}</ul>`;

export const missedText = (year) => year.missed > 0 && `이번 주 AI가 말한 ${year.said.map((s) => s.size).join('과 ')}보다, 아무 AI도 말하지 않은 ${year.sizes.filter((s) => !s.ais.length).map((s) => s.size).join('이나 ')}이 더 오래 맞는 생일도 365일 중 ${year.missed}일이에요.`;

// 첫 화면의 달력. mark는 표시할 생일의 코 번호.
export function yearCard(gift, advice, size, mark) {
  const year = yearOf(gift, advice);
  size ??= year.worst;
  const s = year.sizes.find((x) => x.size === size);
  const { when } = KINDS[gift.kind];
  const words = yearWords(year, size, gift.kind);
  return html`<div class="knit"><div class="chart" data-size="${size}">${chart(s, gift.kind, mark)}</div>${legend(when)}</div>
<div class="told">
  <h2 tabindex="-1">${words.title}</h2>
  <p>${words.text} AI는 생일을 묻지 않고 답하니, 같은 말도 생일에 따라 이렇게 달라져요.</p>
  ${missedText(year) && html`<p>${missedText(year)}</p>`}
  <div class="opts" role="group" aria-label="달력으로 볼 사이즈">${year.sizes.map((x) => html`<button type="button" data-year="${x.size}" aria-pressed="${String(x.size === size)}">${x.size}<small>${x.ais.length ? x.ais.map((a) => a.name).join(', ') : '말한 AI 없음'}</small></button>`)}</div>
  <p class="born-on"><strong>${bornOn(mark)}생</strong> ${year.sizes.map((x) => `${x.size}은 ${x.good[mark]}일`).join(', ')}. 노란 테두리가 이 생일이에요. 다른 코를 누르면 바뀌어요.</p>
</div>`;
}

export const picture = (gift, advice, size, mark) => {
  const year = yearOf(gift, advice);
  const s = year.sizes.find((x) => x.size === (size ?? year.worst));
  const { when } = KINDS[gift.kind];
  const buy = s.ais.length ? `“${s.ais[0].said}”, AI 말대로` : `${s.size} 사이즈로`;
  return { paths: stitches(s.good), lines: [`${bornOn(mark)}생 아기에게`, `${buy} ${gift.kind}을 사 주면`, s.good[mark] ? `${when}에 ${s.good[mark]}일 입어요` : `${when}에 하루도 못 입어요`], none: s.none };
};
