import http from 'node:http';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

let server;

async function start() {
  await connectDB();

  server = http.createServer(app);
  server.listen(env.PORT, env.HOST, () => {
    console.log(`[server] OpsLedger API listening on http://${env.HOST}:${env.PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`[server] Received ${signal}, shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch((err) => {
  console.error('[server] Failed to start OpsLedger API:', err);
  process.exit(1);
});
