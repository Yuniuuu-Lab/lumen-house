import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export async function demoServer() {
  const html = await readFile(new URL('../dist/demo.html', import.meta.url));
  return createServer((req, res) => {
    const head = req.method === 'HEAD';
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    if (req.method !== 'GET' && !head) {
      res.writeHead(405);
      res.end();
      return;
    }
    if (!['/', '/demo.html'].includes(req.url)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': html.length });
    res.end(head ? undefined : html);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await demoServer();
  server.on('error', () => {
    console.error('Local preview port unavailable. Open dist/demo.html directly.');
    process.exitCode = 1;
  });
  server.listen(4173, '127.0.0.1', () =>
    console.log('Local demo only · http://127.0.0.1:4173 · Ctrl+C to stop'),
  );
}
