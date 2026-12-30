import test from 'node:test';
import assert from 'node:assert/strict';
import { googleUrl, icsText } from '../lib/calendar.js';

const event = { day: '2027-12-31', title: '털옷 80 사이즈 꺼낼 때', details: '첫 줄\n쉼표, 있음' };

test('하루짜리 일정으로 담고 해가 바뀌어도 맞다', () => {
  assert.match(googleUrl(event), /dates=20271231%2F20280101/);
  const ics = icsText(event);
  assert.match(ics, /DTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101/);
  assert.match(ics, /DESCRIPTION:첫 줄\\n쉼표\\, 있음/);
});
