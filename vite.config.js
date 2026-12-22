import { defineConfig, loadEnv } from 'vite';

// 개발 서버에서도 배포 환경과 같은 api 함수를 그대로 쓴다.
const devServer = {
  name: 'dev-server',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const { pathname } = new URL(req.originalUrl, 'http://localhost');
      if (/^\/(@|src\/|lib\/|node_modules\/|.*\.\w+$)/.test(pathname)) return next();
      const { GET } = await server.ssrLoadModule(pathname === '/api/gift' ? '/api/gift.js' : '/api/page.js');
      const response = await GET({ url: `http://${req.headers.host}${req.originalUrl}` });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    });
  },
};

export default defineConfig(({ mode }) => {
  process.env.GENRANK_API_KEY ??= loadEnv(mode, process.cwd(), 'GENRANK_').GENRANK_API_KEY;
  return {
    appType: 'custom',
    plugins: [devServer],
    build: {
      // 한글 글꼴 조각이 CSS에 통째로 들어가지 않게 한다.
      assetsInlineLimit: 0,
      // 서버가 그리는 화면에서 바로 부를 수 있게 이름을 고정한다.
      rollupOptions: { input: 'src/app.js', output: { entryFileNames: 'assets/app.js', assetFileNames: 'assets/[name][extname]' } },
    },
  };
});
