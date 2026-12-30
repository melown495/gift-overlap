import test from 'node:test';
import assert from 'node:assert/strict';
import { brandName, candidates, commonNames, findGift, groupByBrand, level, loneNames, quote, reason } from '../lib/overlap.js';

const response = (model_id, ...names) => ({ model_id, entities: names.map((name) => ({ id: name, name })) });
const responses = [
  response('serpapi/naver-ai-mode', '정관장 (KGC인삼공사 브랜드)', '정관장 에브리타임'),
  response('serpapi/naver-ai-overview', '정관장', 'Gucci'),
];
const data = {
  groups: groupByBrand(responses),
  answers: [
    { id: 'serpapi/naver-ai-mode', text: '- **정관장**: 홍삼이 대표적입니다.' },
    { id: 'serpapi/naver-ai-overview', text: '정관장과 구찌를 많이 찾습니다. 홍삼 세트도 있습니다.' },
  ],
};

test('이름이 달라도 같은 브랜드로 묶고, 네이버의 두 서비스는 따로 센다', () => {
  assert.equal(brandName('정관장 에브리타임'), '정관장');
  assert.equal(data.groups[0].name, '정관장');
  assert.equal(data.groups[0].ais.length, 2);
});

test('단어 중간이나 다른 영어 단어에 걸린 말은 묶지 않는다', () => {
  assert.equal(brandName('조니워커 블랙 라벨'), brandName('조니 워커 블루 라벨'));
  assert.equal(brandName('Hermès'), '에르메스');
  assert.equal(brandName('프렌즈 (레고)'), '레고');
  assert.equal(brandName('프린트 베이커리'), '프린트 베이커리');
  assert.equal(brandName('Oasis'), 'Oasis');
  assert.equal(brandName('유니클로'), '유니클로');
});

test('브랜드는 묶은 이름으로, 품목은 답변 원문으로 찾는다', () => {
  assert.equal(findGift('정관장 홍삼정', data).name, '정관장');
  assert.equal(findGift('정관장 홍삼정', data).kind, 'brand');
  assert.equal(findGift('홍삼', data).ais.length, 2);
  assert.equal(findGift('홍삼', data).kind, 'word');
  assert.equal(findGift('낚싯대', data).ais.length, 0);
});

test('판정은 답한 AI 수에 대한 비율로 한다', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => level(n, 6)), ['none', 'low', 'low', 'advisory', 'advisory', 'warning', 'warning']);
  assert.equal(level(2, 2), 'warning');
});

test('질문에 이미 들어 있는 말과 글자가 없는 입력은 판정하지 않는다', () => {
  const asked = { ...data, question: '부모님 선물로 인기 있는 홍삼 추천해 줘' };
  assert.equal(findGift('홍삼', asked), null);
  assert.equal(findGift('🎁🎁', asked), null);
  assert.equal(findGift('정관장', asked).ais.length, 2);
});

test('전각 문자와 풀어쓴 한글도 같은 이름으로 본다', () => {
  assert.equal(brandName('ＧＵＣＣＩ'), '구찌');
  assert.equal(brandName('정관장'.normalize('NFD')), '정관장');
});

test('답변 문장에서 서식을 벗기고 인용한다', () => {
  assert.equal(quote(data.answers[0].text, '정관장'), '정관장: 홍삼이 대표적입니다.');
  assert.equal(quote('선물로는 [강조 표시 시작] 정관장[1] [3]', '정관장'), '선물로는 정관장');
  assert.equal(quote('[**정관장**](https://example.com)을 추천해요.', '정관장'), '정관장을 추천해요.');
  assert.equal(quote('다른 이야기', '정관장'), null);
});

const ask = (query, ...texts) => findGift(query, { groups: [], answers: texts.map((text, i) => ({ id: `ai${i}`, text })) });

test('GenRank가 이름으로 뽑지 않은 답변도 문장에 이름이 있으면 센다', () => {
  const groups = groupByBrand([response('a', '삼성전자'), { ...response('b'), response_text: '삼성 갤럭시워치는 어떨까요.' }, { ...response('c'), response_text: '인삼 성분입니다.' }]);
  assert.deepEqual(groups[0].ais, ['a', 'b']);
});

test('단어가 다르면 세지 않는다', () => {
  assert.equal(ask('삼성', '인삼 성분을 담았습니다.', '삼성 갤럭시워치는 어떨까요.').ais.length, 1);
  assert.equal(ask('가나', '가나슈는 온도에 약해요.').ais.length, 0);
  assert.equal(brandName('헤라클레스'), '헤라클레스');
  assert.equal(brandName('빌리프'), '빌리프');
  assert.equal(brandName('코치닐'), '코치닐');
});

