import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../api/gift.js';

const answer = (id, extra) => ({
  model_id: id,
  status: 'ok',
  response_text: '정관장을 추천해요.',
  entities: [{ id: 'a', name: '정관장' }],
  citations: [{ domain: 'example.com' }],
  ...extra,
});
const results = (...responses) => ({ question: { text: '질문' }, week_start: '2026-12-20', models: [], responses });

async function call(resultBody, historyBody = { entities: [], points: [] }) {
  const { fetch } = globalThis;
  const { error } = console;
  globalThis.fetch = async (url) => Response.json(url.includes('/history') ? historyBody : resultBody);
  console.error = () => {};
  try {
    const response = await GET({ url: '/api/gift?scene=parents' });
    return { status: response.status, cache: response.headers.get('cache-control'), body: await response.json() };
  } finally {
    globalThis.fetch = fetch;
    console.error = error;
  }
}

test('답한 AI가 없으면 오류로 알리고 저장하지 않는다', async () => {
  const { status, cache } = await call(results(answer('openai/x', { status: 'error' })));
  assert.equal(status, 502);
  assert.equal(cache, 'no-store');
});

test('출처·이름·주별 기록이 비어도 나머지 결과는 보여 준다', async () => {
  const { status, body } = await call(results(answer('openai/x', { citations: null }), answer('google/y', { entities: null })), { points: null });
  assert.equal(status, 200);
  assert.equal(body.answers.length, 2);
  assert.equal(body.historyWeeks, 0);
  assert.equal(body.groups[0].ais.length, 1);
});
