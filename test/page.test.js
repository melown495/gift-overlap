import test from 'node:test';
import assert from 'node:assert/strict';
import { GET, HEAD } from '../api/page.js';

const answers = ['a', 'b', 'c'].map((id) => ({ id, name: `AI ${id}`, text: '정관장을 추천해요.', sources: [] }));
const data = { question: '질문', week: '2026-12-20', historyWeeks: 9, groups: [{ name: '정관장', slug: '정관장', ais: ['a', 'b', 'c'], weeks: 9, recent: null }], answers };

async function open(path, reply = () => Response.json(data)) {
  const { fetch } = globalThis;
  const { error } = console;
  globalThis.fetch = async (url) => reply(String(url));
  console.error = () => {};
  try {
    const response = await GET({ url: `http://localhost${path}` });
    return { status: response.status, headers: response.headers, body: await response.text() };
  } finally {
    globalThis.fetch = fetch;
    console.error = error;
  }
}

test('첫 HTML에 뺀 이름, 측정 주, 출처가 들어 있다', async () => {
  const { status, body } = await open('/parents');
  assert.equal(status, 200);
  assert.match(body, /<s>정관장<\/s>/);
  assert.match(body, /2026년 12월 20일 주 측정/);
  assert.match(body, /출처: <a href="https:\/\/www\.genrank\.com\/ko-kr\/q\/products-best-general-2">/);
});

test('사용자가 넣은 말은 태그로 읽히지 않는다', async () => {
  const { body } = await open(`/parents/${encodeURIComponent('<img src=x onerror=1>"')}`);
  assert.doesNotMatch(body, /<img/);
  assert.match(body, /&lt;img/);
});

test('Vercel이 넘긴 path로도 같은 화면을 연다', async () => {
  const { body } = await open(`/api/page?path=${encodeURIComponent('parents/정관장')}`);
  assert.match(body, /AI 3곳 중 3곳이 ‘정관장’/);
});

test('검색은 선물 주소로 옮기고, 없는 주소는 404, 데이터 오류는 저장하지 않는다', async () => {
  assert.equal((await open(`/parents?gift=${encodeURIComponent('홍삼')}`)).headers.get('location'), `/parents/${encodeURIComponent('홍삼')}`);
  assert.equal((await open('/constructor')).status, 404);
  assert.equal((await open('/%E0%A4%A')).status, 404);
  const failed = await open('/parents', () => new Response('', { status: 502 }));
  assert.equal(failed.status, 502);
  assert.equal(failed.headers.get('cache-control'), 'no-store');
});

test('첫 화면은 데이터를 못 불러와도 상황을 고를 수 있다', async () => {
  const { status, body } = await open('/', () => new Response('', { status: 429 }));
  assert.equal(status, 200);
  assert.match(body, /href="\/whisky"/);
  assert.match(body, /불러오지 못했어요/);
  assert.match(body, /genrank\.com\/ko-kr\/q\/plants-best-general-2/);
});

test('HEAD 요청에도 주소가 열린다고 답한다', async () => {
  const response = await HEAD({ url: 'http://localhost/constructor' });
  assert.equal(response.status, 404);
  assert.equal(await response.text(), '');
});

test('첫 화면에 AI 한 곳만 꺼낸 선물을 그 질문의 출처와 함께 보여 준다', async () => {
  const entities = [{ id: 'e', name: '에트로', slug: '에트로' }];
  const result = {
    question: { slug: 'fashion-accessories-best-scarf-2' }, week_start: '2026-12-20', entities,
    responses: [{ model_id: 'serpapi/naver-ai-mode', status: 'ok', entities, response_text: '에트로' }],
    cells_4w: { cells: [{ entity_id: 'e', model_id: 'serpapi/naver-ai-mode', mentions: 4, trials: 4 }] },
  };
  const { body } = await open('/', () => Response.json({ results: [result] }));
  assert.match(body, /네이버 AI탭만 최근 4번 중 4번 꺼냈어요/);
});

test('제목의 조사가 상황 이름의 받침에 맞다', async () => {
  assert.match((await open('/children/정관장')).body, /어린이날 장난감으로 겹칠까/);
  assert.match((await open('/parents/정관장')).body, /부모님 선물로 겹칠까/);
});

test('보내 준 선물은 덜 겹치면 고른 채로 열고, 겹치면 다른 후보를 권한다', async () => {
  const less = { ...data, groups: [...data.groups, { name: '투미', slug: '투미', ais: ['a'], weeks: null, recent: null }] };
  const kept = (await open('/parents/투미', () => Response.json(less))).body;
  assert.match(kept, /value="투미" checked/);
  assert.doesNotMatch(kept, /투미 말고/);
  const crowded = (await open('/parents/정관장', () => Response.json(less))).body;
  assert.doesNotMatch(crowded, /name="pick" value="정관장"/);
});

test('이미 드린 선물을 주소로 받아 후보에서 빼고 알려 준다', async () => {
  const texts = ['발란스핏은 온열 기능이 있는 안마기라 허리가 뻐근한 분께 좋습니다.', '스케쳐스는 발이 편한 워킹화라 산책을 즐기는 분께 좋습니다.', '정관장을 추천해요.'];
  const reply = () => Response.json({ ...data, groups: [{ name: '발란스핏', ais: ['a'], recent: null }, { name: '스케쳐스', ais: ['b'], recent: null }], answers: answers.map((a, i) => ({ ...a, text: texts[i] })) });
  const picks = (body) => [...body.matchAll(/name="pick" value="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(picks((await open('/parents', reply)).body), ['발란스핏', '스케쳐스']);
  const { body } = await open(`/parents?not=${encodeURIComponent('안마기, 없는이름')}`, reply);
  assert.deepEqual(picks(body), ['스케쳐스']);
  assert.match(body, /빠진 후보: <s>발란스핏<\/s>/);
  assert.match((await open(`/parents?not=${encodeURIComponent('없는이름')}`, reply)).body, /원래 후보에 없어서/);
  assert.match((await open(`/parents?not=${encodeURIComponent('안마기,스케쳐스')}`, reply)).body, /남은 후보가 없어요/);
  assert.doesNotMatch((await open(`/parents?not=${encodeURIComponent('"><img src=x>')}`, reply)).body, /<img/);
});
