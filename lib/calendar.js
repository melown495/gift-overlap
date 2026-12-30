const DAY = 86400000;
const compact = (date) => date.replaceAll('-', '');
const nextDay = (date) => new Date(Date.parse(date) + DAY).toISOString().slice(0, 10);

// 일정은 { day, title, details }. day는 "2027-05-05" 꼴이다.
export const googleUrl = ({ day, title, details }) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, details, dates: `${compact(day)}/${compact(nextDay(day))}` })}`;

const escape = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');

export const icsText = ({ day, title, details }) =>
  [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//july-wool//KO', 'BEGIN:VEVENT',
    `UID:${compact(day)}-${encodeURIComponent(title)}@july-wool`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${compact(day)}`, `DTEND;VALUE=DATE:${compact(nextDay(day))}`,
    `SUMMARY:${escape(title)}`, `DESCRIPTION:${escape(details)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT9H', `DESCRIPTION:${escape(title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
