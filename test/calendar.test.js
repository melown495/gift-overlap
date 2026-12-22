import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarEvent, googleUrl, icsText, orderDay } from '../lib/calendar.js';

test('선물할 날 일주일 전에 주문하고, 일주일이 안 남았으면 오늘 주문한다', () => {
  assert.equal(orderDay('2027-05-05', '2026-12-22'), '2027-04-28');
  assert.equal(orderDay('2027-01-03', '2026-12-22'), '2026-12-27');
  assert.equal(orderDay('2026-12-25', '2026-12-22'), '2026-12-22');
});

test('일정에 선물 이름, 날짜, 다시 볼 주소가 들어간다', () => {
  const event = calendarEvent({ gift: '참다한, 홍삼', scene: '부모님 선물', giftDay: '2027-01-08', today: '2026-12-22', url: 'https://example.com/parents' });
  assert.equal(new URL(googleUrl(event)).searchParams.get('dates'), '20270101/20270102');
  const ics = icsText(event);
  assert.match(ics, /SUMMARY:부모님 선물 주문: 참다한\\, 홍삼\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270101\r\n/);
  assert.match(ics, /https:\/\/example\.com\/parents/);
});
