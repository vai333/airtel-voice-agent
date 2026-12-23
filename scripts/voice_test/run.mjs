// Places a real web call to the agent and speaks a scripted caller (macOS `say`).
// Usage: node run.mjs <scenario id>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import puppeteer from 'puppeteer-core';
const here = import.meta.dirname, root = path.join(here, '../..');
const env = Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const id = process.argv[2], sc = JSON.parse(fs.readFileSync(path.join(here, 'scenarios.json')))[id];
const agent = fs.readFileSync(path.join(root, sc.broken ? 'agent_id_broken.txt' : 'agent_id.txt'), 'utf8').trim();
const raw = path.join(here, 'raw'); fs.mkdirSync(raw, { recursive: true });
sc.steps.forEach((s, i) => execFileSync('say', ['-v', 'Rishi', '-r', '150', '--file-format=WAVE', '--data-format=LEI16@48000', '-o', path.join(raw, `${id}_${i}.wav`), s.say]));
const page = `<script src="https://cdn.jsdelivr.net/gh/bolna-ai/web-call@v3.2.0/dist/bolna-web-call.min.js"></script><button id=b>call</button><script>
const steps=${JSON.stringify(sc.steps)}; window.result={events:[]}; let i=0,quiet=0,playing=false,heard=false;
b.onclick=async()=>{ const ctx=new AudioContext(); const mix=ctx.createGain();
 const bufs=await Promise.all(steps.map((s,k)=>fetch('/${id}_'+k+'.wav').then(r=>r.arrayBuffer()).then(x=>ctx.decodeAudioData(x))));
 navigator.mediaDevices.getUserMedia=async()=>{const d=ctx.createMediaStreamDestination();mix.connect(d);return d.stream};
 const call=new BolnaWebCall({sessionUrl:'/session',transcript:'final'}); const log=(t,d)=>result.events.push([Date.now(),t,d]);
 call.on('call-start',()=>{log('start');setTimeout(()=>{log('cap','cost cap');call.stop()},${Number(process.env.CAP || 52000)})}); call.on('error',e=>{log('error',e.code+': '+e.message);result.done=true});
 call.on('volume-level',v=>{if(v>=0.02)heard=true;quiet=v<0.02?quiet+1:0});
 call.on('call-end',e=>{log('end',e.reason);result.reason=e.reason;result.lines=call.getTranscript();result.done=true});
 window.stopCall=()=>call.stop();
 setInterval(()=>{ if(playing||i>=steps.length||!heard||quiet<6)return; const t=call.getTranscript(); const k=t.findLastIndex(l=>l.role==='user');
  const said=t.slice(k+1).filter(l=>l.role==='assistant').map(l=>l.text).join(' '); if(!new RegExp(steps[i].when,'i').test(said))return;
  playing=true; const s=ctx.createBufferSource(); s.buffer=bufs[i]; s.connect(mix); log('caller',steps[i].say); s.onended=()=>{playing=false;heard=false;quiet=0}; s.start(); i++; },100);
 await call.start(); result.runId=call.getRunId(); };</script>`;
const srv = http.createServer(async (q, r) => {
  if (q.url === '/session') { const x = await fetch('https://api.bolna.ai/web-call/session', { method: 'POST', headers: { Authorization: `Bearer ${env.BOLNA_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ agent_id: agent }) }); const t = await x.text(); if (!x.ok) console.log('session', x.status, t.slice(0, 400)); r.writeHead(x.status, { 'Content-Type': 'application/json' }); return r.end(t); }
  if (/^\/\d+_\d+\.wav$/.test(q.url)) return r.end(fs.readFileSync(path.join(raw, q.url.slice(1))));
  r.setHeader('Content-Type', 'text/html'); r.end(page);
}).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const br = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const pg = await br.newPage(); pg.on('pageerror', e => console.log('pageerror', e.message));
await pg.goto(`http://localhost:${srv.address().port}/`, { waitUntil: 'load' }); await pg.click('#b');
const end = Date.now() + 110000; let res;
while (Date.now() < end) { await new Promise(r => setTimeout(r, 1000)); res = await pg.evaluate(() => window.result); if (res.done) break; }
if (!res.done) { console.log('TIMEOUT: agent did not hang up'); await pg.evaluate(() => window.stopCall()); await new Promise(r => setTimeout(r, 1500)); res = await pg.evaluate(() => window.result); }
await br.close(); srv.close();
const t0 = res.events[0]?.[0]; console.log(`# ${id} ${sc.title} | run ${res.runId} | ended: ${res.reason}`);
for (const [t, k, d] of res.events) console.log(((t - t0) / 1000).toFixed(1) + 's', k, d ?? '');
for (const l of res.lines ?? []) console.log(`${l.role === 'user' ? 'CALLER' : 'AGENT '}: ${l.text}`);
let ex; for (let n = 0; n < 12; n++) { ex = await (await fetch(`https://api.bolna.ai/executions/${res.runId}`, { headers: { Authorization: `Bearer ${env.BOLNA_API_KEY}` } })).json(); if (ex.status === 'completed') break; await new Promise(r => setTimeout(r, 2000)); }
fs.writeFileSync(path.join(raw, `run_${id}.json`), JSON.stringify({ res, ex }, null, 1));
console.log(JSON.stringify({ status: ex.status, duration: ex.conversation_duration ?? ex.conversation_time, cost: ex.total_cost, hangup: ex.telephony_data?.hangup_reason, ttfa: ex.latency_data?.time_to_first_audio, llm: ex.latency_data?.llm?.turns }).slice(0, 3500));
