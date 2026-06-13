const { createServer } = require('http');
const next = require('next');
const { WebSocketServer } = require('ws');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

// Modern replacement for deprecated url.parse using WHATWG URL API
function parseUrl(urlStr) {
  const url = new URL(urlStr || '', 'http://localhost');
  const query = {};
  url.searchParams.forEach((value, key) => {
    if (query[key] !== undefined) {
      if (Array.isArray(query[key])) {
        query[key].push(value);
      } else {
        query[key] = [query[key], value];
      }
    } else {
      query[key] = value;
    }
  });
  return {
    pathname: url.pathname,
    query,
    search: url.search,
    path: url.pathname + url.search,
    href: url.pathname + url.search
  };
}

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parseUrl(req.url);
    handle(req, res, parsedUrl);
  });

  // Create the WebSocket server without attaching it to the HTTP server automatically
  const wss = new WebSocketServer({ noServer: true });

  wss.on('connection', (ws) => {
    console.log('Client connected to /api/ws');
    ws.on('message', (data) => {
      console.log('WS message received:', data.toString());
    });
    ws.send(JSON.stringify({ type: 'connected', service: 'FundForge Realtime' }));
  });

  // Manually handle the 'upgrade' event to avoid interfering with Next.js HMR
  server.on('upgrade', (req, socket, head) => {
    const { pathname } = new URL(req.url || '', 'http://localhost');

    if (pathname === '/api/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
    // For other paths, we let the request pass. 
    // In a custom server, Next.js HMR might still struggle, 
    // but this prevents the 'ws' library from explicitly rejecting them.
  });

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, (err) => {
    if (err) throw err;
    console.log(`> Ready on http://localhost:${PORT}`);
  });
});
