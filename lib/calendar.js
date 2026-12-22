const DAY = 86400000;
const compact = (date) => date.replaceAll('-', '');
const nextDay = (date) => new Date(Date.parse(date) + DAY).toISOString().slice(0, 10);

// 선물할 날 일주일 전에 주문한다. 일주일이 안 남았으면 오늘 주문한다. 날짜는 모두 "2027-05-05" 꼴이다.
export function orderDay(giftDay, today) {
  const week = new Date(Date.parse(giftDay) - 7 * DAY).toISOString().slice(0, 10);
  return week > today ? week : today;
}

export function calendarEvent({ gift, scene, giftDay, today, url }) {
  return {
    day: orderDay(giftDay, today),
    title: `${scene} 주문: ${gift}`,
    details: `선물할 날: ${giftDay}\n주문하기 전에 이번 주에도 안 겹치는지 다시 보기: ${url}`,
  };
}

export const googleUrl = ({ day, title, details }) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, details, dates: `${compact(day)}/${compact(nextDay(day))}` })}`;

const escape = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');

export const icsText = ({ day, title, details }) =>
  [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//gift-overlap//KO', 'BEGIN:VEVENT',
    `UID:${compact(day)}-${encodeURIComponent(title)}@gift-overlap`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${compact(day)}`, `DTEND;VALUE=DATE:${compact(nextDay(day))}`,
    `SUMMARY:${escape(title)}`, `DESCRIPTION:${escape(details)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT9H', `DESCRIPTION:${escape(title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
