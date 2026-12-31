import test from 'node:test';
import assert from 'node:assert/strict';
import { count } from '../lib/fit.js';
import { spot, stitchAt, stitchOf, yearOf, yearWords } from '../lib/year.js';

const advice = [{ name: 'A', said: '한 치수 큰', type: 'bigger' }, { name: 'B', said: '75~80호', type: 'size', from: 75, to: 80 }];

test('달력의 날수는 하루씩 센 값과 같다', () => {
  for (const kind of ['털옷', '긴팔', '반팔']) {
    const { sizes } = yearOf({ sex: '여아', city: '제주', kind });
    for (const s of sizes) for (const b of ['2027-01-01', '2027-02-28', '2027-07-15', '2027-12-31']) {
      assert.equal(s.good[stitchOf(b)], count({ birth: b, sex: '여아', city: '제주', kind, size: s.size }).good, `${kind} ${s.size} ${b}`);
    }
  }
});

test('AI가 말한 크기 가운데 못 입는 생일이 가장 많은 것을 먼저 보여 준다', () => {
  const year = yearOf({ sex: '모름', city: '서울', kind: '털옷' }, advice);
  const [s60, , s80] = year.sizes;
  assert.equal(year.worst, 60);
  assert.equal(s60.none, s60.good.filter((g) => g === 0).length);
  assert.ok(s60.none > 0 && s80.none === 0 && year.missed > 0);
  assert.equal(yearWords(year, 60, '털옷').title, `“한 치수 큰”, AI 말대로\n60을 사면 추운 날 하루도\n못 입는 생일이 ${s60.none}일이에요`);
});

test('누른 코와 그린 코의 생일이 같고, 없는 날은 없다', () => {
  for (const b of [0, 58, 200, 364]) assert.equal(stitchAt(spot(b)[0] + 5, spot(b)[1] + 5), b);
  assert.equal(stitchAt(spot(31)[0] + 5, spot(0)[1] + 30 * 13 + 5), null); // 2월 31일
  assert.equal(stitchOf('2028-02-29'), 58);
});
