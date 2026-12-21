import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// 개발 서버에서도 배포 환경과 같은 api/gift.js를 그대로 쓴다.
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api/gift', async (req, res) => {
      const { GET } = await server.ssrLoadModule('/api/gift.js');
      const response = await GET({ url: req.originalUrl });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    });
  },
};

export default defineConfig(({ mode }) => {
  process.env.GENRANK_API_KEY ??= loadEnv(mode, process.cwd(), 'GENRANK_').GENRANK_API_KEY;
  // 한글 글꼴 조각이 CSS에 통째로 들어가지 않게 한다.
  return { plugins: [react(), devApi], build: { assetsInlineLimit: 0 } };
});
