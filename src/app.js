import '@fontsource/black-han-sans';
import '@fontsource-variable/noto-sans-kr';
import './style.css';
import { googleUrl, icsText } from '../lib/calendar.js';
import { HEIGHT, KINDS, LAST, SIZES, TEMP, clamp, count, dateAt, daysBetween, heightAt, iso, korean, mix, moment, monthsOld, suits, tempAt } from '../lib/fit.js';
import { shopUrl, shopWords, tryAdvice, verdict } from '../lib/words.js';

const $ = (id) => document.getElementById(id);
const OLDEST = 600; // 이보다 큰 아기는 80 사이즈도 곧 작아진다.
const FARTHEST = 300;

if ($('gift')) start();

function start() {
  const now = new Date();
  const today = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const oldest = iso(dateAt(today, -OLDEST));
  const farthest = iso(dateAt(today, FARTHEST));
  const okBirth = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= oldest && d <= farthest;

  // 고른 값은 주소의 # 뒤에만 둔다. 아기 생일이 서버로 가지 않는다.
  const gift = { birth: today, kind: '털옷', size: 70, sex: '모름', city: '서울', from: 0 };
  const shared = new URLSearchParams(location.hash.slice(1));
  const sent = { birth: shared.get('b'), kind: shared.get('k'), size: Number(shared.get('s')), sex: shared.get('x'), city: shared.get('c') };
  if (okBirth(sent.birth ?? '')) gift.birth = sent.birth;
  if (Object.hasOwn(KINDS, sent.kind ?? '')) gift.kind = sent.kind;
  if (SIZES.includes(sent.size)) gift.size = sent.size;
  if (Object.hasOwn(HEIGHT, sent.sex ?? '')) gift.sex = sent.sex;
  if (Object.hasOwn(TEMP, sent.city ?? '')) gift.city = sent.city;
  const link = () => `${location.origin}/#${new URLSearchParams({ b: gift.birth, k: gift.kind, s: gift.size, x: gift.sex, c: gift.city })}`;

  let day = 0;
  let run = 0;
  const windows = [...document.querySelectorAll('.frame img')];
  const buttons = [...document.querySelectorAll('.btn')];
  const PEAK = [0.5, 3.6, 6.7, 9.7]; // 겨울, 봄, 여름, 가을이 절정인 달
  const STOPS = [[-3, [47, 90, 116]], [12, [54, 106, 74]], [25, [194, 58, 32]]];
  const colour = (t) => {
    const [[a, from], [b, to]] = t < 12 ? STOPS : STOPS.slice(1);
    return `rgb(${from.map((c, i) => Math.round(mix(c, to[i], clamp((t - a) / (b - a)))))})`;
  };
  const place = (d) => `${((d - gift.from) / (LAST - gift.from)) * 100}%`;

  function face(mood) {
    const mouth = { hot: 'M163 285q6 -7 12 0t12 0', cold: 'M163 284l4 -4 4 4 4 -4 4 4 4 -4 4 4', good: 'M164 280q11 13 22 0' }[mood];
    const eyes = mood === 'cold' ? 'M141 249l13 6l-13 6M209 249l-13 6l13 6' : 'M140 256q8 -8 16 0M194 256q8 -8 16 0';
    const cheek = mood === 'cold' ? '#8fb7d6' : '#ee8468';
    const sweat = mood === 'hot' ? '<g fill="#bdeef6" stroke="#4aa3bd" stroke-width="1.5"><path d="M221 216q12 17 0 24q-12 -7 0 -24"/><path d="M127 224q10 14 0 20q-10 -6 0 -20"/></g>' : '';
    return `<g fill="none" stroke="#4a2016" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="${eyes}"/><path d="${mouth}"/><path d="M168 211q6 12 16 6"/></g><ellipse cx="137" cy="276" rx="11" ry="7" fill="${cheek}"/><ellipse cx="213" cy="276" rx="11" ry="7" fill="${cheek}"/>${sweat}`;
  }

  // 옷은 그대로이고 안의 아기만 자란다.
  function draw() {
    const date = dateAt(gift.birth, day);
    const t = tempAt(date, gift.city);
    const h = heightAt(day, gift.sex);
    const gap = h - gift.size;
    const loose = clamp(-(gap + 5) / 15);
    const tight = clamp((gap - 5) / 10);
    const ok = suits(gift.kind, t);
    document.documentElement.style.setProperty('--wall', colour(t));

    // 창밖 계절. 절정인 달에서 멀어지면 사라지고, 겹치는 동안 아래 그림은 다 보인다.
    const m = date.getUTCMonth() + date.getUTCDate() / 31;
    windows.forEach((w, i) => {
      const gone = Math.abs(m - PEAK[i]);
      w.style.opacity = clamp(((i === 3 ? 1.9 : 2) - Math.min(gone, 12 - gone)) / 0.5);
    });

    const s = mix(1, 0.62, loose) + tight * 0.1;
    const out = mix(4, -62, loose) + tight * 30;
    const foot = mix(2, -30, loose) + tight * 26;
    const hand = [56 - out * 0.72, 440 + out * 0.72];
    const short = gift.kind === '반팔';
    const limb = (width, d) => `<path d="${d}" stroke="#f3c3a4" stroke-width="${width}" stroke-linecap="round" fill="none"/>`;
    const arms = short || tight > 0.15 ? limb(short ? 30 * s : 26, `M138 356L${hand}M212 356L${350 - hand[0]} ${hand[1]}`) : '';
    const legs = short || tight > 0.15 ? limb(short ? 46 * s : 38, `M139 480V${548 + foot}M211 480V${548 + foot}`) : '';
    $('skin').innerHTML = `${arms}${legs}<g fill="#f3c3a4"><circle cx="${hand[0]}" cy="${hand[1]}" r="${16 * s}"/><circle cx="${350 - hand[0]}" cy="${hand[1]}" r="${16 * s}"/><ellipse cx="133" cy="${556 + foot}" rx="${26 * s}" ry="${17 * s}"/><ellipse cx="217" cy="${556 + foot}" rx="${26 * s}" ry="${17 * s}"/></g>`;

    const mood = t >= KINDS[gift.kind].max + 3 ? 'hot' : t < KINDS[gift.kind].min - 3 ? 'cold' : 'good';
    const hooded = gift.kind === '털옷';
    const skull = hooded
      ? '<circle cx="175" cy="262" r="60" fill="#f7cdb0"/>'
      : '<circle cx="99" cy="262" r="15" fill="#f0bb9b"/><circle cx="251" cy="262" r="15" fill="#f0bb9b"/><ellipse cx="175" cy="254" rx="77" ry="71" fill="#f7cdb0"/><path d="M175 183q-16 -20 2 -28q15 -5 13 10" fill="none" stroke="#4a2016" stroke-width="5" stroke-linecap="round"/>';
    $('head').innerHTML = `${hooded ? '<ellipse cx="175" cy="260" rx="64" ry="60" fill="#5b3a2a"/>' : ''}<g transform="translate(175 ${mix(262, hooded ? 284 : 296, loose)}) scale(${s}) translate(-175 -262)">${skull}${face(mood)}</g>`;

    const droop = loose * 13;
    $('armL').style.transform = `rotate(${-droop}deg)`;
    $('armR').style.transform = `translateX(-86px) scaleX(-1) rotate(${-droop}deg)`;
    $('body').style.transform = `scale(${1 + tight * 0.05},${1 - loose * 0.05})`;
    buttons.forEach((b, i) => b.classList.toggle('pop', tight > 0.25 + i * 0.22));

    const when = korean(date);
    const c = Math.round(t);
    $('title').textContent = gap < -5 ? `${when},\n아직 옷이 커요` : gap > 5 ? `${when},\n이제 작아졌어요` : ok ? `${when},\n옷도 날씨도 맞아요` : `${when}, 옷이 맞는데\n바깥은 ${c}도예요`;
    const age = monthsOld(day);
    $('now').textContent = `${age ? `${age}개월` : '갓 태어난'} 아기 · 키 ${h.toFixed(1)}cm · 바깥 ${c}도`;
    $('day').value = day;
    $('day').setAttribute('aria-valuetext', `${when}, ${age}개월, 키 ${Math.round(h)}cm, 바깥 ${c}도`);
  }

  function setup() {
    gift.from = Math.max(0, daysBetween(gift.birth, today));
    day = clamp(day, gift.from, LAST);
    $('day').min = gift.from;
    const steps = Array.from({ length: 49 }, (_, i) => `${colour(tempAt(dateAt(gift.birth, gift.from + ((LAST - gift.from) * i) / 48), gift.city))} ${(i / 0.48).toFixed(1)}%`);
    $('heat').style.background = `linear-gradient(90deg,${steps})`;

    const v = verdict(gift);
    $('fit').hidden = !v.now.all;
    if (v.now.all) {
      $('fit').style.left = place(v.now.start);
      $('fit').style.width = `${((v.now.end - v.now.start) / (LAST - gift.from)) * 100}%`;
    }
    $('months').replaceChildren(...Array.from({ length: LAST - gift.from }, (_, i) => gift.from + i).flatMap((d) => {
      const at = dateAt(gift.birth, d);
      const edge = (LAST - gift.from) * 0.03;
      if (at.getUTCDate() !== 1 || at.getUTCMonth() % 3 || d - gift.from < edge || LAST - d < edge) return [];
      const label = Object.assign(document.createElement('span'), { textContent: `${at.getUTCMonth() + 1}월` });
      label.style.left = place(d);
      return [label];
    }));

    const el = (tag, props) => Object.assign(document.createElement(tag), props);
    $('verdict').replaceChildren(el('h2', { textContent: v.title }), el('p', { textContent: v.text }), ...v.swaps.map((swap) => {
      const row = el('div', { className: 'swap' });
      const button = el('button', { type: 'button', textContent: swap.label });
      button.addEventListener('click', () => change(swap.key, swap.value));
      row.append(el('p', { textContent: swap.why }), button);
      return row;
    }));
    const born = gift.birth > today ? '태어날' : '태어난';
    $('who').firstChild.textContent = `${korean(dateAt(gift.birth, 0))}에 ${born} ${{ 모름: '', 남아: '남자 ', 여아: '여자 ' }[gift.sex]}아기 · ${gift.city} `;

    $('birth').value = gift.birth;
    $('city').value = gift.city;
    for (const key of ['kind', 'size', 'sex']) document.querySelector(`input[name=${key}][value="${gift[key]}"]`).checked = true;

    $('shop').href = shopUrl(shopWords(gift.kind, gift.size));
    for (const a of document.querySelectorAll('[data-brand]')) a.href = shopUrl(shopWords(gift.kind, '', a.dataset.brand));
    for (const p of document.querySelectorAll('[data-advice]')) p.querySelector('span').textContent = tryAdvice(JSON.parse(p.dataset.advice), gift).text;

    const first = v.now.firstGood ?? v.now.start;
    $('google').hidden = $('ics').hidden = first === null;
    $('plan').textContent = '';
    if (first !== null) {
      const at = dateAt(gift.birth, first);
      const event = { day: iso(at), title: `${gift.kind} ${gift.size} 사이즈 꺼낼 때`, details: `선물 받은 ${gift.kind}이 이때쯤 맞아요. 키를 재고 입혀 보세요.\n${link()}` };
      $('google').href = googleUrl(event);
      $('ics').href = `data:text/calendar;charset=utf-8,${encodeURIComponent(icsText(event))}`;
      $('plan').textContent = `캘린더에는 ${korean(at)}, 이 옷을 꺼낼 날로 담겨요.`;
    }
    $('shared').textContent = '';
    $('acts').hidden = false;
  }

  function glide(to, ms = 2600) {
    const id = ++run;
    const from = day;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      day = to;
      return draw();
    }
    const began = performance.now();
    const step = (time) => {
      if (id !== run) return;
      const k = clamp((time - began) / ms);
      day = Math.round(mix(from, to, k * k * (3 - 2 * k)));
      draw();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const SUFFIX = { 털옷: '', 긴팔: '-long', 반팔: '-short' };
  function dress() {
    $('body').src = `/wool/body${SUFFIX[gift.kind]}.webp`;
    $('armL').src = $('armR').src = `/wool/arm${SUFFIX[gift.kind]}.webp`;
    $('hood').hidden = gift.kind !== '털옷';
  }

  function change(key, value) {
    gift[key] = value;
    if (key === 'kind') dress();
    setup();
    history.replaceState(null, '', link());
    glide(moment(gift), 1400);
  }

  $('day').addEventListener('input', (event) => {
    run++;
    day = Number(event.target.value);
    draw();
  });
  const form = $('gift');
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('change', ({ target }) => {
    if (target.id === 'city') return change('city', target.value);
    if (target.id !== 'birth') return change(target.name, target.name === 'size' ? Number(target.value) : target.value);
    const ok = okBirth(target.value);
    $('wrong').textContent = ok ? '' : `${korean(new Date(oldest))}(${oldest.slice(0, 4)}년)부터 ${korean(new Date(farthest))}(${farthest.slice(0, 4)}년) 사이의 날짜를 넣어 주세요.`;
    target.setAttribute('aria-invalid', String(!ok));
    if (!ok) return;
    run++;
    gift.birth = target.value;
    day = 0;
    change('birth', target.value);
  });
  document.addEventListener('click', (event) => {
    const tried = event.target.closest('.tried button')?.parentElement;
    if (!tried) return;
    change('size', tryAdvice(JSON.parse(tried.dataset.advice), gift).size);
    $('title').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  const stage = $('stage');
  let grab = null;
  stage.addEventListener('pointerdown', (event) => {
    run++;
    grab = [event.clientX, day];
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    if (!grab) return;
    day = Math.round(clamp(grab[1] + (event.clientX - grab[0]) * 1.6, gift.from, LAST));
    draw();
  });
  for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, () => { grab = null; });

  $('share').addEventListener('click', async () => {
    const { now: c } = verdict(gift);
    const text = `선물한 ${gift.kind} ${gift.size} 사이즈, ${c.all ? `${korean(dateAt(gift.birth, c.firstGood ?? c.start))}쯤 꺼내 입히면 맞을 거예요.` : '맞는 때를 확인해 보세요.'}`;
    try {
      if (navigator.share) await navigator.share({ text, url: link() });
      else {
        await navigator.clipboard.writeText(`${text}\n${link()}`);
        $('shared').textContent = '복사했어요. 원하는 곳에 붙여 넣으세요.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') $('shared').textContent = '보내지 못했어요. 주소창의 주소를 복사해 주세요.';
    }
  });

  $('birth').min = oldest;
  $('birth').max = farthest;
  dress();
  setup();
  day = gift.from;
  draw();
  setTimeout(() => { if (!run) glide(moment(gift)); }, 800);
}
