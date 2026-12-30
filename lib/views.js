import { html } from './html.js';
import { SCENES } from './scenes.js';
import { candidates, commonItems, commonNames, level, loneNames, quote } from './overlap.js';

const GENRANK = 'https://www.genrank.com/ko-kr';
export const MAX_LENGTH = 30;
export const MAX_GIVEN = 5;

// "2026-12-20" → "2026년 12월 20일 주"
export const weekLabel = (week) => {
  const [year, month, day] = week.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일 주`;
};

// 받침이 있으면 앞의 것, 없으면 뒤의 것. 대문자 약자는 글자 이름대로 읽고, 그 밖에 한글로 끝나지 않으면 둘 다 적는다.
export function josa(word, closed, open) {
  if (/(^|[^A-Za-z])[A-Z]{1,3}$/.test(word)) return /[LMNR]$/.test(word) && !(open === '로' && /[LR]$/.test(word)) ? closed : open;
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${closed}(${open})`;
  const final = code % 28;
  return final === 0 || (open === '로' && final === 8) ? open : closed;
}

const giftPath = (id, name) => `/${id}/${encodeURIComponent(name)}`;
const brandLink = (g) => g.slug && html`<a href="${GENRANK}/e/${encodeURIComponent(g.slug)}">GenRank.com에서 ${g.name} 보기</a>`;
const recentText = ({ count, total, atLeast }) => `최근 4주 답변 ${total}개 가운데 ${count}개${atLeast ? ' 이상' : ''}에 나옴`;

// 4주 동안 AI 한 곳만 거듭 꺼낸 이름. 주마다 따로 보면 "1곳"일 뿐이라 여러 주를 AI별로 맞춰 봐야 나온다.
const loneItem = ({ g, id, ai, label }) => html`
<li><a href="${giftPath(id, g.name)}"><strong>${g.name}</strong></a>
  <span>${label && `${label} · `}${ai}만 최근 ${g.only.total}번 중 ${g.only.count}번 꺼냈어요. 다른 AI는 한 번도 꺼내지 않았어요.</span></li>`;

// 표의 한 칸. ●는 꺼낸 답변, ○는 꺼내지 않은 답변의 수다. 어느 주였는지는 뜻하지 않는다.
const dots = ({ count, total }, hide) => html`<span class="dots" aria-hidden="true">${'●'.repeat(count)}${'○'.repeat(total - count)}</span> <span class="${hide ? 'hide' : ''}">${total}번 중 ${count}번</span>`;

const loneTable = (lone, answers) => html`
<table>
  <caption>최근 4주 동안 AI마다 꺼낸 횟수 <small>(●는 꺼낸 답변, ○는 안 꺼낸 답변의 수)</small></caption>
  <thead><tr><th scope="col">AI</th>${lone.map((g) => html`<th scope="col">${g.name}</th>`)}</tr></thead>
  <tbody>${answers.map((a) => html`<tr><th scope="row">${a.name}</th>${lone.map((g) => html`<td>${g.recent.byAi[a.id] ? dots(g.recent.byAi[a.id], true) : '기록 없음'}</td>`)}</tr>`)}</tbody>
</table>`;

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
<meta property="og:site_name" content="선물 줄긋기">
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
<p id="loading" role="status"></p>
${body}
<footer class="wrap">
  <p>AI 답변에 나온 횟수로 고릅니다. 실제로 선물이 겹칠 확률이나 품질, 판매 순위를 뜻하지 않아요. 이름을 묶고 빼고 고르는 일은 이 서비스가 한 것으로, GenRank.com의 평가가 아닙니다.</p>
  <p>출처: <a href="https://www.genrank.com">GenRank.com</a></p>
