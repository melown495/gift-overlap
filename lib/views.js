import { BRAND_IMAGES } from './brands.js';
import { html } from './html.js';
import { KINDS, LAST, SIZES, TEMP, count, moment } from './fit.js';
import { headline, period, shopUrl, shopWords, tryAdvice, verdict, verdictCard, weekCard } from './words.js';
import { chart, missedText, stitchOf, yearCard, yearOf, yearWords } from './year.js';

const GENRANK = 'https://www.genrank.com/ko-kr';
export const NAME = '7월의 털옷';

// "2026-12-20" → "2026년 12월 20일 주"
const weekLabel = (week) => {
  const [year, month, day] = week.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일 주`;
};

function layout({ origin, path, image = 'home.png', title, description, assets, body }) {
  return html`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${origin}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${origin}${path}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${origin}/og/${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#c23a20">
<link rel="icon" href="/icon.svg">
${assets}
</head>
<body>
${body}
</body>
</html>`.toString();
}

const method = html`
<section class="method">
  <h2>이렇게 계산했어요</h2>
  <ul>
    <li>키는 평균으로 계산했어요. 아기마다 자라는 속도가 달라서 몇 주씩 차이가 날 수 있어요. 자료: WHO 성장 표준(<a href="https://www.data.go.kr/data/15076588/fileData.do">질병관리청 성장도표</a>도 세 살 전은 이 표준을 써요).</li>
    <li>옷에 적힌 숫자에서 키가 5cm 작거나 큰 동안을 맞는 때로 봤어요. 같은 숫자라도 브랜드마다 크기가 다르니 치수표를 한 번 더 확인하세요.</li>
    <li>AI가 크기를 범위로 말하면 큰 쪽을 따랐어요. “6~12개월용”은 12개월 아기 키에 맞는 80이에요. “한 치수 크게”는 선물하는 날의 키보다 한 치수 위예요. AI가 숫자로 말하지 않은 것을 이 서비스가 옮긴 거예요.</li>
    <li>두 돌까지의 키로 계산해서, 태어난 지 600일이 넘은 아기는 넣을 수 없어요.</li>
    <li>기온은 1991~2020년 평균이에요. 자료: <a href="https://data.kma.go.kr/climate/average30Years/selectAverage30YearsList.do?pgmNo=188">기상청 기후평년값</a>.</li>
    <li>털옷은 10도보다 추운 날, 긴팔은 10도부터 22도 전까지, 반팔은 22도부터 입기 좋다고 정했어요. 이 기준은 이 서비스가 정했어요.</li>
  </ul>
</section>`;

const months = html`
<nav class="months-nav" aria-labelledby="by-month">
  <h2 id="by-month">태어난 달로 보기</h2>
  <ul>${Array.from({ length: 12 }, (_, i) => html`<li><a href="/born/${i + 1}">${i + 1}월생</a></li>`)}</ul>
</nav>`;

const footer = html`<footer><p>AI 답변 출처: <a href="https://www.genrank.com">GenRank.com</a>. 크기를 옮겨 계산하고 이름을 묶는 일은 이 서비스가 한 것으로, GenRank.com의 평가가 아닙니다.</p></footer>`;

// 답변과 브랜드마다 GenRank.com의 그 페이지로 잇는다.
const toQuestion = (slug, text) => html`<a class="origin" href="${GENRANK}/q/${slug}">${text}</a>`;
const toBrand = (b) => b.slug && html`<a class="origin" href="${GENRANK}/e/${encodeURIComponent(b.slug)}">GenRank.com에서 ${b.name} 보기</a>`;

const options = (name, legend, list, now) => html`<fieldset><legend>${legend}</legend><div class="opts">${list.map((x) => html`<label><input type="radio" name="${name}" value="${x}"${x === now && html` checked`}><span>${x}</span></label>`)}</div></fieldset>`;

const adviceItem = (a, gift, slug) => html`
<li>
  <h3>${a.name}</h3>
  <blockquote>${a.size.quote}</blockquote>
  <p class="tried" data-advice="${JSON.stringify({ type: a.size.type, from: a.size.from, to: a.size.to })}"><span>${tryAdvice(a.size, gift).text}</span> <button type="button" aria-label="${a.name}의 말대로 입혀 보기"${!tryAdvice(a.size, gift).size && html` hidden`}>입혀 보기</button></p>
  ${toQuestion(slug, `GenRank.com에서 ${a.name} 답변 보기`)}
</li>`;

function answersPart({ advice, brands, week, question, slug, total }, gift) {
  const sized = advice.filter((a) => a.size);
  const seasons = advice.filter((a) => a.season).length;
  const source = html`<p class="source">${weekLabel(week)} 측정 · 매주 일요일에 바뀌어요. 출처: <a href="${GENRANK}/q/${slug}">GenRank.com 질문 “${question}”</a></p>`;
  return html`
<section>
  <h2>AI 말대로 사면 언제 맞을까요?</h2>
  <p>${sized.length ? `아기 옷 선물을 물으니 AI ${total}곳 중 ${sized.length}곳이 크기를, ${seasons}곳이 계절을 말했어요. 생일을 모르고 한 말이라, 그 크기를 지금 고른 아기에게 대 봤어요.` : `이번 주에는 AI ${total}곳 가운데 크기를 권한 곳이 없어요.`}</p>
  ${source}
  <ul class="advice">${sized.map((a) => adviceItem(a, gift, slug))}</ul>
</section>
<section>
  <h2>AI가 꺼낸 아기 옷 브랜드</h2>
  ${brands.length === 0 && html`<p>이번 주에는 까닭까지 말해 준 브랜드가 없어요.</p>`}
  <ul class="brands">${brands.map((b) => html`<li><a href="/brand/${encodeURIComponent(b.name)}"><strong>${b.name}</strong></a> <small>${total}곳 중 ${b.count}곳</small>${b.why && html`<p>${b.why}</p>`}${toBrand(b)}</li>`)}</ul>
  ${source}
</section>`;
}

const sizesIn = (advice) => (advice ?? []).filter((a) => a.size).map((a) => ({ name: a.name, said: a.size.said, type: a.size.type, from: a.size.from, to: a.size.to }));
const yearNote = '태어나자마자 선물 받고 평균 키로 자란다고 보고 셌어요.';

export function homePage({ gift, answers, slow, ...page }) {
  const advice = sizesIn(answers?.advice);
  gift = { ...gift, size: verdict(gift, advice).top ?? gift.size };
  const first = headline(gift, moment(gift));
  return layout({
    ...page,
    path: '/',
    title: `아기 옷 선물, 사이즈가 맞을 때는 몇 월일까? | ${NAME}`,
    description: '아기 생일을 넣고 달력을 밀면 옷이 맞는 날 바깥이 몇 도인지 보여 드려요. 털옷, 긴팔, 반팔을 60, 70, 80 사이즈 중 무엇으로 살지 고를 수 있어요.',
    body: html`
<main>
  <div class="scene">
    <p class="brand"><a href="/">${NAME}</a> <span>선물한 옷이 맞는 날, 바깥은 몇 도일까요?</span></p>
    <p class="ask"><label for="birth">아기 생일 <small>아직이면 예정일</small></label><input type="date" id="birth" value="${gift.birth}" required></p>
    <p id="wrong" role="alert"></p>
    <p id="arrived" hidden></p>
    <h1 id="title">${first.title}</h1>
    <p id="now">${first.now}</p>
    <div id="stage" aria-hidden="true">
      <div class="floor"></div>
      <div class="frame">${['winter', 'spring', 'summer', 'autumn'].map((s) => html`<img src="/wool/${s}.webp" alt="" width="302" height="216">`)}</div>
      <div id="baby">
        <svg width="350" height="580" id="skin"></svg>
        <img id="armL" src="/wool/arm.webp" alt=""><img id="armR" src="/wool/arm.webp" alt=""><img id="body" src="/wool/body.webp" alt="">
        <i class="btn"></i><i class="btn"></i><i class="btn"></i>
        <svg width="350" height="580" id="head"></svg>
        <img id="hood" src="/wool/hood.webp" alt="">
      </div>
    </div>
    <div class="track"><div id="heat"></div><div id="fit"><b>맞는 때</b></div><div id="months"></div>
      <input type="range" id="day" min="0" max="${LAST}" value="0" aria-label="달력. 날짜를 밀어 아기를 키웁니다"></div>
  </div>
  <div class="panel">
    <div class="card">
      <div id="verdict" data-advice-list="${JSON.stringify(advice)}">${verdictCard(gift, advice)}</div>
      ${answers && html`<p class="source">AI가 권한 크기: <a href="${GENRANK}/q/${answers.slug}">GenRank.com</a> ${weekLabel(answers.week)} 측정 · <a href="#year">AI 말이 안 통하는 생일 보기</a></p>`}
      <div class="acts" id="acts" hidden>
        <a id="shop" class="main" target="_blank" rel="noopener">${gift.size} ${gift.kind} 찾아보기</a>
        <button type="button" id="share">부모에게 보내기</button>
        <a id="google" target="_blank" rel="noopener">구글 캘린더</a>
        <a id="ics" download="baby-clothes.ics">다른 캘린더</a>
        <p id="plan"></p><p id="shared" role="status"></p>
      </div>
    </div>
    <form id="gift">
      <h2>어떤 아기에게, 어떤 옷을 주나요?</h2>
      ${options('kind', '옷', Object.keys(KINDS), gift.kind)}
      ${options('size', '옷에 적힌 사이즈', SIZES, gift.size)}
      <div><label class="t" for="tall">지금 키 <small>cm, 태어난 아기만. 넣으면 평균 대신 이 키로 계산해요</small></label><input type="number" id="tall" inputmode="decimal" min="40" max="95" step="0.1"><p id="off" role="alert"></p></div>
      ${options('sex', '성별', ['모름', '남아', '여아'], gift.sex)}
      <div><label class="t" for="city">사는 곳과 가까운 도시</label><select id="city">${Object.keys(TEMP).map((c) => html`<option${c === gift.city && html` selected`}>${c}</option>`)}</select></div>
      <p class="kept">넣은 값은 이 기기에만 남아서, 다시 오면 같은 아기로 열려요.</p>
    </form>
  </div>
</main>
<section class="year" aria-label="365코 뜨개 달력">
  <div id="year">${yearCard(gift, advice, undefined, stitchOf(gift.birth))}</div>
  <div class="year-end">
    <button type="button" id="picture" hidden>이 달력 그림으로 보내기</button><p id="pictured" role="status"></p>
    <p class="source">${yearNote} ${answers && html`AI가 한 말: ${toQuestion(answers.slug, 'GenRank.com 질문')} ${weekLabel(answers.week)} 측정. `}<a href="/year">세 사이즈 나란히 보기</a></p>
  </div>
</section>
<div class="more">
  ${answers?.before && html`<section><h2>지난주와 달라진 AI 말</h2>
  <div id="week" data-week="${answers.week}" data-before="${JSON.stringify(sizesIn(answers.before))}">${weekCard(gift, advice, sizesIn(answers.before))}</div>
  <p class="source">${weekLabel(answers.week)}와 그 전 주 측정을 견줬어요. 다음 측정은 일요일이에요. 출처: ${toQuestion(answers.slug, 'GenRank.com 질문')}</p></section>`}
  ${answers ? answersPart(answers, gift) : slow ? html`<section data-slow><h2>AI 답변을 불러오는 중이에요</h2><p role="status">GenRank.com의 답이 늦어지고 있어요. 옷이 맞는 때는 지금도 볼 수 있고, 답변은 잠시 뒤 저절로 나와요.</p></section>` : html`<section><h2>AI 답변을 불러오지 못했어요</h2><p>GenRank.com에서 이번 주 답변을 받지 못했어요. 옷이 맞는 때는 지금도 볼 수 있어요. 1분 뒤 새로 고치면 다시 나와요.</p></section>`}
  ${months}
  ${method}
  ${footer}
</div>`,
  });
}

// 태어난 달마다 사이즈별 표. 그 달 15일에 태어난 아기로 계산한다.
export function bornPage({ month, birth, ...page }) {
  const gift = { birth, sex: '모름', city: '서울' };
  const kinds = Object.keys(KINDS);
  const table = SIZES.map((size) => ({ size, by: kinds.map((kind) => count({ ...gift, size, kind })) }));
  const best = kinds.map((kind, i) => {
    const good = Math.max(...table.map((r) => r.by[i].good));
    return { kind, good, size: table.filter((r) => r.by[i].good === good).map((r) => r.size).join('과 ') };
  });
  const longest = best.every((b) => b.size === best[0].size) ? `${kinds.join(', ')} 모두 ${best[0].size}` : best.map((b) => `${b.kind}은 ${b.size}`).join(', ');
  return layout({
    ...page,
    path: `/born/${month}`,
    image: `born-${month}.jpg`,
    title: `${month}월에 태어난 아기 옷 사이즈, 몇 월에 맞을까? | ${NAME}`,
    description: `${month}월생 아기에게 60, 70, 80 사이즈 옷이 맞는 때와 그때의 날씨예요. ${longest} 사이즈를 가장 오래 입어요.`,
    body: html`
<div class="more born">
  <p class="brand"><a href="/">${NAME}</a></p>
  <h1>${month}월에 태어난 아기,\n옷은 언제 맞을까요?</h1>
  <p class="lead">${longest} 사이즈를 가장 오래 입어요.</p>
  <table>
    <caption>사이즈별로 맞는 때와 그동안의 날씨 (서울, ${month}월 15일생, 남녀 평균 키)</caption>
    <thead><tr><th scope="col">사이즈</th><th scope="col">맞는 때</th>${kinds.map((k) => html`<th scope="col">${k}<small>${KINDS[k].when}</small></th>`)}</tr></thead>
    <tbody>${table.map(({ size, by }) => html`<tr><th scope="row">${size}</th><td>${period(gift, by[0])}</td>${by.map((c, i) => html`<td${best[i].good === c.good && html` class="best"`}>${c.good}일</td>`)}</tr>`)}</tbody>
  </table>
  <p><a class="go" href="/#b=${birth}">달력을 밀어 직접 보기</a></p>
  ${months}
  ${method}
  ${footer}
</div>`,
  });
}

// 365코 달력을 세 사이즈 나란히.
export function yearPage({ answers, ...page }) {
  const gift = { sex: '모름', city: '서울', kind: '털옷' };
  const year = yearOf(gift, sizesIn(answers?.advice));
  const worst = yearWords(year, year.worst, gift.kind);
  return layout({
    ...page,
    path: '/year',
    image: 'year.jpg',
    title: `AI 말대로 털옷을 사면 하루도 못 입는 생일이 있어요 | ${NAME}`,
    description: `${worst.title.replaceAll('\n', ' ')}. ${worst.text} 생일 365일을 뜨개코로 그린 달력이에요.`,
    body: html`
<div class="years">
  <p class="brand"><a href="/">${NAME}</a></p>
  <h1>생일 365일,\n털옷을 입는 날은 며칠일까요?</h1>
  <p class="lead">생일 하나가 뜨개코 하나예요. 추운 날에 하루도 못 입는 생일은 코가 빠져 있어요. ${missedText(year)}</p>
  <div class="three">${year.sizes.map((s) => html`<section><div class="chart">${chart(s, gift.kind)}</div><h2>${yearWords(year, s.size, gift.kind).title}</h2><p>${yearWords(year, s.size, gift.kind).text}</p>${answers && html`<p>${s.ais.length ? s.ais.map((a) => `${a.name} “${a.said}”`).join(', ') : '이번 주에 말한 AI가 없어요.'}</p>`}</section>`)}</div>
  <p class="source">${yearNote} 서울, 남녀 평균 키. ${answers ? html`AI가 한 말 출처: ${toQuestion(answers.slug, `GenRank.com 질문 “${answers.question}”`)} ${weekLabel(answers.week)} 측정` : 'AI 답변은 불러오지 못해서 사이즈만 보여 드려요.'}</p>
  <p><a class="go" href="/">우리 아기 생일로 보기</a></p>
</div>
<div class="more">${months}${method}${footer}</div>`,
  });
}

// 브랜드마다 AI들이 한 말. 이번 주 답변에 까닭과 함께 나온 이름만 있다.
export function brandPage({ brand, answers, ...page }) {
  const { total, week, slug, question } = answers;
  return layout({
    ...page,
    path: `/brand/${encodeURIComponent(brand.name)}`,
    title: `${brand.name} 아기 옷 선물, AI는 뭐라고 했을까? | ${NAME}`,
    image: BRAND_IMAGES.includes(brand.name) ? `brand-${BRAND_IMAGES.indexOf(brand.name)}.jpg` : 'home.png',
    description: `${brand.name}: 아기 옷 선물을 물으니 AI ${total}곳 중 ${brand.count}곳이 꺼낸 이름이에요. ${brand.whys[0].text}`.slice(0, 150),
    body: html`
<div class="more born">
  <p class="brand"><a href="/">${NAME}</a></p>
  <h1>${brand.name}</h1>
  <p class="lead">아기 옷 선물을 물으니 AI ${total}곳 중 ${brand.count}곳이 이 이름을 꺼냈고, ${brand.whys.length}곳이 까닭을 말했어요.</p>
  <ul class="advice">${brand.whys.map((w) => html`<li><h2>${w.ai}</h2><blockquote>${w.text}</blockquote>${w.together?.length > 0 && html`<p>함께 묶어 말한 브랜드: ${w.together.join(', ')}</p>`}${toQuestion(slug, `GenRank.com에서 ${w.ai} 답변 보기`)}</li>`)}</ul>
  <p class="source">${weekLabel(week)} 측정. 출처: <a href="${GENRANK}/q/${slug}">GenRank.com 질문 “${question}”</a> ${toBrand(brand)}</p>
  <p><a class="go" href="/">아기 생일에 맞는 사이즈부터 보기</a></p>
  <section><h2>네이버 쇼핑에서 찾기</h2><ul class="shops">${Object.keys(KINDS).map((k) => html`<li><a href="${shopUrl(shopWords(k, '', brand.name))}" target="_blank" rel="noopener">${k}</a></li>`)}</ul></section>
  ${months}
  ${footer}
</div>`,
  });
}

export const messagePage = ({ title, text, slow, ...page }) => layout({
  ...page,
  path: '/',
  title: `${title} | ${NAME}`,
  description: text,
  body: html`<div class="more born"${slow && html` data-slow`}><p class="brand"><a href="/">${NAME}</a></p><h1>${title}</h1><p class="lead">${text}</p><p><a class="go" href="/">처음으로</a></p></div>`,
});
