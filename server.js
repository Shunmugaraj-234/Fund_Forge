const { createServer } = require('http');
const next = require('next');
const { WebSocketServer, WebSocket } = require('ws');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => handle(req, res));
  const wss = new WebSocketServer({ server, path: '/api/ws' });

  wss.on('connection', (ws: any) => {
    ws.on('message', (data: any) => {
      console.log('WS message', data.toString());
    });
    ws.send(JSON.stringify({ type: 'connected' }));
  });

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => {
    console.log(`> Ready on http://localhost:${PORT}`);
  });
});
