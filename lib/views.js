import { html } from './html.js';
import { SCENES } from './scenes.js';
import { candidates, commonNames, level, quote } from './overlap.js';

const GENRANK = 'https://www.genrank.com/ko-kr';
export const MAX_LENGTH = 30;

// "2026-12-20" → "2026년 12월 20일 주"
export const weekLabel = (week) => {
  const [year, month, day] = week.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일 주`;
};

// 받침이 있으면 앞의 것, 없으면 뒤의 것. 한글로 끝나지 않으면 둘 다 적는다.
export function josa(word, closed, open) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${closed}(${open})`;
  const final = code % 28;
  return final === 0 || (open === '로' && final === 8) ? open : closed;
}

const giftPath = (id, name) => `/${id}/${encodeURIComponent(name)}`;
const brandLink = (g) => g.slug && html`<a href="${GENRANK}/e/${encodeURIComponent(g.slug)}">GenRank.com에서 ${g.name} 보기</a>`;
const recentText = ({ count, total, atLeast }) => `최근 4주 답변 ${total}개 가운데 ${count}개${atLeast ? ' 이상' : ''}에 나옴`;

const source = (scene, week) => html`
  <p class="source">${weekLabel(week)} 측정 · 출처: <a href="${GENRANK}/q/${scene.slug}">GenRank.com 질문 “${scene.question}”</a></p>`;

function layout({ origin, path, title, description, image, assets, body }) {
  return html`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${origin}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="겹침주의보">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${origin}${path}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${origin}/og/${image}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffd21f">
<link rel="icon" href="/icon.svg">
${assets}
</head>
<body>
${body}
<footer class="wrap">
  <p>AI 답변에 나온 횟수로 고릅니다. 실제로 선물이 겹칠 확률이나 품질, 판매 순위를 뜻하지 않아요. 이름을 묶고 빼고 고르는 일은 이 서비스가 한 것으로, GenRank.com의 평가가 아닙니다.</p>
  <p>출처: <a href="https://www.genrank.com">GenRank.com</a></p>
</footer>
</body>
</html>`.toString();
}

const brandBar = html`<p class="brand"><a href="/">겹침주의보</a></p>`;

// home: 상황 id → 이번 주에 여러 AI가 꺼낸 이름들. 못 불러왔으면 null.
export function homePage({ home, week, ...page }) {
  const first = home?.parents?.[0] ?? '정관장';
  return layout({
    ...page,
    path: '/',
    image: 'home',
    title: '겹침주의보 — 남들 다 하는 선물은 빼고 고르기',
    description: 'AI 6곳이 다 같이 추천하는 선물은 빼고, 덜 나온 선물 3가지를 추천 이유와 함께 골라 드려요. 부모님 선물, 개업 식물, 위스키 등 12가지 상황.',
    body: html`
<header>
  <div class="wrap">
    <p class="brand">겹침주의보</p>
    <h1><s>${first}</s> 말고<br>뭐 사지?</h1>
    <p>AI에게 물으면 누구에게나 나오는 선물은 빼고, 덜 나온 선물 3가지를 골라 드려요.</p>
  </div>
</header>
<main class="wrap">
  <section>
    <h2>어떤 선물을 고르세요?</h2>
    <ul class="scenes">
      ${Object.entries(SCENES).map(([id, { label }]) => html`<li><a href="/${id}"><strong>${label}</strong>${home?.[id]?.length > 0 && html`<span><span class="hide">뺀 이름: </span>${home[id].slice(0, 3).map((name) => html`<s>${name}</s> `)}</span>`}</a></li>`)}
    </ul>
    ${week
      ? html`<p class="source">줄 그은 이름은 이번 주에 AI 절반 이상이 꺼낸 이름이에요. 매주 일요일에 새로 재서 바뀝니다.<br>${weekLabel(week)} 측정 · 출처: <a href="${GENRANK}/c/products">GenRank.com</a></p>`
      : html`<p class="source">상황을 누르면 이번 주에 뺄 이름과 후보가 나와요. 출처: <a href="${GENRANK}/c/products">GenRank.com</a></p>`}
  </section>
</main>`,
  });
}

function pick(g, data, checked) {
  const ai = data.answers.find((a) => a.id === g.why.by);
  return html`
<li>
  <label>
    <input type="radio" name="pick" value="${g.name}" ${checked && html`checked`}>
    <strong>${g.name}</strong>
    <q>${g.why.text}</q>
  </label>
  <p class="facts">${ai.name}의 답변 · 이번 주 AI ${data.answers.length}곳 중 ${g.ais.length}곳${g.recent && html` · ${recentText(g.recent)}`}${g.slug && html` · ${brandLink(g)}`}</p>
</li>`;
}