</footer>
</body>
</html>`.toString();
}

const brandBar = html`<p class="brand"><a href="/">선물 줄긋기</a></p>`;

// home: 상황 id → 이번 주에 여러 AI가 꺼낸 이름들. 못 불러왔으면 null.
export function homePage({ home, lone = [], week, ...page }) {
  const first = home?.parents?.[0] ?? '정관장';
  return layout({
    ...page,
    path: '/',
    image: 'home',
    title: '남들 다 하는 선물은 빼고 고르기 | 선물 줄긋기',
    description: 'AI 6곳 가운데 절반 이상이 추천하는 선물은 빼고, 덜 나온 선물 3가지를 추천 이유와 함께 골라 드려요. 부모님 선물, 개업 식물, 위스키 등 12가지 상황.',
    body: html`
<header>
  <div class="wrap">
    <p class="brand">선물 줄긋기</p>
    <h1><s>${first}</s> 말고<br>뭐 사지?</h1>
    <p>AI에게 물으면 누구에게나 나오는 선물은 빼고, 덜 나온 선물 3가지를 골라 드려요.</p>
  </div>
</header>
<main class="wrap">
  <section>
    <h2>어떤 선물을 고르세요?</h2>
    <ul class="scenes">
      ${Object.entries(SCENES).map(([id, { label, slug }]) => html`<li><a href="/${id}"><strong>${label}</strong>${home?.[id]?.length > 0 && html`<span><span class="hide">뺀 이름: </span>${home[id].slice(0, 3).map((name) => html`<s>${name}</s> `)}</span>`}</a><a class="origin" href="${GENRANK}/q/${slug}">출처<span class="hide">: GenRank.com ${label} 질문</span></a></li>`)}
    </ul>
    ${week
      ? html`<p class="source">줄 그은 이름은 이번 주에 AI 절반 이상이 꺼낸 이름이에요. 매주 일요일에 새로 재서 바뀝니다.<br>${weekLabel(week)} 측정 · 상황마다 오른쪽 ‘출처’를 누르면 GenRank.com의 그 질문이 열려요.</p>`
      : html`<p class="notice" role="status">이번 주에 뺄 이름을 GenRank.com에서 불러오지 못했어요. 1분 뒤 새로 고치면 다시 나와요. 상황은 지금도 고를 수 있어요.</p>`}
  </section>
  ${lone.length > 0 && html`<section>
    <h2>AI 한 곳만 꺼낸 선물</h2>
    <p>같은 질문을 AI마다 네 번씩 물은 4주 기록에서, 한 곳의 답변에만 거듭 나온 이름이에요. 누르면 AI별 횟수와 답변을 볼 수 있어요.</p>
    <ul class="lone">${lone.map((g) => loneItem({ g, id: g.id, ai: g.ai, label: SCENES[g.id].label }))}</ul>
    <p class="source">${weekLabel(week)}까지 4주 측정 · 출처: ${lone.map((g, i) => html`${i > 0 && ', '}<a href="${GENRANK}/q/${SCENES[g.id].slug}">${SCENES[g.id].label} 질문</a>`)} (GenRank.com)</p>
  </section>`}
</main>`,
  });
}

function pick(g, data, checked) {
  const ai = data.answers.find((a) => a.id === g.why?.by);
  return html`
<li>
  <label>
    <input type="radio" name="pick" value="${g.name}" ${checked && html`checked`}>
    <strong>${g.name}</strong>
    ${g.why && html`<q>${g.why.text}</q>`}
    ${g.why?.but && html`<q class="but">${g.why.but}</q>`}
  </label>
  <p class="facts">${ai && `${ai.name}의 답변 · `}이번 주 AI ${data.answers.length}곳 중 ${g.ais.length}곳${g.recent && html` · ${recentText(g.recent)}`}${g.slug && html` · ${brandLink(g)}`}</p>
