const BASE = 'https://www.genrank.com/api/v2';

// 키는 서버 함수에서만 읽는다.
export async function genrank(path, wait = 7000) {
  const response = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` },
    signal: AbortSignal.timeout(wait),
  });
  if (!response.ok) throw new Error(`GenRank ${response.status} ${path}`);
  return response.json();
}

const AI_NAMES = {
  'serpapi/naver-ai-mode': '네이버 AI탭',
  'serpapi/naver-ai-overview': '네이버 AI 브리핑',
  'serpapi/google-ai-overview': '구글 AI 개요',
};
const PROVIDER_NAMES = { anthropic: 'Claude', google: 'Gemini', openai: 'ChatGPT' };
export const aiName = (id, name = id) => AI_NAMES[id] ?? PROVIDER_NAMES[id.split('/')[0]] ?? name;
