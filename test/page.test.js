import test from 'node:test';
import assert from 'node:assert/strict';
import { GET, HEAD } from '../api/page.js';

const answer = (id, text, extra) => ({ model_id: id, status: 'ok', response_text: text, entities: [{ id: 'e', name: '밍크뮤' }], ...extra });
const result = {
  question: { text: '아기 옷 선물하기 좋은 브랜드 뭐 있어?' }, week_start: '2026-12-27', entities: [{ id: 'e', name: '밍크뮤', slug: 'm' }], models: [],
  responses: [
    answer('openai/x', '밍크뮤: 부드러운 소재라 갓난아기에게 입히기 편해요.\n사이즈는 6~12개월용이 오래 입히기 편해요. 계절도 확인하세요.'),
    answer('google/y', '한 단계 큰 사이즈가 좋아요 <img src=x>.', { entities: null }),
    answer('anthropic/z', null, { status: 'error' }),
  ],
};

async function open(path, reply = () => Response.json(result)) {
  const { fetch } = globalThis;
  const { error } = console;
  globalThis.fetch = async (url) => reply(String(url));
  console.error = () => {};
  try {
    const response = await GET({ url: `http://localhost${path}` });
    return { status: response.status, cache: response.headers.get('cache-control'), body: await response.text() };
  } finally {
    globalThis.fetch = fetch;
    console.error = error;
  }
}

test('첫 HTML에 결과, AI 조언, 측정 주, 출처가 들어 있다', async () => {
  const { status, body } = await open('/');
  assert.equal(status, 200);
  assert.match(body, /\d0 사이즈가 맞는 \d+일 중 추운 날은 \d+일/);
  assert.match(body, /AI 2곳 중 2곳이 크기를, 1곳이 계절을/);
  assert.match(body, /<h3>ChatGPT<\/h3>/);
  assert.match(body, /2026년 12월 27일 주 측정/);
  assert.match(body, /genrank\.com\/ko-kr\/q\/baby-clothing-best-baby-gift/);
});

test('답변에 든 태그는 글자로만 나온다', async () => {
  const { body } = await open('/');
  assert.doesNotMatch(body, /<img src=x>/);
  assert.match(body, /&lt;img src=x/);
});

test('GenRank.com이 답하지 않아도 옷이 맞는 때는 보여 주고 짧게만 저장한다', async () => {
  for (const reply of [() => new Response('', { status: 429 }), () => Response.json({ ...result, responses: [] })]) {
    const { status, body, cache } = await open('/', reply);
    assert.equal(status, 200);
    assert.match(body, /70 사이즈가 맞는/);
    assert.match(body, /불러오지 못했어요/);
    assert.match(cache, /s-maxage=60$/);
  }
});

test('브랜드 주소는 AI가 한 말을 보여 주고, 답변에 없는 이름은 404', async () => {
  const { status, body } = await open(`/brand/${encodeURIComponent('밍크뮤')}`);
  assert.equal(status, 200);
  assert.match(body, /<h1>밍크뮤<\/h1>/);
  assert.match(body, /부드러운 소재라/);
  assert.equal((await open('/brand/x')).status, 404);
  assert.equal((await open('/brand/x', () => new Response('', { status: 429 }))).status, 503);
});

test('크기를 권한 AI가 없는 주에도 화면이 나온다', async () => {
  const { body } = await open('/', () => Response.json({ ...result, responses: [answer('openai/x', '글쎄요.')] }));
  assert.match(body, /크기를 권한 곳이 없어요/);
  assert.match(body, /<h2 tabindex="-1">70 사이즈가 맞는 \d+일 중/);
});

test('태어난 달 주소 12개는 저마다 다른 표를 보여 주고 GenRank.com을 부르지 않는다', async () => {
  const pages = await Promise.all(Array.from({ length: 12 }, (_, i) => open(`/born/${i + 1}`, () => assert.fail('불렀다'))));
  assert.ok(pages.every((p) => p.status === 200));
  assert.equal(new Set(pages.map((p) => p.body.match(/<table>.*<\/table>/s)[0])).size, 12);
  assert.match((await open(`/api/page?path=${encodeURIComponent('born/3')}`)).body, /3월에 태어난 아기/);
});

