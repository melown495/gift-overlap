// 서비스가 다루는 상황. 여기 없는 질문은 서버가 부르지 않는다. skip은 답변에 나왔지만 그 상황의 선물이 아닌 이름이고, items는 뻔해지면 브랜드가 달라도 뺄 품목이다.
export const SCENES = {
  parents: { label: '부모님 선물', slug: 'products-best-general-2', category: 'products', example: '정관장', items: [{ name: '홍삼', also: ['흑삼', '인삼'] }] },
  opening: { label: '개업 식물', slug: 'plants-best-general-2', category: 'animals-plants', example: '금전수', skip: /조화|숯|꽃집|꽃배달|플라워/ },
  cosmetics: { label: '부모님 화장품', slug: 'beauty-best-general-4', category: 'products', example: '설화수', skip: /LG생활건강|아모레퍼시픽/ },
  scarf: { label: '실크 스카프', slug: 'fashion-accessories-best-scarf-2', category: 'products-fashion-accessories', example: '닥스', skip: /시장/ },
  jewelry: { label: '주얼리', slug: 'jewelry-pieces-make-gifts-ko', category: 'products-fashion-jewelry', example: '티파니' },
  handcream: { label: '핸드크림', slug: 'beauty-bath-best-hand-cream', category: 'products-beauty-bath', example: '이솝' },
  whisky: { label: '위스키', slug: 'food-spirits-best-gift', category: 'products-food-spirits', example: '발베니', skip: /잔$/ },
  chocolate: { label: '초콜릿', slug: 'chocolates-gifting-ko', category: 'products-food-chocolate', example: '페레로 로쉐', skip: /코스트코/ },
  tea: { label: '차 세트', slug: 'food-tea-best-gift-set', category: 'products-food-tea', example: '오설록' },
  pen: { label: '펜', slug: 'pens-writing-instruments-make-gifts-ko', category: 'products-office-pens', example: '라미' },
  baby: { label: '아기 옷', slug: 'baby-clothing-best-baby-gift', category: 'products-baby-clothing', example: '밍크뮤' },
  children: { label: '어린이날 장난감', slug: 'baby-toys-best-general-2', category: 'products-baby-toys', example: '레고', day: '05-05' },
};
