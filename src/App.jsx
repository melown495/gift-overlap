import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { SCENES } from '../lib/scenes.js';
import { findGift, level, rareNames } from '../lib/overlap.js';
import { weekLabel } from './week.js';
import Result from './Result.jsx';
import RareNames from './RareNames.jsx';
import Count from './Count.jsx';

const MAX_LENGTH = 30;

function readUrl() {
  const params = new URLSearchParams(location.search);
  const scene = params.get('scene') ?? '';
  return {
    scene: Object.hasOwn(SCENES, scene) ? scene : 'parents',
    gift: (params.get('gift') ?? '').trim().slice(0, MAX_LENGTH),
  };
}

export default function App() {
  const [{ scene, gift }, setPage] = useState(readUrl);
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
    const onBack = () => {
      const page = readUrl();
      setPage(page);
      setDraft(page.gift);
    };
    addEventListener('popstate', onBack);
    return () => removeEventListener('popstate', onBack);
  }, []);

  const pickScene = (id) => {
    setPage({ scene: id, gift: '' });
    setDraft('');
    // 결과를 보던 중이면 뒤로 가기로 그 결과에 돌아갈 수 있게 한다.
    history[gift ? 'pushState' : 'replaceState'](null, '', `?${new URLSearchParams({ scene: id })}`);
  };

  const check = (name) => {
    flushSync(() => {
      setDraft(name);
      setPage({ scene, gift: name });
    });
    // 뒤로 가기로 직전 결과에 돌아갈 수 있게 주소를 남긴다.
    if (name !== gift) history.pushState(null, '', `?${new URLSearchParams({ scene, gift: name })}`);
    // 휴대폰에서는 결과가 화면 아래에 있어서 바로 보이게 옮긴다.
    document.getElementById('result')?.scrollIntoView();
  };
  const { data } = state;
  const found = data && gift ? findGift(gift, data) : null;

  return (
    <>
      <header>
        <div className="wrap">
          <h1>겹침주의보</h1>
          <p>AI가 추천해 준 그 선물, 다른 사람도 똑같이 추천받았을지 몰라요. 사기 전에 AI&nbsp;6곳 중 몇 곳이 꺼낸 이름인지 확인하세요.</p>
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
                <input type="radio" name="scene" checked={scene === id} onChange={() => pickScene(id)} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          <label htmlFor="gift">사려는 선물</label>
          <div className="search">
            <input id="gift" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={MAX_LENGTH} autoComplete="off" placeholder={`예: ${SCENES[scene].example}`} />
            <button disabled={draft.trim().length < 2}>확인</button>
          </div>
        </form>

        {data && (
          <p className="source">
            {weekLabel(data.week)} 측정 · 출처: <a href={`https://www.genrank.com/ko-kr/c/${SCENES[scene].category}`}>GenRank.com</a>
            <br />AI에게 던진 질문: “{data.question}”
          </p>
        )}
        {state.status === 'loading' && <p className="notice" role="status">이번 주 AI 답변을 불러오는 중이에요.</p>}
        {state.status === 'error' && (
          <div className="notice" role="alert">
            <p>지금은 GenRank.com 데이터를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.</p>
            <button onClick={() => setAttempt(attempt + 1)}>다시 시도</button>
          </div>
        )}
        {data && !gift && <TopNames groups={data.groups} total={data.answers.length} onPick={check} />}
        {found && <Result key={`${scene}/${gift}`} found={found} data={data} scene={SCENES[scene]} />}
        {data && gift && !found && (
          <p className="notice" id="result" role="status">
            ‘{gift}’만으로는 확인하기 어려워요. {SCENES[scene].example}처럼 브랜드나 품목 이름을 두 글자 이상으로 넣어 주세요.
          </p>
        )}
        {data && <RareNames names={rareNames(data)} answers={data.answers} onPick={check} />}
        {data && gift && <TopNames groups={data.groups} total={data.answers.length} onPick={check} />}
      </main>
      <footer>
        <div className="wrap">
          <p>AI 답변에 나온 횟수만 셉니다. 실제로 선물이 겹칠 확률이나 품질, 판매 순위를 뜻하지 않아요. 이름 묶기와 겹침 판정은 이 서비스가 한 것으로, GenRank.com의 평가가 아닙니다.</p>
        </div>
      </footer>
    </>
  );
}

function TopNames({ groups, total, onPick }) {
  const top = groups.filter((g) => ['warning', 'advisory'].includes(level(g.ais.length, total))).slice(0, 5);
  if (top.length === 0) return null;
  return (
    <section>
      <h2>이번 주에 여러 AI가 꺼낸 이름</h2>
      <ul className="top">
        {top.map((g) => (
          <li key={g.name}>
            <button onClick={() => onPick(g.name)}>
              <span>{g.name}</span>
              <Count count={g.ais.length} total={total} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