test('"세트" 같은 꼬리말은 떼고, 추천하지 않은 문장은 빼고 센다', () => {
  assert.equal(ask('홍삼 세트', '홍삼을 추천해요.').ais.length, 1);
  assert.equal(ask('만년필', '만년필이나 고급 필기구는 포함되지 않았습니다.').ais.length, 0);
});

test('한 글자 선물은 찾고, 선물이 아닌 말은 판정하지 않는다', () => {
  assert.equal(ask('난', '난은 개업 선물로 좋아요.', '난이도가 낮아요.').ais.length, 1);
  assert.equal(ask('건강', '건강을 챙기세요.'), null);
  assert.equal(ask('세트', '세트가 있어요.'), null);
});

test('못 찾으면 답변에 나온 비슷한 말을 알려 준다', () => {
  assert.deepEqual(ask('안마의자', '안마기가 인기예요.').similar, ['안마기']);
});

test('인용문에서 추적용 문자열과 쇼핑 링크를 지운다', () => {
  assert.equal(quote('정관장 _RLAma_-KLqymqtsP7u-r0QU_35 특유의 포장입니다.', '정관장'), '정관장 특유의 포장입니다.');
  assert.equal(quote('[[정원삼] 홍삼정 365](https://example.com/a?b=c)', '정원삼'), '정원삼 홍삼정 365');
});

test('추천 이유는 이름만 늘어놓은 줄이 아니라 설명하는 문장에서 뽑는다', () => {
  assert.equal(reason('* **K2 (아웃도어):**\n  * **특징:** 기능성 바람막이와 등산화가 산책에 잘 맞습니다.', 'K2', ['K2', '디스커버리']).text, '기능성 바람막이와 등산화가 산책에 잘 맞습니다.');
  assert.equal(reason('| **행운목** | 행운 | 잎이 풍성해 매장 분위기를 살려 줍니다. |', '행운목', []).text, '행운 · 잎이 풍성해 매장 분위기를 살려 줍니다.');
  assert.equal(reason('정관장, 구찌, 버버리가 있습니다.', '구찌', ['정관장', '구찌', '버버리']), null);
});

test('후보에는 뻔한 이름도, 최근 4주에 자주 나온 이름도 넣지 않는다', () => {
  const models = ['a', 'b', 'c', 'd', 'e', 'f'];
  const text = (name) => `${name}은 잎이 풍성해서 매장 분위기를 화사하게 살려 줍니다.`;
  const said = { a: ['금전수', '행운목', '호접란'], b: ['금전수'], c: ['금전수'], d: [], e: [], f: [] };
  const responses = models.map((id) => response(id, ...said[id]));
  const cells = [['행운목', 1], ['호접란', 12]].map(([entity_id, mentions]) => ({ entity_id, model_id: 'a', mentions, trials: 24 }));
  const input = {
    groups: groupByBrand(responses, { cells, entities: ['금전수', '행운목', '호접란'].map((id) => ({ id, name: id, slug: id })) }),
    answers: models.map((id) => ({ id, text: said[id].map(text).join('\n') })),
  };
  assert.deepEqual(commonNames(input).map((g) => g.name), ['금전수']);
  assert.deepEqual(candidates(input).map((g) => g.name), ['행운목']);
  assert.deepEqual(candidates(input)[0].recent, { count: 1, total: 24, atLeast: false, byAi: { a: { count: 1, total: 24 } } });
  assert.equal(candidates(input, { skip: /행운목/ }).length, 0);
});

test('주별 기록은 언급된 주만 센다', () => {
  const history = {
    entities: [{ id: 'a', name: '정관장' }],
    points: [
      { week_start: '2026-12-13', entity_id: 'a', mentioned: true },
      { week_start: '2026-12-20', entity_id: 'a', mentioned: true },
      { week_start: '2026-12-20', entity_id: 'a', mentioned: true },
      { week_start: '2026-12-06', entity_id: 'a', mentioned: false },
    ],
  };
  assert.equal(groupByBrand(responses, { history })[0].weeks, 2);
});

test('"홍삼정"은 홍삼으로 세고, "가나슈"는 가나로 세지 않는다', () => {
  assert.equal(ask('홍삼', '정관장 홍삼정, 에브리타임이 있어요.', '홍삼톤을 추천해요.').ais.length, 2);
  assert.equal(ask('가나', '가나슈는 온도에 약해요.').ais.length, 0);
});

