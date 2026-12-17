import { createServer } from 'vite';
import { startApiServer } from './app';

async function main() {
  const apiPort = Number(process.env.API_PORT || 3001);
  const apiServer = startApiServer(apiPort);
  console.log(`API listening on http://localhost:${apiServer.port}`);

  const vite = await createServer({
    configFile: 'vite.config.ts',
    server: {
      port: Number(process.env.PORT || 5173),
      proxy: {
        '/api': {
          target: `http://localhost:${apiServer.port}`,
          changeOrigin: true,
        },
      },
    },
  });

  await vite.listen();
  console.log('djanitor ready:');
  vite.printUrls();
}

main().catch((err) => {
  console.error('Failed to start dev server:', err);
  process.exit(1);
});
