import test from 'node:test';
import assert from 'node:assert/strict';
import { adviceOf } from '../lib/advice.js';
import { groupByBrand } from '../lib/answers.js';

const said = (text) => adviceOf(text).size?.said ?? null;

test('권하는 크기만 읽고 말리는 크기는 읽지 않는다', () => {
  assert.equal(said('출산 직후라면 신생아용(50~60호)보다 75~80호(6~12개월용)를 선물하는 것이 좋습니다.'), '75~80호');
  assert.equal(said('0~3개월용 딱 맞는 옷보다는 6개월~12개월 옷을 고르는 게 좋아요.'), '6개월~12개월용');
  assert.equal(said('70~75 사이즈는 너무 금방 지나가므로 80 사이즈로 선물하는 것이 실용적입니다.'), '80 사이즈');
  assert.equal(said('0~24개월까지 사이즈가 세분화되어 있어 선물하기 좋습니다.'), null);
  assert.equal(said('현재 월령보다 한 단계 큰 사이즈를 고르는 편이 좋아요.'), '더 큰 사이즈');
  assert.equal(said('밍크뮤가 인기예요.'), null);
});

test('계절을 말했는지 읽는다', () => {
  assert.equal(adviceOf('계절에 맞는지 확인하세요.').season, true);
  assert.equal(adviceOf('부드러운 면이 좋아요.').season, false);
});

test('한 브랜드의 여러 이름을 하나로 묶는다', () => {
  const groups = groupByBrand([
    { model_id: 'a', response_text: '', entities: [{ id: '1', name: '압소바' }] },
    { model_id: 'b', response_text: '', entities: [{ id: '2', name: '압소바 (Absoba)' }] },
    { model_id: 'c', response_text: '압소바가 좋아요.', entities: [] },
  ]);
  assert.deepEqual(groups.map((g) => [g.name, g.ais.length]), [['압소바', 3]]);
});
