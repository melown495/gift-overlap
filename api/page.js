import { adviceOf } from '../lib/advice.js';
import { groupByBrand, reason } from '../lib/answers.js';
import { iso } from '../lib/fit.js';
import { aiName, genrank } from '../lib/genrank.js';
import { html } from '../lib/html.js';
import { bornPage, brandPage, homePage, messagePage, yearPage } from '../lib/views.js';

const SLUG = 'baby-clothing-best-baby-gift';
const BUILT = html`<link rel="stylesheet" href="/assets/app.css"><script type="module" src="/assets/app.js"></script>`;
const DEV = html`<script type="module" src="/src/app.js"></script>`;

const respond = (body, status, cache) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': cache } });

const readAdvice = (result, answered) => answered.map((r) => ({ name: aiName(r.model_id, result.models?.find((m) => m.model_id === r.model_id)?.name), ...adviceOf(r.response_text) }));
const answeredIn = (result) => result.responses.filter((r) => r.status === 'ok' && r.response_text);

async function loadAnswers() {
  const result = await genrank(`/questions/${SLUG}/results?language=ko`);
  const answered = answeredIn(result);
  if (answered.length === 0) throw new Error('답한 AI가 없음');
  const nameOf = (r) => aiName(r.model_id, result.models?.find((m) => m.model_id === r.model_id)?.name);
  const groups = groupByBrand(answered, result.entities);
  const names = groups.map((g) => g.name);
  const brands = groups.map((g) => ({
    name: g.name,
    slug: g.slug,
    count: g.ais.length,
    whys: answered.filter((r) => g.ais.includes(r.model_id)).flatMap((r) => {
      const text = reason(r.response_text, g.name, names)?.text;
      return text ? [{ ai: nameOf(r), text }] : [];
    }),
  }));
  // "밍크뮤·압소바 — …"처럼 묶어 말한 까닭은 누구와 함께 말했는지 밝힌다.
  for (const b of brands) {
    for (const w of b.whys) w.together = brands.filter((o) => o !== b && o.whys.some((x) => x.ai === w.ai && x.text === w.text)).map((o) => o.name);
    b.why = b.whys[0]?.text;
  }
  return {
    slug: SLUG,
    question: result.question.text,
    week: result.week_start,
    total: answered.length,
    advice: readAdvice(result, answered),
    // 까닭까지 말해 준 이름만, 여러 AI가 꺼낸 순서로.
    brands: brands.filter((b) => b.why).slice(0, 8),
  };
}

// 지난주 답변은 첫 화면에서 견주어 보는 데만 쓴다. 늦거나 못 받으면 빼고 보여 준다.
async function loadBefore(week) {
  const lastWeek = iso(new Date(Date.parse(week) - 7 * 864e5));
  try {
    const result = await genrank(`/questions/${SLUG}/results?language=ko&week=${lastWeek}`, 2500);
    return result.week_start === lastWeek ? readAdvice(result, answeredIn(result)) : null;
  } catch (error) {
    console.error(error);
    return null;
  }
}

// 답변이 늦으면 먼저 화면을 보내고, 받던 답변은 다시 부를 때 이어서 쓴다.
const SOON = 3500;
let late = null;
async function answersSoon() {
  const loading = late && Date.now() - late.at < 6e4 ? late.loading : loadAnswers();
  late = null;
  let timer;
  const slow = new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error('답변이 늦음'), { slow: true })), SOON); });
  try {
    return await Promise.race([loading, slow]);
  } catch (error) {
    if (error.slow) {
      loading.catch(() => {});
      late = { at: Date.now(), loading };
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request) {
  const url = new URL(request.url, 'http://localhost');
  const path = url.searchParams.get('path') ?? url.pathname;
  const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : url.origin;
  const page = { origin, assets: process.env.VERCEL ? BUILT : DEV };
  const today = iso(new Date(Date.now() + 9 * 36e5)); // 한국 날짜

  if (/^\/?$/.test(path)) {
    const gift = { birth: today, sex: '모름', city: '서울', kind: '털옷', size: 70, from: 0 };
    try {
      const answers = await answersSoon();
      const before = await loadBefore(answers.week);
      // 답변은 주 1회 바뀌어서 12시간 저장한다. 지난주 답변이 빠졌으면 10분 뒤 다시 받아 본다.
      return respond(homePage({ ...page, gift, answers: { ...answers, before } }), 200, before ? 'public, max-age=300, s-maxage=43200, stale-while-revalidate=604800' : 'public, max-age=0, s-maxage=600');
    } catch (error) {
      console.error(error);
      return respond(homePage({ ...page, gift, answers: null, slow: error.slow }), 200, error.slow ? 'no-store' : 'public, max-age=0, s-maxage=60');
    }
  }
  if (/^\/?year\/?$/.test(path)) {
    const answers = await answersSoon().catch((error) => (console.error(error), null));
    return respond(yearPage({ ...page, answers }), 200, answers ? 'public, max-age=300, s-maxage=43200, stale-while-revalidate=604800' : 'public, max-age=0, s-maxage=60');
  }
  const month = Number(path.match(/^\/?born\/([1-9]|1[0-2])\/?$/)?.[1]);
  if (month) {
    const at = (year) => `${year}-${String(month).padStart(2, '0')}-15`;
    const year = Number(today.slice(0, 4));
    return respond(bornPage({ ...page, month, birth: at(year) >= today ? at(year) : at(year + 1) }), 200, 'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800');
  }
  if (/^\/?sitemap\.xml$/.test(path)) {
    const brands = await loadAnswers().then((r) => r.brands, () => []);
    const paths = ['/', '/year', ...Array.from({ length: 12 }, (_, i) => `/born/${i + 1}`), ...brands.map((b) => `/brand/${encodeURIComponent(b.name)}`)];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${origin}${p}</loc></url>`).join('')}</urlset>`;
    return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': `public, max-age=300, s-maxage=${brands.length ? 43200 : 60}` } });
  }
  const named = path.match(/^\/?brand\/([^/]+)\/?$/)?.[1];
  if (named) {
    try {
      const answers = await answersSoon();
      const brand = answers.brands.find((b) => b.name === named || encodeURIComponent(b.name) === named);
      if (brand) return respond(brandPage({ ...page, brand, answers }), 200, 'public, max-age=300, s-maxage=43200, stale-while-revalidate=604800');
    } catch (error) {
      console.error(error);
      if (error.slow) return respond(messagePage({ ...page, slow: true, title: 'AI 답변을 불러오는 중이에요', text: 'GenRank.com의 답이 늦어지고 있어요. 잠시 뒤 저절로 다시 열려요.' }), 503, 'no-store');
      return respond(messagePage({ ...page, title: 'AI 답변을 불러오지 못했어요', text: '1분 뒤 새로 고치면 다시 나와요.' }), 503, 'public, max-age=0, s-maxage=60');
    }
  }
  return respond(messagePage({ ...page, title: '없는 주소예요', text: '아기 옷이 맞는 때는 첫 화면에서 볼 수 있어요.' }), 404, 'public, max-age=0, s-maxage=3600');
}

// 주소가 열리는지만 보는 검사 도구와 검색 로봇은 HEAD로 요청한다.
export async function HEAD(request) {
  const { status, headers } = await GET(request);
  return new Response(null, { status, headers });
}
