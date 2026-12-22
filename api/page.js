import { SCENES } from '../lib/scenes.js';
import { commonNames, findGift, groupByBrand, loneNames } from '../lib/overlap.js';
import { aiName, genrank } from '../lib/genrank.js';
import { html } from '../lib/html.js';
import { MAX_GIVEN, MAX_LENGTH, giftPage, homePage, messagePage, scenePage } from '../lib/views.js';

const BUILT = html`<link rel="stylesheet" href="/assets/app.css"><script type="module" src="/assets/app.js"></script>`;
const DEV = html`<script type="module" src="/src/app.js"></script>`;

const respond = (body, status, cache) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': cache } });
const FRESH = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';

// 상황 12개를 한 번에 받는다. 이 요청은 분당 1건만 되므로 실패하면 이름 없이 보여 주고 1분 뒤 다시 읽는다.
async function loadHome() {
  const slugs = Object.values(SCENES).map((s) => s.slug).join(',');
  const { results } = await genrank(`/questions/results?language=ko&slugs=${slugs}`);
  const home = {};
  const lone = [];
  for (const [id, { slug }] of Object.entries(SCENES)) {
    const result = results.find((r) => r.question.slug === slug);
    const answers = (result?.responses ?? []).filter((r) => r.status === 'ok');
    const groups = groupByBrand(answers, { entities: result?.entities, cells: result?.cells_4w?.cells });
    home[id] = commonNames({ groups, answers }).map((g) => g.name);
    // 상황마다 하나씩만 보여 준다.
    const [g] = loneNames(groups);
    if (g) lone.push({ ...g, id, ai: aiName(g.only.by) });
  }
  lone.sort((a, b) => b.only.count - a.only.count);
  return { home, lone: lone.slice(0, 5), week: results[0].week_start };
}

function route(request) {
  const url = new URL(request.url, 'http://localhost');
  const path = url.searchParams.get('path') ?? url.pathname;
  let parts;
  try {
    parts = decodeURIComponent(path).split('/').filter(Boolean);
  } catch {
    parts = ['?'];
  }
  const [id = '', ...rest] = parts;
  // 이미 드린 선물. 쉼표로 여러 개를 받는다.
  const given = (url.searchParams.get('not') ?? '').split(/[,，、]/).map((name) => name.trim().slice(0, MAX_LENGTH)).filter(Boolean).slice(0, MAX_GIVEN);
  return { url, id, given, gift: rest.join('/').trim().slice(0, MAX_LENGTH), asked: (url.searchParams.get('gift') ?? '').trim().slice(0, MAX_LENGTH) };
}

export async function GET(request) {
  const { url, id, gift, given, asked } = route(request);
  // 상황 데이터는 CDN에 저장된 /api/gift에서 읽어 GenRank.com을 다시 부르지 않는다.
  const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : url.origin;
  const page = { origin, assets: process.env.VERCEL ? BUILT : DEV };

  if (!id) {
    try {
      return respond(homePage({ ...page, ...(await loadHome()) }), 200, 'public, max-age=300, s-maxage=43200, stale-while-revalidate=604800');
    } catch (error) {
      console.error(error);
      return respond(homePage(page), 200, 'public, max-age=0, s-maxage=60');
    }
  }
  if (!Object.hasOwn(SCENES, id)) {
    return respond(messagePage({ ...page, title: '없는 주소예요', text: '아래에서 고르려는 선물을 눌러 주세요.', link: { href: '/', label: '처음으로' } }), 404, 'public, max-age=0, s-maxage=3600');
  }
  if (asked) return new Response(null, { status: 303, headers: { Location: `/${id}/${encodeURIComponent(asked)}` } });
  try {
    const response = await fetch(`${origin}/api/gift?scene=${id}`, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`/api/gift ${response.status}`);
    const data = await response.json();
    return respond(gift ? giftPage({ ...page, id, gift, given, found: findGift(gift, data), data }) : scenePage({ ...page, id, given, data }), 200, FRESH);
  } catch (error) {
    console.error(error);
    return respond(messagePage({ ...page, title: '잠시 쉬는 중이에요', text: 'GenRank.com 데이터를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.', link: { href: `/${id}`, label: '다시 열기' } }), 502, 'no-store');
  }
}

// 주소가 열리는지만 보는 검사 도구와 검색 로봇은 HEAD로 요청한다.
export async function HEAD(request) {
  const { status, headers } = await GET(request);
  return new Response(null, { status, headers });
}