// 후보 고르기부터 주문 준비까지. 화면을 고치는 일은 src/app.js가 한다.
function picker({ id, scene, data, title }) {
  const list = candidates(data, scene.skip);
  if (list.length === 0) return html`<section><h2>${title}</h2><p class="notice">이번 주에는 추천 이유가 분명한 후보를 찾지 못했어요. 다음 일요일에 새로 재면 다시 골라 드릴게요.</p></section>`;
  const rest = list.slice(3, 12);
  return html`
<form id="picker" class="picker" data-scene="${scene.label}" data-day="${scene.day}" data-id="${id}">
  <section>
    <h2>${title}</h2>
    <ol class="picks">${list.slice(0, 3).map((g, i) => pick(g, data, i === 0))}</ol>
    ${rest.length > 0 && html`<details><summary>다른 후보 ${rest.length}개 더 보기</summary><ol class="picks">${rest.map((g) => pick(g, data))}</ol></details>`}
    ${source({ ...scene, question: data.question }, data.week)}
  </section>
  <section class="order" aria-labelledby="order-title">
    <h2 id="order-title"><output id="chosen">${list[0].name}</output>, 언제 드리나요?</h2>
    <div class="when">
      <label for="day">선물할 날</label>
      <input type="date" id="day" required>
    </div>
    <p id="plan" role="status">날짜를 고르면 주문할 날을 잡아 드려요.</p>
    <div class="actions">
      <a class="button" id="google" target="_blank" rel="noopener" hidden>구글 캘린더에 담기</a>
      <a class="button plain" id="ics" download="선물주문.ics" hidden>다른 캘린더에 담기</a>
      <a class="button plain" id="shop" target="_blank" rel="noopener" href="https://search.shopping.naver.com/search/all?query=${encodeURIComponent(list[0].name)}">쇼핑에서 찾아보기</a>
      <button type="button" class="plain" id="share">같이 고르는 사람에게 보내기</button>
    </div>
    <p id="shared" role="status"></p>
  </section>
</form>`;
}

const checkForm = (id, scene, value = '') => html`
<section>
  <h2>이미 생각한 선물이 있나요?</h2>
  <form class="check" action="/${id}">
    <label for="gift">AI 몇 곳이 꺼낸 이름인지 확인해 드려요</label>
    <div class="search">
      <input id="gift" name="gift" value="${value}" required maxlength="${MAX_LENGTH}" autocomplete="off" placeholder="예: ${scene.example}">
      <button>확인</button>
    </div>
  </form>
</section>`;

const otherScenes = (id) => html`
<nav aria-labelledby="others">
  <h2 id="others">다른 선물 고르기</h2>
  <ul class="others">${Object.entries(SCENES).filter(([key]) => key !== id).map(([key, { label }]) => html`<li><a href="/${key}">${label}</a></li>`)}</ul>
</nav>`;

export function scenePage({ id, data, ...page }) {
  const scene = SCENES[id];
  const common = commonNames(data);
  const total = data.answers.length;
  const names = common.map((g) => g.name);
  const steady = common.filter((g) => g.weeks > 1 && g.weeks === data.historyWeeks).map((g) => g.name);
  return layout({
    ...page,
    path: `/${id}`,
    image: id,
    title: `${scene.label} 추천, ${names[0] ?? '뻔한 선물'} 말고 | 겹침주의보`,
    description: `이번 주 AI ${total}곳이 많이 꺼낸 ${names.slice(0, 3).join(', ')} 빼고, 덜 나온 ${scene.label} 후보를 추천 이유와 함께 골랐어요. ${weekLabel(data.week)} 측정.`,
    body: html`
<header>
  <div class="wrap">
    ${brandBar}
    <h1>${scene.label},<br>이 이름은 뺐어요</h1>
    <ul class="struck">
      ${common.map((g) => html`<li><a href="${giftPath(id, g.name)}"><s>${g.name}</s> <small>${g.ais.length}곳</small></a></li>`)}
    </ul>
    <p>이번 주 AI ${total}곳 가운데 절반 이상이 꺼낸 이름이에요.${steady.length > 0 && html` ${steady.join(', ')}${josa(steady.at(-1), '은', '는')} 최근 ${data.historyWeeks}주 내내 나왔고요.`}</p>
    ${source({ ...scene, question: data.question }, data.week)}
  </div>
</header>
<main class="wrap">
  ${picker({ id, scene, data, title: '대신 이런 선물은 어때요?' })}
  ${checkForm(id, scene)}
  ${otherScenes(id)}
</main>`,
  });
}

