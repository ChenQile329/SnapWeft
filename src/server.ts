import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { board, states } from '../examples/board/index.js';

export async function start(port = 0) {
  const css = readFileSync(new URL('../../examples/board/style.css', import.meta.url));
  const server = createServer((req, res) => {
    const route = req.url ?? '/';
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
    if (route === '/style.css') {
      res.writeHead(200, {'Content-Type':'text/css; charset=utf-8'}).end(css);
      return;
    }
    const state = states.find(id => route === '/' + id || (route === '/' && id === 'list'));
    if (!state) return void res.writeHead(404).end('Unknown fixture');
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(board(state));
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing loopback address');
  return {
    url: 'http://127.0.0.1:' + address.port,
    close: () => new Promise<void>(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    })
  };
}
