import { useState } from 'react';
import { level, quote } from '../lib/overlap.js';
import { weekLabel } from './week.js';

const LEVELS = {
  warning: { title: '겹침경보', advice: '거의 모든 AI가 꺼내는 이름이에요. 누가 물어도 나오기 쉬운 답이라는 뜻이에요. 아래에서 덜 나온 이름을 살펴보세요.' },
  advisory: { title: '겹침주의보', advice: '절반 이상의 AI가 꺼낸 이름이에요. 고르더라도 구성이나 카드로 차이를 주면 좋아요.' },
  low: { title: '겹침 적음', advice: '꺼낸 AI가 많지 않아요. 다른 사람이 AI에게 물어도 이 이름은 못 봤을 수 있어요.' },
  none: { title: '이번 주 답변에 없음', advice: 'AI 답변에서 찾지 못했어요. 겹칠 걱정은 덜었지만, 다른 이름으로도 한번 찾아보세요.' },
};

export default function Result({ found, data, scene }) {
  const [shared, setShared] = useState('');
  const total = data.answers.length;
  const id = level(found.ais.length, total);
  const { title, advice } = LEVELS[id];
  const summary = found.ais.length
    ? `${scene.label} 추천에서 AI ${total}곳 중 ${found.ais.length}곳이 ‘${found.name}’ 이야기를 꺼냈어요.`
    : `${scene.label} 추천에서 ‘${found.name}’ 이야기를 꺼낸 AI가 없어요.`;

  const share = async () => {
    const text = `[${title}] ${summary} (${weekLabel(data.week)} 측정, 출처: GenRank.com)`;
    try {
      if (navigator.share) await navigator.share({ text, url: location.href });
      else {
        await navigator.clipboard.writeText(`${text}\n${location.href}`);
        setShared('복사했어요. 원하는 곳에 붙여 넣으세요.');
      }
    } catch (error) {
      if (error.name !== 'AbortError') setShared('공유하지 못했어요. 주소창의 주소를 복사해 주세요.');
    }
  };

  return (
    <section id="result" className={id}>
      <div className="alert" aria-live="polite">
        <h2>{title}</h2>
        <p className="summary">{summary}</p>
        <p>{advice}</p>
        {found.weeks !== null && (
          <p>{found.weeks === data.historyWeeks ? `최근 ${found.weeks}주 내내` : `최근 ${data.historyWeeks}주 가운데 ${found.weeks}주 동안`} AI 답변에 나왔어요.</p>
        )}
        <div className="share">
          <button onClick={share}>결과 보내기</button>
          <span role="status">{shared}</span>
        </div>
      </div>
      <h3>{found.kind === 'brand' ? 'AI별로 꺼냈는지' : 'AI별로 답변에 이 말이 나왔는지'}</h3>
      <ul className="answers">
        {data.answers.map((answer) => {
          const said = found.ais.includes(answer.id);
          const line = said && quote(answer.text, found.name);
          return (
            <li key={answer.id} className={said ? 'said' : ''}>
              <strong>{answer.name}</strong>
              <span>{said ? '꺼냄' : '안 꺼냄'}</span>
              {line && <q>{line}</q>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
