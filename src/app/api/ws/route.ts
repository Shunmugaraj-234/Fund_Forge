import { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  const upgradeHeader = req.headers.get('upgrade');
  if (upgradeHeader !== 'websocket') {
    return new Response('Expected websocket', { status: 400 });
  }
  // WebSocket upgrade is handled by a dedicated WS server in production.
  return new Response('WebSocket endpoint', { status: 426 });
}
