import { SCENES } from '../lib/scenes.js';
import { groupByBrand } from '../lib/overlap.js';

const BASE = 'https://www.genrank.com/api/v2';
const WEEKS = 9;

const AI_NAMES = {
  'serpapi/naver-ai-mode': '네이버 AI탭',
  'serpapi/naver-ai-overview': '네이버 AI 브리핑',
  'serpapi/google-ai-overview': '구글 AI 개요',
};
const PROVIDER_NAMES = { anthropic: 'Claude', google: 'Gemini', openai: 'ChatGPT' };
const aiName = (model) => AI_NAMES[model.model_id] ?? PROVIDER_NAMES[model.model_id.split('/')[0]] ?? model.name;

async function genrank(path) {
  const response = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GenRank ${response.status} ${path}`);
  return response.json();
}

const json = (body, status, cache) =>
  Response.json(body, { status, headers: { 'Cache-Control': cache } });

export async function GET(request) {
  const id = new URL(request.url, 'http://localhost').searchParams.get('scene');
  if (!Object.hasOwn(SCENES, id ?? '')) return json({ error: 'unknown_scene' }, 400, 'no-store');
  const { slug } = SCENES[id];
  try {
    const [results, history] = await Promise.all([
      genrank(`/questions/${slug}/results?language=ko`),
      // 주별 기록은 곁들이는 정보라 실패해도 본 결과는 보여 준다.
      genrank(`/questions/${slug}/history?language=ko&weeks=${WEEKS}`).then((h) => (h.points && h.entities ? h : null)).catch(() => null),
    ]);
    const answered = results.responses.filter((r) => r.status === 'ok');
    if (answered.length === 0) throw new Error(`답한 AI가 없음 ${slug}`);
    const body = {
      question: results.question.text,
      week: results.week_start,
      historyWeeks: history ? new Set(history.points.map((p) => p.week_start)).size : 0,
      groups: groupByBrand(answered, history ?? undefined),
      answers: answered.map((r) => ({
        id: r.model_id,
        name: aiName(results.models.find((m) => m.model_id === r.model_id) ?? { model_id: r.model_id, name: r.model_id }),
        text: r.response_text ?? '',
        sources: [...new Set((r.citations ?? []).map((c) => c.domain))].slice(0, 3),
      })),
    };
    // 순위는 주 1회 바뀐다. 12시간 저장하면 상황 12개에 하루 약 48건으로 일요일 한도(100건) 안이다.
    return json(body, 200, 'public, max-age=300, s-maxage=43200, stale-while-revalidate=604800');
  } catch (error) {
    console.error(error);
    return json({ error: 'genrank_unavailable' }, 502, 'no-store');
  }
}