const LEVELS = {
  warning: { title: '겹침경보', advice: '거의 모든 AI가 꺼내는 이름이에요. 아래에서 덜 나온 선물을 골라 보세요.' },
  advisory: { title: '겹침주의보', advice: '절반 이상의 AI가 꺼낸 이름이에요. 그대로 고른다면 구성이나 카드로 차이를 주세요.' },
  low: { title: '겹침 적음', advice: '꺼낸 AI가 많지 않아요. 다른 사람이 AI에게 물어도 못 봤을 수 있는 이름이에요.' },
  none: { title: '이번 주 답변에 없음', advice: 'AI 답변에서 이 말을 찾지 못했어요. 표기가 다를 수 있으니 브랜드나 품목 이름으로도 찾아보세요.' },
};

export function giftPage({ id, gift, found, data, ...page }) {
  const scene = SCENES[id];
  const total = data.answers.length;
  const count = found?.ais.length ?? 0;
  const { title, advice } = LEVELS[level(count, total)];
  const verdict = found && (count ? `AI ${total}곳 중 ${count}곳이 ‘${found.name}’ 이야기를 꺼냈어요.` : `‘${found.name}’ 이야기를 꺼낸 AI가 없어요.`);
  return layout({
    ...page,
    // 답변에 없는 말은 상황 페이지를 대표 주소로 알린다.
    path: count ? giftPath(id, found.name) : `/${id}`,
    image: id,
    title: found ? `${found.name}, ${scene.label}로 겹칠까? ${title} | 겹침주의보` : `${scene.label} 확인 | 겹침주의보`,
    description: found ? `${scene.label} 추천에서 ${verdict} ${weekLabel(data.week)} 측정.` : `${scene.label}로 생각한 이름이 AI 몇 곳에서 나왔는지 확인하세요.`,
    body: html`
<header class="${found ? level(count, total) : 'none'}">
  <div class="wrap">
    ${brandBar}
    ${found
      ? html`<p class="scene">${scene.label}</p>
    <h1>${title}</h1>
    <p class="summary">${verdict}</p>
    ${found.kind === 'brand' && found.name !== gift && html`<p>‘${gift}’${josa(gift, '은', '는')} ${found.name}${josa(found.name, '으로', '로')} 묶어서 셌어요.</p>`}
    <p>${advice}</p>
    ${found.similar?.length > 0 && html`<p>답변에 나온 비슷한 말: ${found.similar.map((name) => html`<a href="${giftPath(id, name)}">${name}</a> `)}</p>`}
    ${count > 0 && found.recent && html`<p>${recentText(found.recent)}${found.weeks === data.historyWeeks && found.weeks > 1 && html`, 최근 ${found.weeks}주 내내 나온 이름`}</p>`}`
      : html`<p class="scene">${scene.label}</p>
    <h1>다시 적어 주세요</h1>
    <p class="summary">‘${gift}’만으로는 어떤 선물인지 알기 어려워요.</p>
    <p>${scene.example}처럼 브랜드나 품목 이름을 넣어 주세요.</p>`}
  </div>
</header>
<main class="wrap">
  ${count > 0 && html`<section>
    <h2>AI마다 뭐라고 했나</h2>
    <ul class="answers">
      ${data.answers.map((answer) => {
        const said = found.ais.includes(answer.id);
        const line = said && quote(answer.text, found.name);
        return html`<li class="${said ? 'said' : ''}"><strong>${answer.name}</strong><span>${said ? '꺼냄' : '안 꺼냄'}</span>${line && html`<q>${line}</q>`}${said && answer.sources.length > 0 && html`<small>이 답변이 참고한 곳: ${answer.sources.join(', ')}</small>`}</li>`;
      })}
    </ul>
    ${source({ ...scene, question: data.question }, data.week)}
    ${found.slug && html`<p>${brandLink(found)}</p>`}
  </section>`}
  ${picker({ id, scene, data, title: count ? `${found.name} 말고, 이런 선물은 어때요?` : '덜 나온 선물 가운데 골랐어요' })}
  ${checkForm(id, scene, gift)}
  ${otherScenes(id)}
</main>`,
  });
}

export function messagePage({ title, text, link, ...page }) {
  return layout({
    ...page,
    path: '/',
    image: 'home',
    title: `${title} | 겹침주의보`,
    description: text,
    body: html`<header class="none"><div class="wrap">${brandBar}<h1>${title}</h1><p>${text}</p><p><a class="button" href="${link.href}">${link.label}</a></p></div></header><main class="wrap">${otherScenes()}</main>`,
  });
}
