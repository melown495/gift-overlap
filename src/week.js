// "2026-12-20" → "2026년 12월 20일 주"
export const weekLabel = (week) => {
  const [year, month, day] = week.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일 주`;
};
