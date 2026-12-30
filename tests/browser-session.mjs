import { once } from 'node:events';
import { get } from 'node:http';
import { duplexPair } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import { chromium } from 'playwright';
import { server } from '../prototype/server.mjs';

// In a sandbox without listening sockets, connect the HTTP client and the same
// server in process. The server still parses the request and serves files from disk.
async function inProcessRequest(url, method = 'GET') {
  const [client, socket] = duplexPair();
  server.emit('connection', socket);
  try {
    const request = get(url, { method, createConnection: () => client });
    const [response] = await once(request, 'response');
    return { status: response.statusCode, headers: response.headers, body: await buffer(response) };
  } finally {
    client.destroy();
    socket.destroy();
  }
}

export async function browserSession(port, viewport, path = '/') {
  const origin = 'http://127.0.0.1:' + port;
  let url = origin + path;
  let inProcess = false;
  try {
    await once(server.listen(port, '127.0.0.1'), 'listening');
  } catch (error) {
    if (error.code !== 'EPERM') throw error;
    inProcess = true;
    console.error('Local listen denied. Using in-process HTTP and single-process Chromium.');
  }
  let browser;
  const close = async () => {
    server.close();
    await browser?.close();
  };
  try {
    browser = await chromium.launch(inProcess ? { args: ['--single-process', '--disable-gpu'] } : {});
    const context = await browser.newContext({ viewport });
    if (inProcess) {
      // Playwright only intercepts the first request in a redirect chain.
      if (path === '/') {
        const { status, headers } = await inProcessRequest(url);
        if (status !== 302 || headers.location !== '/prototype/game.html') throw Error('Invalid game redirect');
        url = origin + headers.location;
      }
      await context.route(origin + '/**', async route => {
        const request = route.request();
        await route.fulfill(await inProcessRequest(request.url(), request.method()));
      });
    }
    return { context, close, url };
  } catch (error) {
    await close();
    throw error;
  }
}
