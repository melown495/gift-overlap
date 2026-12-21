import { useEffect, useState } from 'react';
import { SCENES } from '../lib/scenes.js';
import { findGift, rareNames } from '../lib/overlap.js';
import Result from './Result.jsx';
import RareNames from './RareNames.jsx';

const params = new URLSearchParams(location.search);
const firstScene = Object.hasOwn(SCENES, params.get('scene') ?? '') ? params.get('scene') : 'parents';

export default function App() {
  const [scene, setScene] = useState(firstScene);
  const [gift, setGift] = useState(params.get('gift') ?? '');
  const [draft, setDraft] = useState(gift);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    fetch(`/api/gift?scene=${scene}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((data) => setState({ status: 'ready', data }))
      .catch(() => controller.signal.aborted || setState({ status: 'error' }));
    return () => controller.abort();
  }, [scene, attempt]);

  useEffect(() => {
    const next = new URLSearchParams({ scene, ...(gift && { gift }) });
    history.replaceState(null, '', `?${next}`);
  }, [scene, gift]);

  const check = (name) => {
    setDraft(name);
    setGift(name);
  };
  const { data } = state;
  const found = data && gift ? findGift(gift, data) : null;

  return (
    <>
      <header>
        <div className="wrap">
          <h1>겹침주의보</h1>
          <p>AI가 추천해 준 그 선물, 다른 사람도 똑같이 추천받았을지 몰라요. 사기 전에 AI 6곳 중 몇 곳이 꺼낸 이름인지 확인하세요.</p>
        </div>
      </header>
      <main className="wrap">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            check(draft.trim());
          }}
        >
          <fieldset>
            <legend>어떤 선물인가요?</legend>
            {Object.entries(SCENES).map(([id, { label }]) => (
              <label key={id} className="scene">
                <input type="radio" name="scene" checked={scene === id} onChange={() => { setScene(id); check(''); }} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          <label htmlFor="gift">사려는 선물</label>
          <div className="search">
            <input id="gift" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={30} autoComplete="off" placeholder={`예: ${SCENES[scene].example}`} />
            <button disabled={draft.trim().length < 2}>확인</button>
          </div>
        </form>

        {state.status === 'loading' && <p className="notice" role="status">이번 주 AI 답변을 불러오는 중이에요.</p>}
        {state.status === 'error' && (
          <div className="notice" role="alert">
            <p>지금은 GenRank.com 데이터를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.</p>
            <button onClick={() => setAttempt(attempt + 1)}>다시 시도</button>
          </div>
        )}
        {data && !gift && <TopNames groups={data.groups} total={data.answers.length} onPick={check} />}
        {found && <Result found={found} data={data} scene={SCENES[scene]} />}
        {data && <RareNames names={rareNames(data)} answers={data.answers} />}
      </main>
      <footer>
        <div className="wrap">
          {data && (
            <p>
              <strong>{data.week} 주 · 출처: <a href={`https://www.genrank.com/ko-kr/c/${SCENES[scene].category}`}>GenRank.com</a></strong>
              <br />AI들에게 던진 질문: “{data.question}”
            </p>
          )}
          <p>AI 답변에 나온 횟수만 셉니다. 실제로 선물이 겹칠 확률이나 품질, 판매 순위를 뜻하지 않아요. 이름 묶기와 겹침 판정은 이 서비스가 한 것으로, GenRank.com의 평가가 아닙니다.</p>
        </div>
      </footer>
    </>
  );
}

function TopNames({ groups, total, onPick }) {
  const top = groups.filter((g) => g.ais.length >= 3).slice(0, 5);
  if (top.length === 0) return null;
  return (
    <section>
      <h2>이번 주에 여러 AI가 꺼낸 이름</h2>
      <ul className="top">
        {top.map((g) => (
          <li key={g.name}>
            <button onClick={() => onPick(g.name)}>
              <span>{g.name}</span>
              <span>{total}곳 중 {g.ais.length}곳</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