</li>`;
}

// 이미 드린 선물을 적는 칸. 후보 폼 안에 있지만 form 속성으로 따로 보낸다.
function givenField({ example, given, removed }) {
  return html`
    <div class="given">
      <label for="not">이미 드린 선물은 빼고 다시 골라 드려요</label>
      <div class="search">
        <input id="not" name="not" form="given" value="${given.join(', ')}" maxlength="${MAX_GIVEN * MAX_LENGTH}" autocomplete="off" placeholder="예: ${example}" aria-describedby="not-help">
        <button form="given">빼기</button>
      </div>
      <p id="not-help" class="source">쉼표로 ${MAX_GIVEN}개까지 적을 수 있어요.</p>
      ${given.length > 0 && html`<p role="status">${removed.length > 0 ? html`‘${given.join(', ')}’${josa(given.at(-1), '을', '를')} 빼고 다시 골랐어요. 빠진 후보: ${removed.map((g) => html`<s>${g.name}</s> `)}` : `‘${given.join(', ')}’${josa(given.at(-1), '은', '는')} 원래 후보에 없어서 그대로예요.`}</p>`}
    </div>`;
}

// 후보 고르기부터 주문 준비까지. 화면을 고치는 일은 src/app.js가 한다.
// mine은 이용자가 넣었거나 보내 준 선물이다. 아직 덜 겹치면 밀어내지 않고 맨 앞에 고른 채로 둔다.
function picker({ id, scene, data, title, given, avoid = [], mine }) {
  const found = candidates(data, { ...scene, avoid: [...avoid, ...given] });
  const removed = given.length > 0 ? candidates(data, { ...scene, avoid }).filter((g) => !found.some((f) => f.name === g.name)) : [];
  const field = givenField({ example: found[0]?.name ?? scene.example, given, removed });
  const givenForm = html`<form id="given" action="/${id}" hidden></form>`;
  const list = mine ? [found.find((g) => g.name === mine.name) ?? { ...mine, why: null }, ...found.filter((g) => g.name !== mine.name)] : found;
  if (list.length === 0) return html`<section><h2>${title}</h2><p class="notice">${removed.length > 0 ? '드린 선물을 빼니 남은 후보가 없어요. 이름을 줄여 보세요.' : '이번 주에는 추천 이유가 분명한 후보를 찾지 못했어요. 다음 일요일에 새로 재면 다시 골라 드릴게요.'}</p>${field}${givenForm}</section>`;
  const rest = list.slice(3, 12);
  return html`
<form id="picker" class="picker" data-scene="${scene.label}" data-day="${scene.day}" data-id="${id}" data-not="${given.join(',')}">
  <section>
    <h2>${title}</h2>
    <ol class="picks">${list.slice(0, 3).map((g, i) => pick(g, data, i === 0))}</ol>
    ${rest.length > 0 && html`<details><summary>다른 후보 ${rest.length}개 더 보기</summary><ol class="picks">${rest.map((g) => pick(g, data))}</ol></details>`}
    ${field}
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
</form>
${givenForm}`;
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

export function scenePage({ id, given, data, ...page }) {
  const scene = SCENES[id];
  const common = commonNames(data);
  const total = data.answers.length;
  const names = common.map((g) => g.name);
  const items = commonItems(data, scene.items);
  const lone = loneNames(data.groups).filter((g) => g.recent && data.answers.some((a) => a.id === g.only.by)).slice(0, 3);
  const steady = common.filter((g) => g.weeks > 1 && g.weeks === data.historyWeeks).map((g) => g.name);
  return layout({
    ...page,
    path: `/${id}`,
    image: id,
    title: `${scene.label} 추천, ${names[0] ?? '뻔한 선물'} 말고 | 선물 줄긋기`,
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
    ${items.map((item) => html`<p>${item.name}도 ${item.ais.length}곳이 꺼내서, 브랜드가 달라도 후보에서 뺐어요.</p>`)}
    ${source({ ...scene, question: data.question }, data.week)}
  </div>
</header>
<main class="wrap">
  ${picker({ id, scene, data, given, title: '대신 이런 선물은 어때요?' })}
  ${lone.length > 0 && html`<section>
    <h2>AI 한 곳만 꺼낸 선물</h2>
    <ul class="lone">${lone.map((g) => loneItem({ g, id, ai: data.answers.find((a) => a.id === g.only.by).name }))}</ul>
    ${loneTable(lone, data.answers)}
    ${source({ ...scene, question: data.question }, data.week)}
  </section>`}
  ${checkForm(id, scene)}
  ${otherScenes(id)}
</main>`,
  });
}

