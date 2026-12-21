#!/usr/bin/env node
/*  THUMBIVA relay — zero dependencies (Node 14+).
 *  Run:  node server.js        (PORT=9000 node server.js to change the port)
 *  It (1) relays every message between all connected pages and (2) serves the three pages,
 *  so every laptop just opens  http://<this-laptop-ip>:8080/f3 | /f2 | /math  and the link is automatic.
 */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const PORT = +process.env.PORT || 8080, DIR = __dirname;
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const PAGES = { '/f3': 'F3.html', '/f2': 'F2.html', '/math': 'F2_real_math.html' };
const clients = new Set();

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const file = PAGES[url] || (/^\/[\w.-]+\.html$/.test(url) ? url.slice(1) : null);
  if (file) {
    fs.readFile(path.join(DIR, file), (err, buf) => {
      if (err) { res.writeHead(404); res.end('Not found: ' + file); return; }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(buf);
    });
    return;
  }
  if (url === '/') {
    const host = req.headers.host || ('localhost:' + PORT);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><meta charset=utf-8><title>THUMBIVA relay</title><body style="background:#000;color:#FFF8E7;font:15px monospace;padding:40px">
<h2 style="color:#F3D77A;letter-spacing:.3em">THUMBIVA RELAY · ${clients.size} PAGE(S) CONNECTED</h2>
<p><a style="color:#D4AF37" href="/f3">Laptop 1 → F3 Command Host</a></p>
<p><a style="color:#D4AF37" href="/f2">Laptop 2 → F2 Flight Ops (3D)</a></p>
<p><a style="color:#D4AF37" href="/math">Laptop 3 → Math Core</a></p>
<p style="color:#9A8C73">Other laptops: replace “${host.split(':')[0]}” with this laptop’s LAN IP.</p></body>`);
    return;
  }
  res.writeHead(404); res.end('Not found');
});

function frame(str) {
  const p = Buffer.from(str), n = p.length; let h;
  if (n < 126) h = Buffer.from([0x81, n]);
  else if (n < 65536) { h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(n, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([h, p]);
}
function broadcast(from, msg) {
  const f = frame(msg);
  for (const c of clients) if (c !== from && !c.socket.destroyed && c.socket.writableLength < 16e6) c.socket.write(f);
}
function parse(c) {
  for (;;) {
    const b = c.buf; if (b.length < 2) return;
    const fin = !!(b[0] & 0x80), op = b[0] & 15, masked = !!(b[1] & 0x80); let len = b[1] & 127, off = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
    if (len > 32e6) { c.socket.destroy(); return; }
    const ml = masked ? 4 : 0; if (b.length < off + ml + len) return;
    let payload = Buffer.from(b.subarray(off + ml, off + ml + len));
    if (masked) { const mk = b.subarray(off, off + 4); for (let i = 0; i < payload.length; i++) payload[i] ^= mk[i & 3]; }
    c.buf = b.subarray(off + ml + len);
    if (op === 8) { c.socket.end(Buffer.from([0x88, 0])); return; }
    if (op === 9) { c.socket.write(Buffer.concat([Buffer.from([0x8A, payload.length]), payload])); continue; }
    if (op === 0 || op === 1 || op === 2) {
      c.frag.push(payload);
      if (fin) { const msg = Buffer.concat(c.frag).toString('utf8'); c.frag = []; broadcast(c, msg); }
    }
  }
}
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  socket.setNoDelay(true);
  const c = { socket, buf: Buffer.alloc(0), frag: [] };
  clients.add(c);
  console.log(`+ page connected (${clients.size}) from ${req.socket.remoteAddress}`);
  socket.on('data', d => { c.buf = Buffer.concat([c.buf, d]); parse(c); });
  const gone = () => { if (clients.delete(c)) console.log(`- page left (${clients.size})`); };
  socket.on('close', gone); socket.on('error', gone);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  THUMBIVA relay is running on port ' + PORT + '\n');
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  const hosts = ['localhost', ...ips];
  hosts.forEach(h => console.log(`  http://${h}:${PORT}/f3   /f2   /math`));
  console.log('\n  Open /f3 on laptop 1, /f2 on laptop 2, /math on laptop 3 (use this laptop\'s IP on the others).\n');
});
