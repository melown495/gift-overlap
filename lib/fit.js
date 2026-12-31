// 아기 키, 옷 사이즈, 바깥 기온을 이어 "맞는 날"과 "입기 좋은 날"을 센다. 화면과 서버가 함께 쓴다.
const DAY = 864e5;
const MONTH = 30.4375;
export const LAST = 730;

// 월령별 키 중앙값(cm), 0~24개월. WHO 성장 표준. 질병관리청 2017 소아청소년 성장도표도 3세 미만은 이 표준을 쓴다.
const BOY = [49.9, 54.7, 58.4, 61.4, 63.9, 65.9, 67.6, 69.2, 70.6, 72, 73.3, 74.5, 75.7, 76.9, 78, 79.1, 80.2, 81.2, 82.3, 83.2, 84.2, 85.1, 86, 86.9, 87.8];
const GIRL = [49.1, 53.7, 57.1, 59.8, 62.1, 64, 65.7, 67.3, 68.7, 70.1, 71.5, 72.8, 74, 75.2, 76.4, 77.5, 78.6, 79.7, 80.7, 81.7, 82.7, 83.7, 84.6, 85.5, 86.4];
export const HEIGHT = { 모름: BOY.map((h, i) => (h + GIRL[i]) / 2), 남아: BOY, 여아: GIRL };

// 월평균기온 평년값(1991~2020), 1~12월. 기상청 기상자료개방포털에서 2026-12-30에 조회.
export const TEMP = {
  서울: [-1.9, 0.7, 6.1, 12.6, 18.2, 22.7, 25.3, 26.1, 21.6, 15, 7.5, 0.2],
  인천: [-1.5, 0.7, 5.6, 11.5, 16.8, 21.3, 24.4, 25.6, 21.5, 15.3, 7.9, 0.7],
  춘천: [-4.1, -1, 5, 11.7, 17.6, 22.2, 24.9, 25, 19.8, 12.7, 5.3, -2],
  강릉: [0.9, 2.7, 7, 13.1, 17.9, 21.3, 24.7, 25, 20.5, 15.6, 9.5, 3.3],
  대전: [-1, 1.4, 6.6, 13, 18.5, 22.7, 25.5, 26, 21.2, 14.6, 7.7, 1],
  대구: [1.1, 3.5, 8.4, 14.5, 19.7, 23.4, 26.3, 26.7, 22.1, 16.2, 9.4, 3],
  광주: [1, 2.9, 7.5, 13.4, 18.7, 22.7, 25.9, 26.5, 22.2, 16.1, 9.6, 3.2],
  부산: [3.6, 5.4, 9.1, 13.8, 17.9, 21, 24.4, 26.1, 22.6, 17.9, 11.9, 5.8],
  제주: [6.1, 6.8, 9.8, 14.2, 18.3, 21.7, 26.2, 27.2, 23.3, 18.6, 13.3, 8.3],
};

// 옷마다 입기 좋은 기온은 이 서비스가 정한 기준이다.
export const KINDS = {
  털옷: { min: -99, max: 10, when: '추운 날' },
  긴팔: { min: 10, max: 22, when: '선선한 날' },
  반팔: { min: 22, max: 99, when: '더운 날' },
};
// ponytail: 두 돌 안에 다 맞고 끝나는 사이즈만. 90부터는 두 돌 뒤의 키 자료가 더 필요하다.
export const SIZES = [60, 70, 80];
export const ROOM = 5; // 호수에서 키가 이만큼 작거나 큰 동안을 맞는 때로 본다.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const iso = (date) => date.toISOString().slice(0, 10);
export const dateAt = (birth, day) => new Date(Date.parse(birth) + day * DAY);
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
export const korean = (date) => `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
// 해가 바뀌는 때가 많아 날짜에는 해를 함께 쓴다.
export const fullDate = (date) => `${date.getUTCFullYear()}년 ${korean(date)}`;
export const monthsOld = (day) => Math.floor(day / MONTH);

// plus는 직접 잰 키가 평균보다 큰 만큼(cm). 앞으로도 그 차이가 이어진다고 본다.
export function heightAt(day, sex, plus = 0) {
  const m = clamp(day / MONTH, 0, 23.999);
  const i = Math.floor(m);
  return mix(HEIGHT[sex][i], HEIGHT[sex][i + 1], m - i) + plus;
}

// 월평균을 그 달 가운데의 기온으로 보고 사이를 잇는다.
export function tempAt(date, city) {
  const m = (date.getUTCMonth() + (date.getUTCDate() - 1) / 30.4 + 11.5) % 12;
  const i = Math.floor(m);
  return mix(TEMP[city][i], TEMP[city][(i + 1) % 12], m - i);
}

// 화면에 쓰는 기온과 같은 반올림한 값으로 본다.
export const suits = (kind, t) => Math.round(t) >= KINDS[kind].min && Math.round(t) < KINDS[kind].max;

// 선물하는 날(from) 뒤로 그 사이즈가 맞는 날과, 그중 그 옷을 입기 좋은 날을 센다.
export function count({ birth, sex, city, kind, size, plus, from = 0 }) {
  let all = 0;
  let good = 0;
  let start = null;
  let end = null;
  let firstGood = null;
  for (let day = from; day <= LAST; day++) {
    if (Math.abs(heightAt(day, sex, plus) - size) > ROOM) continue;
    all++;
    start ??= day;
    end = day;
    if (suits(kind, tempAt(dateAt(birth, day), city))) {
      good++;
      firstGood ??= day;
    }
  }
  return { kind, size, all, good, start, end, firstGood };
}

const most = (list) => list.reduce((best, x) => (x.good > best.good ? x : best));
export const bestSize = (gift) => most(SIZES.map((size) => count({ ...gift, size })));
export const bestKind = (gift) => most(Object.keys(KINDS).map((kind) => count({ ...gift, kind })));

// 화면이 멈춰 보여 줄 날. 가장 오래 입는 사이즈면 맞는 동안 바깥이 옷과 가장 잘 맞는 날,
// 아니면 가장 안 맞는 날이다. 맞는 날이 없으면 선물하는 날.
export function moment(gift) {
  const { from = 0, birth, sex, city, kind, size, plus } = gift;
  const { good } = count(gift);
  const fine = good > 0 && bestSize(gift).good === good;
  const { min, max } = KINDS[kind];
  let best = from;
  let score = -Infinity;
  for (let day = from; day <= LAST; day++) {
    if (Math.abs(heightAt(day, sex, plus) - size) > ROOM) continue;
    const t = tempAt(dateAt(birth, day), city);
    const now = Math.min(t - min, max - t) * (fine ? 1 : -1);
    if (now > score) [best, score] = [day, now];
  }
  return best;
}

// AI가 말한 크기를 이 서비스의 사이즈로 옮긴다. advice는 lib/advice.js가 답변에서 읽은 것.
// 범위로 말하면 큰 쪽을 따른다. "75~80호"와 "6~12개월용"은 같은 80이다. 90부터는 두 돌 뒤의 키가 필요해 null.
export function sizeOf(advice, { sex, plus = 0, from = 0 }) {
  const size = advice.type === 'size' ? Math.floor(advice.to / 10 + 0.5) * 10
    : advice.type === 'months' ? Math.ceil((heightAt(advice.to * MONTH, sex) - ROOM / 2) / 10) * 10
    : Math.round(heightAt(from, sex, plus) / 10) * 10 + 10; // 지금 키보다 한 치수 위
  return size > SIZES.at(-1) ? null : Math.max(size, SIZES[0]);
}
