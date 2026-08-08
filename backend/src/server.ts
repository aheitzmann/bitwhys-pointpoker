import Fastify from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import path from 'path';
import { SessionManager } from './sessionManager';

const app = Fastify({ logger: true });

app.register(cors, { origin: '*' });
app.register(rateLimit, {
  max: 1000,
  timeWindow: '1 minute'
});
app.register(fastifyWebsocket);

app.register(async function (fastify) {
  fastify.get('/ws', { websocket: true }, (socket: any, req: any) => {
    SessionManager.handleConnection(socket);
  });
});

app.get('/health', async () => {
  return { status: 'ok' };
});

// Serve frontend static files
app.register(fastifyStatic, {
  root: path.join(__dirname, '../../frontend/dist'),
  prefix: '/',
});

// SPA fallback for react-router
app.setNotFoundHandler((request, reply) => {
  if (request.url.startsWith('/api') || request.url.startsWith('/ws')) {
    reply.status(404).send({ error: 'Not found' });
  } else {
    reply.sendFile('index.html');
  }
});

const start = async () => {
  try {
    const port = process.env.PORT ? parseInt(process.env.PORT) : 3001;
    await app.listen({ port, host: '0.0.0.0' });
    console.log(`Server listening at http://localhost:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