test('추천 이유 바로 뒤의 단서를 함께 보여 준다', () => {
  const why = reason('참다한은 파우치형이라 포장이 넉넉한 제품을 찾을 때 좋아요. 다만 일반식품으로 분류돼 있어요.', '참다한', ['참다한', '정관장']);
  assert.equal(why.but, '다만 일반식품으로 분류돼 있어요.');
});

test('다른 이름이 섞이거나 겹친다는 뜻인 문장은 추천 이유로 쓰지 않는다', () => {
  assert.equal(reason('예산이 제한적이라면 디올이나 티파니의 작은 목걸이가 어울립니다.', '디올', ['디올', '티파니']), null);
  assert.equal(reason('폴로는 선물로 꾸준히 정답처럼 언급되는 브랜드입니다.', '폴로', ['폴로']), null);
});

test('뻔해진 품목은 브랜드가 달라도 빼고, 같은 문장은 한 번만 쓴다', () => {
  const answers = [
    { id: 'a', text: '참다한은 고려홍삼정을 파우치에 담아서 들고 다니기에 편합니다.' },
    { id: 'b', text: '홍삼이 좋아요.\n**코렐**: 가볍고 잘 깨지지 않아서 매일 쓰기에 편합니다.\n**락앤락**: 가볍고 잘 깨지지 않아서 매일 쓰기에 편합니다.' },
    { id: 'c', text: '홍삼정을 드려요.' }, { id: 'd', text: '홍삼 세트도 있어요.' }, { id: 'e', text: '' },
  ];
  const groups = groupByBrand([response('a', '참다한'), response('b', '코렐', '락앤락')]);
  assert.deepEqual(candidates({ groups, answers }, { items: [{ name: '홍삼', also: ['흑삼'] }] }).map((g) => g.name), ['코렐']);
  assert.deepEqual(candidates({ groups, answers }, { avoid: ['코렐'] }).map((g) => g.name), ['참다한', '락앤락']);
});

test('4주 동안 한 AI만 거듭 꺼낸 이름을 찾고, 다른 AI가 한 번이라도 꺼냈으면 뺀다', () => {
  const entities = ['에트로', '구찌'].map((id) => ({ id, name: id, slug: id }));
  const cell = (entity_id, model_id, mentions) => ({ entity_id, model_id, mentions, trials: 4 });
  const cells = [cell('에트로', 'a', 4), cell('에트로', 'b', 0), cell('구찌', 'a', 4), cell('구찌', 'b', 1)];
  assert.deepEqual(loneNames(groupByBrand([response('a', '에트로', '구찌')], { entities, cells })).map((g) => [g.name, g.only]), [['에트로', { by: 'a', count: 4, total: 4 }]]);
  assert.equal(loneNames(groupByBrand([response('a', '에트로'), { ...response('b'), response_text: '에트로도 좋아요.' }], { entities, cells })).length, 0);
});

test('4주 횟수는 이번 주에 센 수와 어긋나지 않고, 전부 나왔으면 "이상"을 붙이지 않는다', () => {
  const entities = [{ id: 'x', name: '정관장', slug: 'x' }, { id: 'y', name: '정관장 에브리타임', slug: 'y' }];
  const cell = (entity_id, model_id, mentions) => ({ entity_id, model_id, mentions, trials: 1 });
  const [g] = groupByBrand([response('a', '정관장'), { ...response('b'), response_text: '정관장이 좋아요.' }], { entities, cells: [cell('x', 'a', 1), cell('y', 'a', 1), cell('x', 'b', 0)] });
  assert.deepEqual(g.recent, { count: 2, total: 2, atLeast: false, byAi: { a: { count: 1, total: 1 }, b: { count: 1, total: 1 } } });
});

test('"흑삼"을 못 찾으면 "흑삼단"을 알려 주고, 술처럼 넓은 말은 판정하지 않는다', () => {
  assert.deepEqual(ask('흑삼', '한뿌리 흑삼단 침향환이에요.').similar, ['흑삼단']);
  assert.equal(ask('술', '술을 좋아하는 분께 드려요.'), null);
});