test('없는 주소는 404', async () => {
  for (const path of ['/born/13', '/born/0', '/constructor', '/%E0%A4%A']) assert.equal((await open(path)).status, 404, path);
  const head = await HEAD({ url: 'http://localhost/x' });
  assert.equal(head.status, 404);
  assert.equal(await head.text(), '');
});

test('사이트맵에 태어난 달과 이번 주 브랜드 주소가 있다', async () => {
  const { status, body } = await open('/sitemap.xml');
  assert.equal(status, 200);
  assert.match(body, /\/born\/12<\/loc>/);
  assert.ok(body.includes(`/brand/${encodeURIComponent('밍크뮤')}</loc>`));
  assert.match((await open('/sitemap.xml', () => new Response('', { status: 500 }))).body, /\/born\/12<\/loc>/);
});

test('두 브랜드를 묶어 말한 까닭도 양쪽에 남고, 함께 말한 이름을 밝힌다', async () => {
  const both = { ...result, responses: [answer('openai/x', '밍크뮤·압소바 — 백화점에서 선물세트를 고르기 편해서 직접 보고 전하고 싶을 때 좋아요.', { entities: [{ id: 'e', name: '밍크뮤' }, { id: 'f', name: '압소바' }] })] };
  for (const [name, other] of [['밍크뮤', '압소바'], ['압소바', '밍크뮤']]) {
    const { status, body } = await open(`/brand/${encodeURIComponent(name)}`, () => Response.json(both));
    assert.equal(status, 200);
    assert.ok(body.includes(`함께 묶어 말한 브랜드: ${other}`));
  }
});

test('답변과 브랜드마다 GenRank.com의 그 페이지로 잇고, 지난주 말과 견준다', async () => {
  const last = { ...result, week_start: '2026-12-20', responses: [answer('google/y', '80 사이즈로 선물하는 것이 좋아요.', { entities: null })] };
  const { body } = await open('/', (url) => Response.json(url.includes('week=2026-12-20') ? last : result));
  assert.match(body, /ko-kr\/e\/m">GenRank\.com에서 밍크뮤 보기/);
  assert.match(body, /GenRank\.com에서 ChatGPT 답변 보기/);
  assert.match(body, /<strong>Gemini<\/strong> <span>“80 사이즈”<\/span>.*“한 단계 큰”/);
});

test('지난주 답변을 못 받아도 이번 주 화면은 나온다', async () => {
  const { status, body } = await open('/', (url) => (url.includes('week=') ? new Response('', { status: 500 }) : Response.json(result)));
  assert.equal(status, 200);
  assert.match(body, /GenRank\.com에서 ChatGPT 답변 보기/);
  assert.doesNotMatch(body, /지난주와 달라진/);
});

test('지난주 답변은 첫 화면에서만 부른다', async () => {
  for (const path of ['/year', '/sitemap.xml', `/brand/${encodeURIComponent('밍크뮤')}`]) {
    const urls = [];
    await open(path, (url) => { urls.push(url); return Response.json(result); });
    assert.equal(urls.length, 1, path);
  }
});

test('답변이 늦으면 먼저 화면을 보내고, 다시 부르면 받던 답변을 이어 쓴다', async () => {
  let calls = 0;
  const reply = async () => { calls++; await new Promise((r) => { setTimeout(r, 4000); }); return Response.json(result); };
  const first = await open('/', reply);
  assert.match(first.body, /data-slow/);
  assert.equal(first.cache, 'no-store');
  await new Promise((r) => { setTimeout(r, 700); });
  assert.doesNotMatch((await open('/', () => assert.fail('다시 불렀다'))).body, /data-slow/);
  assert.equal(calls, 1);
});

test('365코 달력 주소는 답변이 없어도 열린다', async () => {
  assert.match((await open('/year')).body, /추운 날 하루도\n못 입는/);
  const { status, body } = await open('/year', () => new Response('', { status: 500 }));
  assert.equal(status, 200);
  assert.equal(body.match(/role="img"/g).length, 3);
});
