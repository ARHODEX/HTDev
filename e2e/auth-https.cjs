// Loopback TLS terminator for the production Web authentication journey.
const { createServer } = require('node:https');
const { request } = require('node:http');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');
const dir = mkdtempSync(join(tmpdir(), 'dx-auth-tls-'));
const key = join(dir, 'key.pem');
const cert = join(dir, 'cert.pem');
try {
  execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',key,'-out',cert], {stdio:'ignore'});
  createServer({key:readFileSync(key), cert:readFileSync(cert)}, (incoming, outgoing) => {
    const upstream = request({
      hostname:'127.0.0.1', port:3012, path:incoming.url, method:incoming.method,
      headers:{...incoming.headers, host:'localhost:3013','x-forwarded-host':'localhost:3013','x-forwarded-proto':'https','x-forwarded-for':'127.0.0.1','x-real-ip':'127.0.0.1','x-dx-proxy-secret':process.env.INTERNAL_PROXY_SECRET,'x-dx-correlation':'','x-dx-correlation-signature':''},
    }, response => {
      outgoing.writeHead(response.statusCode, response.headers);
      response.pipe(outgoing);
    });
    upstream.on('error', () => { outgoing.writeHead(502); outgoing.end(); });
    incoming.pipe(upstream);
  }).listen(3013,'127.0.0.1');
} finally { rmSync(dir, {recursive:true, force:true}); }
