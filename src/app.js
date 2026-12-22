import '@fontsource/black-han-sans';
import '@fontsource-variable/noto-sans-kr';
import './style.css';
import { calendarEvent, googleUrl, icsText } from '../lib/calendar.js';

const form = document.getElementById('picker');
const $ = (id) => document.getElementById(id);

// 다음 화면이 늦으면 불러오는 중이라고 알린다. 뒤로 가기로 돌아오면 지운다.
let slow;
const wait = () => {
  clearTimeout(slow);
  slow = setTimeout(() => { $('loading').textContent = '이번 주 답변을 불러오는 중이에요…'; }, 300);
};
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="/"]');
  if (link && !link.target && !event.defaultPrevented && !(event.ctrlKey || event.metaKey || event.shiftKey)) wait();
});
document.querySelectorAll('.check, #given').forEach((el) => el.addEventListener('submit', wait));
addEventListener('pageshow', () => { clearTimeout(slow); $('loading').textContent = ''; });

const korean = (day) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일`;

if (form) {
  const now = new Date();
  const today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const day = $('day');
  day.min = today;
  // 어린이날처럼 날짜가 정해진 선물은 다음에 올 그날을 넣어 둔다.
  if (form.dataset.day) {
    const year = Number(today.slice(0, 4));
    const coming = `${year}-${form.dataset.day}`;
    day.value = coming >= today ? coming : `${year + 1}-${form.dataset.day}`;
  }

  const picked = () => new FormData(form).get('pick');

  const update = () => {
    const gift = picked();
    $('chosen').textContent = gift;
    $('shop').href = `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(gift)}`;
    const ready = day.value !== '' && day.validity.valid;
    $('google').hidden = $('ics').hidden = !ready;
    if (!ready) {
      $('plan').textContent = day.validity.rangeUnderflow ? '지난 날짜예요. 오늘이나 그 뒤로 골라 주세요.' : '날짜를 고르면 주문할 날을 잡아 드려요.';
      return;
    }
    const event = calendarEvent({ gift, scene: form.dataset.scene, giftDay: day.value, today, url: `${location.origin}/${form.dataset.id}/${encodeURIComponent(gift)}${form.dataset.not && `?not=${encodeURIComponent(form.dataset.not)}`}` });
    $('plan').textContent = event.day === today
      ? '일주일이 안 남았어요. 오늘 주문하는 일정으로 담아요.'
      : `${korean(event.day)}에 주문하는 일정으로 담아요. 그날 다시 열면 그 주 답변으로 겹치는지 볼 수 있어요.`;
    $('google').href = googleUrl(event);
    $('ics').href = `data:text/calendar;charset=utf-8,${encodeURIComponent(icsText(event))}`;
  };
  form.addEventListener('change', update);
  // 엔터로 폼이 제출되어 화면이 새로 열리지 않게 한다.
  form.addEventListener('submit', (event) => event.preventDefault());
  update();

  $('share').addEventListener('click', async () => {
    const gift = picked();
    const text = `${form.dataset.scene}, ${gift} 어때요? AI가 다들 추천하는 이름은 빼고 골랐어요. (출처: GenRank.com)`;
    const url = `${location.origin}/${form.dataset.id}/${encodeURIComponent(gift)}`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        $('shared').textContent = '복사했어요. 원하는 곳에 붙여 넣으세요.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') $('shared').textContent = '보내지 못했어요. 주소창의 주소를 복사해 주세요.';
    }
  });
}
