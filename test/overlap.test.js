import test from 'node:test';
import assert from 'node:assert/strict';
import { brandName, findGift, groupByBrand, level, quote, rareNames } from '../lib/overlap.js';

const response = (model_id, ...names) => ({ model_id, entities: names.map((name) => ({ id: name, name })) });
const responses = [
  response('serpapi/naver-ai-mode', '정관장 (KGC인삼공사 브랜드)', '정관장 에브리타임'),
  response('serpapi/naver-ai-overview', '정관장', 'Gucci'),
];
const data = {
  groups: groupByBrand(responses),
  answers: [
    { id: 'serpapi/naver-ai-mode', text: '- **정관장**: 홍삼이 대표적입니다.' },
    { id: 'serpapi/naver-ai-overview', text: '정관장과 구찌를 많이 찾습니다. 홍삼 세트도 있습니다.' },
  ],
};

test('이름이 달라도 같은 브랜드로 묶고, 네이버의 두 서비스는 따로 센다', () => {
  assert.equal(brandName('정관장 에브리타임'), '정관장');
  assert.equal(data.groups[0].name, '정관장');
  assert.equal(data.groups[0].ais.length, 2);
});

test('단어 중간이나 다른 영어 단어에 걸린 말은 묶지 않는다', () => {
  assert.equal(brandName('조니워커 블랙 라벨'), brandName('조니 워커 블루 라벨'));
  assert.equal(brandName('Hermès'), '에르메스');
  assert.equal(brandName('프렌즈 (레고)'), '레고');
  assert.equal(brandName('프린트 베이커리'), '프린트 베이커리');
  assert.equal(brandName('Oasis'), 'Oasis');
  assert.equal(brandName('유니클로'), '유니클로');
});

test('브랜드는 묶은 이름으로, 품목은 답변 원문으로 찾는다', () => {
  assert.deepEqual(findGift('정관장 홍삼정', data), { name: '정관장', kind: 'brand', ais: data.groups[0].ais, weeks: null });
  assert.equal(findGift('홍 삼', data).ais.length, 2);
  assert.equal(findGift('홍 삼', data).kind, 'word');
  assert.equal(findGift('낚싯대', data).ais.length, 0);
  assert.equal(findGift('홍', data), null);
});

test('판정은 답한 AI 수에 대한 비율로 한다', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => level(n, 6)), ['none', 'low', 'low', 'advisory', 'advisory', 'warning', 'warning']);
  assert.equal(level(2, 2), 'warning');
});

test('질문에 이미 들어 있는 말과 글자가 없는 입력은 판정하지 않는다', () => {
  const asked = { ...data, question: '부모님 선물로 인기 있는 홍삼 추천해 줘' };
  assert.equal(findGift('홍삼', asked), null);
  assert.equal(findGift('🎁🎁', asked), null);
  assert.equal(findGift('정관장', asked).ais.length, 2);
});

test('전각 문자와 풀어쓴 한글도 같은 이름으로 본다', () => {
  assert.equal(brandName('ＧＵＣＣＩ'), '구찌');
  assert.equal(brandName('정관장'.normalize('NFD')), '정관장');
});

test('답변 문장에서 서식을 벗기고 인용한다', () => {
  assert.equal(quote(data.answers[0].text, '정관장'), '정관장: 홍삼이 대표적입니다.');
  assert.equal(quote('선물로는 [강조 표시 시작] 정관장[1] [3]', '정관장'), '선물로는 정관장');
  assert.equal(quote('[**정관장**](https://example.com)을 추천해요.', '정관장'), '정관장을 추천해요.');
  assert.equal(quote('다른 이야기', '정관장'), null);
});

test('덜 나온 이름은 다른 답변 원문에 있으면 뺀다', () => {
  assert.deepEqual(rareNames(data).map((g) => g.name), ['구찌']);
  const mentioned = { ...data, answers: data.answers.map((a) => ({ ...a, text: `${a.text} 구찌` })) };
  assert.equal(rareNames(mentioned).length, 0);
});

test('주별 기록은 언급된 주만 센다', () => {
  const history = {
    entities: [{ id: 'a', name: '정관장' }],
    points: [
      { week_start: '2026-12-13', entity_id: 'a', mentioned: true },
      { week_start: '2026-12-20', entity_id: 'a', mentioned: true },
      { week_start: '2026-12-20', entity_id: 'a', mentioned: true },
      { week_start: '2026-12-06', entity_id: 'a', mentioned: false },
    ],
  };
  assert.equal(groupByBrand(responses, history)[0].weeks, 2);
});
