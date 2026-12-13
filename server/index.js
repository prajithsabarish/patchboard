import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDatabase } from './db.js';

const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '127.0.0.1';
const staticDir = fileURLToPath(new URL('../dist/', import.meta.url));

try {
  const { client, issues } = await openDatabase();
  const server = createApp(issues, { staticDir }).listen(port, host, () => {
    console.log('Patchboard API listening on http://' + host + ':' + port);
  });
  server.on('error', async (error) => {
    console.error('Unable to start the HTTP listener:', error.code);
    await client.close();
    process.exitCode = 1;
  });
  function shutdown() {
    server.close(async () => { await client.close(); });
  }
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
} catch (error) {
  console.error('Unable to connect to MongoDB:', error.name, 'Check MONGODB_URI and database access.');
  process.exitCode = 1;
}
