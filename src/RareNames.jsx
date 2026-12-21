export default function RareNames({ names, answers, onPick }) {
  const byAi = answers
    .map((answer) => ({ ...answer, names: names.filter((g) => g.ais[0] === answer.id).map((g) => g.name) }))
    .filter((answer) => answer.names.length > 0);
  if (byAi.length === 0) return null;
  return (
    <section>
      <h2>AI 한 곳만 꺼낸 이름</h2>
      <p>덜 겹치는 후보예요. 한 곳만 말한 만큼 사기 전에 직접 확인해 보세요. 이름을 누르면 답변을 볼 수 있어요.</p>
      <dl className="rare">
        {byAi.map((answer) => (
          <div key={answer.id}>
            <dt>{answer.name}</dt>
            <dd className="names">
              {answer.names.slice(0, 8).map((name) => <button key={name} onClick={() => onPick(name)}>{name}</button>)}
            </dd>
            {answer.sources.length > 0 && <dd className="sources">이 답변이 참고한 곳: {answer.sources.join(', ')}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}
