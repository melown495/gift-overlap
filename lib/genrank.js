const BASE = 'https://www.genrank.com/api/v2';

// 키는 서버 함수에서만 읽는다.
export async function genrank(path) {
  const response = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GenRank ${response.status} ${path}`);
  return response.json();
}
