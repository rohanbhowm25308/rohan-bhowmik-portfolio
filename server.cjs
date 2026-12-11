'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { handler: chat } = require('./netlify/functions/rb-chat');
const root = path.join(__dirname, 'dist');
const publicFiles = new Map();
function indexFiles(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) indexFiles(file);
    if (entry.isFile()) publicFiles.set('/' + path.relative(root,file).split(path.sep).join('/'), file);
  }
}
indexFiles(root);
const types = {html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',mp3:'audio/mpeg',pdf:'application/pdf',ico:'image/x-icon'};
const mailSlots = new Map();
async function deliver(body, ip) {
  const form = new URLSearchParams(body);
  if (form.get('bot-field')) return 204;
  const fields = {};
  for (const [key,max] of Object.entries({name:120,email:254,subject:180,message:5000})) {
    fields[key] = (form.get(key) || '').trim();
    if (!fields[key] || fields[key].length > max) return 400;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) || /[\r\n]/.test(fields.subject)) return 400;
  if (!process.env.RESEND_API_KEY || !process.env.CONTACT_FROM_EMAIL) return 503;
  const now = Date.now();
  for (const [key,until] of mailSlots) if (until <= now) mailSlots.delete(key);
  if (mailSlots.has(ip) || mailSlots.size >= 1000) return 429;
  mailSlots.set(ip, now + 60000);
  const result = await fetch('https://api.resend.com/emails', {
    method:'POST', headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:process.env.CONTACT_FROM_EMAIL,to:['bhowmikrohan83@gmail.com'],reply_to:fields.email,subject:fields.subject,text:fields.name+' <'+fields.email+'>\n\n'+fields.message}),
    signal:AbortSignal.timeout(10000)
  });
  return result.ok ? 204 : 502;
}
http.createServer(async (req,res) => {
  function finish(status) {res.writeHead(status); res.end();}
  try {
    let route;
    try { route = decodeURIComponent(new URL(req.url,'http://localhost').pathname); }
    catch { return finish(400); }
    if (route === '/api/contact' || route === '/api/chat') {
      if (req.method !== 'POST') return finish(405);
      if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return finish(403);
      if (route === '/api/contact' && !req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')) return finish(415);
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 65536) return finish(413);
        chunks.push(chunk);
      }
      const body = Buffer.concat(chunks).toString('utf8');
      const ip = (process.env.RENDER && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress;
      if (route === '/api/contact') return finish(await deliver(body,ip));
      const result = await chat({httpMethod:req.method,headers:{...req.headers,'x-nf-client-connection-ip':ip},body});
      res.writeHead(result.statusCode,result.headers);
      return res.end(result.body);
    }
    if (!['GET','HEAD'].includes(req.method)) return finish(405);
    const file = publicFiles.get(route.endsWith('/') ? route+'index.html' : route);
    if (!file) return finish(404);
    res.setHeader('Content-Type',types[path.extname(file).slice(1)] || 'application/octet-stream');
    res.setHeader('Content-Length',fs.statSync(file).size);
    if (req.method === 'HEAD') return finish(200);
    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  } catch { if (!res.headersSent) finish(502); else res.destroy(); }
}).listen(process.env.PORT || 3000,'0.0.0.0');