test('제목만 함께 쓴 설명은 추천 이유로 쓰고, "자주 하는"을 인기라는 뜻으로 읽지 않는다', () => {
  const names = ['스케쳐스', '코오롱스포츠', '사라사'];
  assert.equal(reason('스케쳐스 / 코오롱스포츠: 발이 편한 워킹화는 활동량이 많은 분께 실용적인 선물이 됩니다.', '스케쳐스', names).text, '발이 편한 워킹화는 활동량이 많은 분께 실용적인 선물이 됩니다.');
  assert.equal(reason('스케쳐스 / 코오롱스포츠: 발이 편한 워킹화는 활동량이 많은 분께 실용적인 선물이 됩니다.', '코오롱스포츠', names), null);
  assert.ok(reason('사라사: 발색이 선명해 노트 정리를 자주 하는 사람에게 선물하기 좋습니다.', '사라사', names));
  assert.equal(reason('사라사: 명절 선물 목록에 자주 올라옵니다. 많은 분이 고릅니다.', '사라사', names), null);
});

test('제목과 이름이 앞에 붙은 문장은 설명만 남기고, 있다고만 한 문장은 추천 이유로 쓰지 않는다', () => {
  assert.equal(reason('- **합리적인 가격: 밀크마일.** 가격이 저렴하면서 디자인이 귀여워 여러 벌 챙기기 좋습니다.', '밀크마일', ['밀크마일']).text, '가격이 저렴하면서 디자인이 귀여워 여러 벌 챙기기 좋습니다.');
  assert.equal(reason('2만 원대: 헤트라스 5종 세트가 있습니다.', '헤트라스 5종 세트', ['헤트라스 5종 세트']), null);
});

test('이미 드린 선물은 품목으로 적거나 자세히 적어도 빠지고, 뜻 없는 말은 아무것도 빼지 않는다', () => {
  const answers = [{ id: 'a', text: '발란스핏은 온열 기능이 있는 안마기라 허리가 뻐근한 분께 좋습니다.' }, { id: 'b', text: '스케쳐스는 발이 편한 워킹화라 산책을 즐기는 분께 좋습니다.' }, { id: 'c', text: '' }];
  const groups = [{ name: '발란스핏', ais: ['a'] }, { name: '스케쳐스', ais: ['b'] }];
  const left = (...avoid) => candidates({ groups, answers }, { avoid }).map((g) => g.name);
  assert.deepEqual(left(), ['발란스핏', '스케쳐스']);
  assert.deepEqual(left('안마기'), ['스케쳐스']);
  assert.deepEqual(left('마사지기'), ['스케쳐스']);
  assert.deepEqual(left('운동화'), ['발란스핏']);
  assert.deepEqual(left('스케쳐스 고워크'), ['발란스핏']);
  assert.deepEqual(left('안마기', '스케쳐스'), []);
  assert.deepEqual(left('선물', '세트'), ['발란스핏', '스케쳐스']);
});

test('넓은 말은 이름으로 세지 않고, 뺀 이름과 같은 종류도 후보에서 뺀다', () => {
  const line = (name) => `${name}은 잎이 풍성해서 매장 분위기를 ${name.length}배 화사하게 살려 줍니다.`;
  const said = { a: ['금전수', '식물', '뱅갈고무나무', '보석금전수'], b: ['돈나무', '식물', '뱅갈고무나무', '고무나무'], c: ['금전수', '식물', '행운목'], d: [] };
  const input = { groups: groupByBrand(Object.entries(said).map(([id, names]) => response(id, ...names))), answers: Object.entries(said).map(([id, names]) => ({ id, text: names.map(line).join('\n') })) };
  assert.deepEqual(commonNames(input).map((g) => [g.name, g.ais.length]), [['금전수', 3], ['뱅갈고무나무', 2]]);
  assert.deepEqual(candidates(input).map((g) => g.name), ['행운목']);
});

test('값, 할인, 다른 브랜드와 견준 문장은 추천 이유로 쓰지 않고, 앞에 붙은 분류는 뗀다', () => {
  const why = (text, name) => reason(text, name, [name])?.text ?? null;
  assert.equal(why('소재 및 가격: 14K 옐로우골드 기준 젬마리나에서 285,000원에 구매할 수 있습니다.', '젬마리나'), null);
  assert.equal(why('네이처리퍼블릭은 명절 시즌에 1년 중 가장 큰 할인 행사를 자주 합니다.', '네이처리퍼블릭'), null);
  assert.equal(why('차·먹거리: 오설록 — 차를 즐기시는 분께 부담 없이 선물하기 좋아요.', '오설록'), '차를 즐기시는 분께 부담 없이 선물하기 좋아요.');
});
