import '@fontsource/black-han-sans';
import '@fontsource-variable/noto-sans-kr';
import './style.css';
import { googleUrl, icsText } from '../lib/calendar.js';
import { HEIGHT, KINDS, LAST, SIZES, TEMP, clamp, count, dateAt, daysBetween, fullDate, heightAt, iso, mix, moment, tempAt } from '../lib/fit.js';
import { shopUrl, shopWords, tryAdvice, verdict, verdictCard, headline, weekCard } from '../lib/words.js';
import { CHART, LEVELS, picture, spot, stitchAt, stitchOf, yearCard } from '../lib/year.js';

const $ = (id) => document.getElementById(id);
const OLDEST = 600; // 이보다 큰 아기는 80 사이즈도 곧 작아진다.
const FARTHEST = 366; // 열두 달 뒤에 태어날 아기까지

if ($('gift')) start();

// 서버가 답변을 기다리는 중이라고 보냈으면 잠시 뒤 다시 연다. 세 번까지만.
if (document.querySelector('[data-slow]')) {
  const tries = Number(sessionStorage.getItem('slow') ?? 0);
  if (tries < 3) setTimeout(() => { sessionStorage.setItem('slow', tries + 1); location.reload(); }, 4000);
} else sessionStorage.removeItem('slow');

