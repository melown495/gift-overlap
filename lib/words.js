import { KINDS, bestKind, bestSize, count, dateAt, korean, sizeOf } from './fit.js';

// 화면에 쓰는 문장. 서버가 첫 화면을 그릴 때와 브라우저가 다시 그릴 때 같은 문장을 쓴다.
export const toKind = (kind) => (kind === '털옷' ? '털옷으로' : `${kind}로`);
export const period = ({ birth }, { start, end }) => `${korean(dateAt(birth, start))}쯤부터 ${korean(dateAt(birth, end))}쯤까지`;

export function verdict(gift) {
  const now = count(gift);
  const size = bestSize(gift);
  const kind = bestKind(gift);
  const { when } = KINDS[gift.kind];
  const swaps = [];
  if (size.size !== gift.size && size.good > now.good) swaps.push({ key: 'size', value: size.size, label: `${size.size} 사이즈로 바꾸기`, why: `${size.size} 사이즈는 ${when}에 ${size.good}일 입어요. ${korean(dateAt(gift.birth, size.start))}쯤부터 맞아요.` });
  if (kind.kind !== gift.kind && kind.good > now.good) swaps.push({ key: 'kind', value: kind.kind, label: `${toKind(kind.kind)} 바꾸기`, why: `${gift.size} 사이즈를 살 거라면 ${kind.kind}이 ${KINDS[kind.kind].when}에 ${kind.good}일로 가장 길어요.` });
  return {
    title: now.all ? `${gift.size} 사이즈가 맞는 ${now.all}일 중 ${when}은 ${now.good}일` : `${gift.size} 사이즈는 벌써 작아요`,
    text: now.all ? `${period(gift, now)} 맞아요.` : '더 큰 사이즈를 골라 주세요.',
    swaps,
    now,
  };
}

// AI가 권한 크기를 이 아기에게 대 본 결과.
export function tryAdvice(advice, gift) {
  const size = sizeOf(advice, gift);
  const c = count({ ...gift, size });
  return {
    size,
    text: c.all ? `이 아기에게는 ${size} 사이즈예요. ${period(gift, c)} 맞고, 그중 ${gift.kind} 입을 ${KINDS[gift.kind].when}은 ${c.good}일이에요.` : `이 아기에게는 ${size} 사이즈인데, 벌써 작아요.`,
  };
}

const SHOP = { 털옷: '아기 겨울 우주복', 긴팔: '아기 긴팔 우주복', 반팔: '아기 반팔 바디슈트' };
export const shopUrl = (words) => `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(words)}`;
export const shopWords = (kind, size = '', brand = '') => [brand, SHOP[kind], size].filter(Boolean).join(' ');
