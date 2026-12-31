import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, LAST, SIZES, TEMP, bestSize, count, dateAt, heightAt, moment, sizeOf, suits, tempAt } from '../lib/fit.js';
import { verdict } from '../lib/words.js';

const gift = { birth: '2026-12-30', sex: '남아', city: '서울', kind: '털옷', size: 70, from: 0 };

test('키는 표의 값과 같고 표 사이는 이어진다', () => {
  assert.equal(heightAt(0, '남아'), 49.9);
  assert.ok(Math.abs(heightAt(6 * 30.4375, '남아') - 67.6) < 0.01);
  assert.ok(Math.abs(heightAt(6 * 30.4375, '여아') - 65.7) < 0.01);
});

test('기온은 달 가운데에서 그 달 평년값이다', () => {
  assert.ok(Math.abs(tempAt(new Date('2027-08-16'), '서울') - 26.1) < 0.2);
  assert.ok(Math.abs(tempAt(new Date('2027-01-16'), '서울') + 1.9) < 0.2);
  for (const [city, list] of Object.entries(TEMP)) assert.equal(list.length, 12, city);
});

test('어떤 날이든 입기 좋은 옷은 꼭 하나다', () => {
  for (let t = -20; t <= 40; t += 0.5) assert.equal(Object.values(KINDS).filter((k) => t >= k.min && t < k.max).length, 1);
});

test('세 사이즈 모두 자료가 끝나기 전에 작아진다', () => {
  for (const sex of ['모름', '남아', '여아']) for (const size of SIZES) assert.ok(count({ ...gift, sex, size }).end < LAST);
});

test('12월 말에 태어난 아기의 털옷 70은 여름을 끼고, 80이 더 오래간다', () => {
  const c = count(gift);
  assert.ok(c.good < c.all / 3);
  assert.equal(bestSize(gift).size, 80);
  const v = verdict(gift, [{ name: 'A', type: 'bigger' }, { name: 'B', type: 'months', from: 6, to: 12 }]);
  assert.match(v.title, /^AI 말은 60과 80으로 갈려요.\n80이 추운 날 \d+일/);
  assert.match(v.text, /^2027년 5월 \d+일쯤부터 12월/);
  assert.match(verdict({ ...gift, size: 80 }).text, /^2027년 12월 \d+일쯤부터 2028년/);
});

test('추천 사이즈는 입기 좋은 날에, 아니면 가장 안 맞는 날에 멈춘다', () => {
  assert.equal(dateAt(gift.birth, moment(gift)).getUTCMonth(), 7);
  const best = { ...gift, size: 80 };
  assert.ok(suits('털옷', tempAt(dateAt(gift.birth, moment(best)), '서울')));
  assert.equal(moment({ ...gift, size: 60, from: 400 }), 400);
});

test('이미 자란 아기는 선물하는 날부터만 센다', () => {
  const late = { ...gift, from: 400 };
  assert.equal(count({ ...late, size: 60 }).all, 0);
  assert.match(verdict({ ...late, size: 60 }).title, /벌써 작아요/);
  assert.equal(count({ ...late, size: 80 }).start, 400);
});

test('AI가 말한 크기를 사이즈로 옮긴다', () => {
  assert.equal(sizeOf({ type: 'size', from: 75, to: 80 }, gift), 80);
  assert.equal(sizeOf({ type: 'months', from: 6, to: 12 }, gift), 80);
  for (const sex of ['모름', '남아', '여아']) assert.deepEqual([[0, 3], [3, 6], [6, 12]].map(([from, to]) => sizeOf({ type: 'months', from, to }, { sex })), [60, 70, 80]);
  assert.equal(sizeOf({ type: 'bigger' }, gift), 60);
  assert.equal(sizeOf({ type: 'bigger' }, { ...gift, from: 300 }), 80);
  assert.equal(sizeOf({ type: 'bigger' }, { ...gift, from: 480 }), null);
  assert.equal(sizeOf({ type: 'size', from: 90, to: 90 }, gift), null);
});

test('잰 키가 평균보다 크면 더 일찍 맞는다', () => {
  assert.ok(count({ ...gift, plus: 3 }).start < count(gift).start);
});

test('크기가 갈려도 날수가 같으면 같다고 말한다', () => {
  const tie = { birth: '2027-04-03', sex: '모름', city: '춘천', kind: '반팔', size: 60, from: 0 };
  const v = verdict(tie, [{ name: 'A', type: 'size', to: 60 }, { name: 'B', type: 'size', to: 80 }]);
  assert.equal(/어느 쪽이든/.test(v.title), v.sizes[0].good === v.sizes[2].good);
});