function start() {
  const now = new Date();
  const today = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const oldest = iso(dateAt(today, -OLDEST));
  const farthest = iso(dateAt(today, FARTHEST));
  const okBirth = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= oldest && d <= farthest;

  // 고른 값은 주소의 # 뒤에만 둔다. 아기 생일이 서버로 가지 않는다.
  const gift = { birth: today, kind: '털옷', size: 70, sex: '모름', city: '서울', plus: 0, from: 0 };
  const KEEP = 'july-wool';
  const keep = (value) => { try { return value ? localStorage.setItem(KEEP, value) : localStorage.getItem(KEEP); } catch { return null; } };
  const opened = /[#&]b=/.test(location.hash);
  const saved = opened ? null : keep();
  const shared = new URLSearchParams(opened ? location.hash.slice(1) : saved ?? '');
  const sent = { birth: shared.get('b'), kind: shared.get('k'), size: Number(shared.get('s')), sex: shared.get('x'), city: shared.get('c') };
  if (okBirth(sent.birth ?? '')) gift.birth = sent.birth;
  if (Object.hasOwn(KINDS, sent.kind ?? '')) gift.kind = sent.kind;
  if (SIZES.includes(sent.size)) gift.size = sent.size;
  if (Object.hasOwn(HEIGHT, sent.sex ?? '')) gift.sex = sent.sex;
  if (Object.hasOwn(TEMP, sent.city ?? '')) gift.city = sent.city;
  if (Math.abs(Number(shared.get('p'))) <= 10) gift.plus = Number(shared.get('p'));
  const link = () => `${location.origin}/#${new URLSearchParams({ b: gift.birth, k: gift.kind, s: gift.size, x: gift.sex, c: gift.city, ...(gift.plus && { p: gift.plus.toFixed(1) }) })}`;

  const advice = JSON.parse($('verdict').dataset.adviceList);
  let yearSize; // 달력으로 볼 사이즈. 고르기 전에는 코가 가장 많이 빠지는, AI가 말한 사이즈
  let mark = null; // 달력에서 누른 생일. 누르기 전에는 이 아기의 생일
  const week = $('week');
  const before = week && JSON.parse(week.dataset.before);
  let intro = null; // 처음 열 때만 잠깐 입혀 보는 사이즈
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
    const worn = intro ?? gift;
    const gap = heightAt(day, gift.sex, gift.plus) - worn.size;
    const loose = clamp(-(gap + 5) / 15);
    const tight = clamp((gap - 5) / 10);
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

    const { title: plain, now } = headline(worn, day);
    const title = intro ? `아무 AI도 안 권한 ${intro.size}은\n${plain.split(',')[0]}에 맞아요. ${Math.round(t)}도예요` : plain;
    $('title').textContent = title;
    $('now').textContent = now;
    $('day').value = day;
    $('day').setAttribute('aria-valuetext', `${title.replace('\n', ' ')}. ${now}`);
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

    // 눌렀던 단추가 다시 그려져도 초점을 잃지 않게 한다.
    const had = $('verdict').contains(document.activeElement);
    $('verdict').innerHTML = verdictCard(gift, advice).toString();
    knit();
    if (week) week.innerHTML = weekCard(gift, advice, before).toString();
    if (had) $('verdict').querySelector('h2').focus({ preventScroll: true });

    $('birth').value = gift.birth;
    $('city').value = gift.city;
    for (const key of ['kind', 'size', 'sex']) document.querySelector(`input[name=${key}][value="${gift[key]}"]`).checked = true;

    $('shop').textContent = `${gift.size} ${gift.kind} 찾아보기`;
    $('tall').disabled = gift.birth > today;
    $('tall').value = gift.plus ? heightAt(gift.from, gift.sex, gift.plus).toFixed(1) : '';
    $('off').textContent = '';
    $('shop').href = shopUrl(shopWords(gift.kind, gift.size));
    for (const p of document.querySelectorAll('[data-advice]')) p.querySelector('span').textContent = tryAdvice(JSON.parse(p.dataset.advice), gift).text;
    for (const b of document.querySelectorAll('.tried button')) b.hidden = !tryAdvice(JSON.parse(b.parentElement.dataset.advice), gift).size;

    const first = v.now.firstGood;
    $('google').hidden = $('ics').hidden = first === null;
    const { when } = KINDS[gift.kind];
    $('plan').textContent = v.now.all ? `맞는 동안 ${when}이 없어서 꺼낼 날을 정하지 않았어요.` : '';
    if (first !== null) {
      const at = dateAt(gift.birth, first);
      const event = { day: iso(at), title: `${gift.kind} ${gift.size} 사이즈 꺼낼 때`, details: `선물 받은 ${gift.kind}이 이때쯤 맞아요. 키를 재고 입혀 보세요.\n${link()}` };
      $('google').href = googleUrl(event);
      $('ics').href = `data:text/calendar;charset=utf-8,${encodeURIComponent(icsText(event))}`;
      $('plan').textContent = `캘린더에는 ${fullDate(at)}, 이 옷을 꺼낼 날로 담겨요.${first > gift.from ? ` 앞으로 ${daysBetween(today, iso(at))}일 남았어요.` : ''}`;
    }
    $('shared').textContent = '';
    $('acts').hidden = false;
  }

  function knit() {
    $('year').innerHTML = yearCard(gift, advice, yearSize, mark ?? stitchOf(gift.birth)).toString();
  }

  // 1080x1350 그림 한 장. 글꼴은 화면에서 이미 불러온 것을 쓴다.
  async function paint() {
    const { paths, lines, none } = picture(gift, advice, yearSize, mark ?? stitchOf(gift.birth));
    const canvas = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 });
    const c = canvas.getContext('2d');
    const write = (text, x, y, font, color) => { c.font = font; c.fillStyle = color; c.fillText(text, x, y, 960); };
    c.fillStyle = '#3a120a';
    c.fillRect(0, 0, 1080, 1350);
    lines.forEach((line, i) => write(line, 64, 118 + i * 74, '58px "Black Han Sans"', i === 2 ? '#ffd23e' : '#fff1d6'));
    const [wide, tall] = [2.6, 2.05];
    c.textAlign = 'center';
    for (let m = 0; m < 12; m++) write(`${m + 1}월`, 50 + (CHART.left + (m + 0.5) * CHART.across) * wide, 347, '600 28px "Noto Sans KR Variable"', '#fff1d6');
    c.textAlign = 'left';
    c.save();
    c.translate(50, 312);
    c.scale(wide, tall);
    paths.forEach((d, i) => { c.fillStyle = LEVELS[i].color; c.fill(new Path2D(d)); });
    const [x, y] = spot(mark ?? stitchOf(gift.birth));
    c.strokeStyle = '#ffd23e';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(x, y - 1, 27, 18, 5);
    c.stroke();
    c.restore();
    write(`생일 하나가 한 코, 빠진 코 ${none}개는 하루도 못 입는 생일`, 64, 1262, '600 30px "Noto Sans KR Variable"', '#fff1d6');
    write('7월의 털옷 · gift-overlap.vercel.app · AI 답변 출처 GenRank.com', 64, 1306, '500 25px "Noto Sans KR Variable"', '#e3c9ae');
    return new Promise((done) => { canvas.toBlob(done, 'image/png'); });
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
    intro = null;
    $('arrived').hidden = true;
    if (key === 'sex' && gift.plus) gift.plus += heightAt(gift.from, gift.sex) - heightAt(gift.from, value);
    gift[key] = value;
    if (key === 'birth') mark = null;
    if (key === 'kind') dress();
    setup();
    history.replaceState(null, '', link());
    keep(link().split('#')[1]);
    glide(moment(gift), 1400);
  }

  $('day').addEventListener('input', (event) => {
    run++;
    day = Number(event.target.value);
    draw();
  });
  const form = $('gift');
  form.addEventListener('submit', (event) => event.preventDefault());
  $('birth').addEventListener('change', pick);
  form.addEventListener('change', pick);
  function pick({ target }) {
    if (target.id === 'tall') {
      const plus = target.value ? Number(target.value) - heightAt(gift.from, gift.sex) : 0;
      if (Math.abs(plus) > 10) { $('off').textContent = '평균과 10cm 넘게 달라요. 키와 생일을 다시 확인해 주세요.'; return; }
      return change('plus', plus);
    }
    if (target.id === 'city') return change('city', target.value);
    if (target.id !== 'birth') return change(target.name, target.name === 'size' ? Number(target.value) : target.value);
    const ok = okBirth(target.value);
    $('wrong').textContent = ok ? '' : `${fullDate(new Date(oldest))}부터 ${fullDate(new Date(farthest))} 사이의 날짜를 넣어 주세요.`;
    target.setAttribute('aria-invalid', String(!ok));
    if (!ok) return;
    run++;
    gift.birth = target.value;
    gift.plus = 0;
    day = 0;
    change('birth', target.value);
  }
  document.addEventListener('click', (event) => {
    const picked = event.target.closest('[data-year]');
    if (picked) {
      yearSize = Number(picked.dataset.year);
      knit();
      return document.querySelector(`[data-year="${yearSize}"]`).focus({ preventScroll: true });
    }
    const drawing = event.target.closest('#year .chart svg');
    if (drawing) {
      const box = drawing.getBoundingClientRect();
      const at = stitchAt(((event.clientX - box.left) / box.width) * CHART.width, ((event.clientY - box.top) / box.height) * CHART.height);
      if (at === null) return;
      mark = at;
      return knit();
    }
    const set = event.target.closest('[data-set]');
    if (set) return change(set.dataset.set, set.dataset.set === 'size' ? Number(set.value) : set.value);
    const tried = event.target.closest('.tried button')?.parentElement;
    if (!tried) return;
    if (!tryAdvice(JSON.parse(tried.dataset.advice), gift).size) return;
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
    const text = `선물한 ${gift.kind} ${gift.size} 사이즈, ${c.firstGood !== null ? `${fullDate(dateAt(gift.birth, c.firstGood))}쯤 꺼내 입히면 맞을 거예요. 키를 넣으면 날짜를 고쳐 드려요.` : c.all ? `${fullDate(dateAt(gift.birth, c.start))}쯤부터 맞아요.` : '맞는 때를 확인해 보세요.'}`;
    try {
      if (navigator.share) await navigator.share({ text, url: `${link()}&g=1` });
      else {
        await navigator.clipboard.writeText(`${text}\n${link()}&g=1`);
        $('shared').textContent = '복사했어요. 원하는 곳에 붙여 넣으세요.';
      }
    } catch (error) {
      if (error.name !== 'AbortError') $('shared').textContent = '보내지 못했어요. 주소창의 주소를 복사해 주세요.';
    }
  });

  $('picture').hidden = false;
  $('picture').addEventListener('click', async () => {
    try {
      const file = new File([await paint()], 'july-wool.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
      const url = URL.createObjectURL(file);
      Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('pictured').textContent = '그림을 내려받았어요.';
    } catch (error) {
      if (error.name !== 'AbortError') $('pictured').textContent = '그림을 보내지 못했어요. 화면을 캡처해 주세요.';
    }
  });

  $('birth').min = oldest;
  $('birth').max = farthest;
  if (!opened && !saved) gift.size = verdict(gift, advice).top ?? gift.size;
  dress();
  setup();
  day = gift.from;
  // 선물 받은 부모가 링크를 열었을 때
  const { firstGood } = verdict(gift).now;
  if (opened && shared.get('g') && firstGood !== null) {
    $('arrived').textContent = `선물이 도착했어요! ${gift.kind} ${gift.size} 사이즈는 ${fullDate(dateAt(gift.birth, firstGood))}쯤 꺼내 주세요.`;
    $('arrived').hidden = false;
  }
  // 지난번에 본 뒤 새 측정이 나왔으면 이 아기에게 달라진 것을 먼저 알린다.
  if (week) {
    const SEEN = 'july-wool-week';
    try {
      const seen = localStorage.getItem(SEEN);
      if (saved && seen && seen < week.dataset.week) {
        const { top } = verdict(gift, advice);
        const old = verdict(gift, before).top;
        $('arrived').textContent = `다시 오셨네요. 그사이 AI 답변이 새로 측정됐어요. ${top && old && top !== old ? `AI 말로는 이 아기에게 ${old}보다 ${top}이 길어졌어요.` : top ? `이 아기에게는 그대로 ${top}이 가장 길어요.` : '이번 주에는 이 아기에게 맞는 크기를 말한 AI가 없어요.'}`;
        $('arrived').hidden = false;
      }
      localStorage.setItem(SEEN, week.dataset.week);
    } catch { /* 저장을 막아 둔 브라우저 */ }
  }
  // 처음 온 사람에게는 AI가 권하지 않은 사이즈가 한여름에 맞는 모습을 먼저 보여 주고, 권한 사이즈로 갈아입힌다.
  const odd = !opened && !saved && gift.kind === '털옷' ? verdict(gift, advice).sizes.find((s) => advice.length && !s.ais.length && s.all && s.good < s.all / 3) : null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (odd && !still) {
    const shown = { ...gift, size: odd.size };
    const hot = moment(shown);
    if (tempAt(dateAt(gift.birth, hot), gift.city) > 20) {
      intro = shown;
      day = hot;
    }
  }
  draw();
  setTimeout(() => {
    intro = null;
    if (!run) glide(moment(gift), 1800);
    else draw();
  }, intro ? 2600 : 800);
}