const LEVELS = {
  warning: { title: '겹침경보', advice: '거의 모든 AI가 꺼내는 이름이에요. 아래에서 덜 나온 선물을 골라 보세요.' },
  advisory: { title: '겹침주의보', advice: '절반 이상의 AI가 꺼낸 이름이에요. 그대로 고른다면 구성이나 카드로 차이를 주세요.' },
  low: { title: '겹침 적음', advice: '꺼낸 AI가 많지 않아요. 이 질문의 답변에서는 덜 겹치는 이름이에요.' },
  none: { title: '이번 주 답변에 없음', advice: '겹치지 않는다는 뜻은 아니에요. 표기가 다를 수 있으니 브랜드나 품목 이름으로도 찾아보세요.' },
};

export function giftPage({ id, gift, given, found, data, ...page }) {
  const scene = SCENES[id];
  const total = data.answers.length;
  const count = found?.ais.length ?? 0;
  const now = level(count, total);
  const { title, advice } = LEVELS[now];
  const crowded = ['warning', 'advisory'].includes(now);
  const verdict = found && (count ? `AI ${total}곳 중 ${count}곳이 ‘${found.name}’ 이야기를 꺼냈어요.` : `‘${found.name}’ 이야기를 꺼낸 AI가 없어요.`);
  return layout({
    ...page,
    // 답변에 없는 말은 상황 페이지를 대표 주소로 알린다.
    path: count ? giftPath(id, found.name) : `/${id}`,
    image: id,
    title: found ? `${found.name}, ${scene.label}${josa(scene.label, '으로', '로')} 겹칠까? AI ${total}곳 중 ${count}곳 | 선물 줄긋기` : `${scene.label} 확인 | 선물 줄긋기`,
    description: found ? `${scene.label} 추천에서 ${verdict} ${weekLabel(data.week)} 측정.` : `${scene.label}${josa(scene.label, '으로', '로')} 생각한 이름이 AI 몇 곳에서 나왔는지 확인하세요.`,
    body: html`
<header class="${found ? now : 'none'}">
  <div class="wrap">
    ${brandBar}
    ${found
      ? html`<p class="scene">${scene.label}</p>
    <h1>${title}</h1>
    <p class="summary">${verdict}</p>
    ${found.kind === 'brand' && found.name !== gift && html`<p>‘${gift}’ 대신 묶은 이름 ‘${found.name}’의 수를 보여 드려요.</p>`}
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
        const times = found.recent?.byAi[answer.id];
        return html`<li class="${said ? 'said' : ''}"><strong>${answer.name}</strong><span>${said ? '이번 주 꺼냄' : '이번 주 안 꺼냄'}</span>${times && html`<span class="times">최근 4주 ${dots(times)}</span>`}${line && html`<q>${line}</q>`}${said && answer.sources.length > 0 && html`<small>이 답변이 참고한 곳: ${answer.sources.join(', ')}</small>`}</li>`;
      })}
    </ul>
    ${source({ ...scene, question: data.question }, data.week)}
    ${found.slug && html`<p>${brandLink(found)}</p>`}
  </section>`}
  ${picker({ id, scene, data, given, avoid: crowded ? [found.name] : [], mine: !crowded && found, title: crowded ? `${found.name} 말고, 이런 선물은 어때요?` : found ? '이대로 고르거나, 이런 선물도 있어요' : '덜 나온 선물 가운데 골랐어요' })}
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
    title: `${title} | 선물 줄긋기`,
    description: text,
    body: html`<header class="none"><div class="wrap">${brandBar}<h1>${title}</h1><p>${text}</p><p><a class="button" href="${link.href}">${link.label}</a></p></div></header><main class="wrap">${otherScenes()}</main>`,
  });
}
