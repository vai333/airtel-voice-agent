import { BolnaWebCall } from '@bolna/web-call';
import { createScene } from './scene.js';
const AGENT = 'fc97c95c-93fd-498a-a4c2-c53ca5127c03', KEY = 'pk_9a9bfe2073fff5606858450dee0adb53'; // public widget key: limited to this site, 1 call at a time
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
document.querySelectorAll('.t').forEach(h => { const L = h.dataset.t.split('|'); h.setAttribute('aria-label', L.join(' ')); h.innerHTML = L.map(l => `<span aria-hidden="true" data-l="${l}">${l}</span>`).join(''); });

let world = { target: 0, volume: 0, live: false };
try { world = createScene($('#gl'), $$('#labels span')); } catch (e) { console.warn('3D scene unavailable', e); }

const secs = $$('main section');
$('#chap').innerHTML = secs.map((s, i) => `<a href="#${s.id || (s.id = 's' + i)}"><span>${s.dataset.name}</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle class="d" cx="12" cy="12" r="1.8"/><circle class="r" cx="12" cy="12" r="10"/></svg></a>`).join('');
const dots = $$('#chap a'), clamp = x => Math.min(1, Math.max(0, x)); const born = performance.now();
function scroll() {
  const y = scrollY, vh = innerHeight; let p = 0;
  secs.forEach((s, i) => {
    const top = s.offsetTop; if (i) p += clamp((y - (top - vh * .95)) / (vh * .8));
    const fill = i ? clamp((y - (top - vh * .5)) / (vh * .48)) : clamp((performance.now() - born - 500) / 1300);
    s.querySelectorAll('.t span').forEach((e, k) => e.style.setProperty('--f', clamp(fill * 1.5 - k * .4)));
    const on = y >= top - vh * .5 && (i === secs.length - 1 || y < secs[i + 1].offsetTop - vh * .5); dots[i].classList.toggle('on', on); on ? dots[i].setAttribute('aria-current', 'true') : dots[i].removeAttribute('aria-current');
    dots[i].querySelector('.r').style.strokeDashoffset = 63 * (1 - (on ? clamp((y - top + vh * .5) / s.offsetHeight) : 0));
  });
  world.target = p; if (performance.now() - born < 2600) requestAnimationFrame(scroll);
}
addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll); scroll();

// Balance
async function balance() {
  try {
    const r = await fetch('/api/balance'); if (!r.ok) throw 0; const { usd } = await r.json();
    $('#usd').textContent = '$' + usd.toFixed(2); $('#bal').classList.toggle('low', usd < .5); $('#bal').title = usd < .5 ? 'Balance is low. Calls may stop working soon.' : 'Bolna wallet balance';
  } catch { $('#usd').textContent = 'Unavailable'; }
}
balance(); setInterval(() => document.hidden || balance(), 30000);

// Test callers
const who = [
  { n: 'Kiran', d: 'Line fault, then a ticket', m: '9 1 0 0 0  0 0 2 0 4', l: '3 3 8 8', s: 'No internet since morning.' },
  { n: 'Rohit', d: 'Outage in the area', m: '9 1 0 0 0  0 0 2 0 1', l: '4 8 2 1', s: 'My fiber internet stopped.' },
  { n: 'Sneha', d: 'Data used up', m: '9 1 0 0 0  0 0 2 0 2', l: '1 1 3 7', s: 'My mobile data stopped.' }];
$('#who').insertAdjacentHTML('beforeend', who.map((w, i) => `<label class="opt"><input type="radio" name="w" value="${i}" ${i ? '' : 'checked'}><b>${w.n}</b><span>${w.d}</span></label>`).join(''));
const pick = i => { const w = who[i]; $('#cue').innerHTML = `<div>Problem<b>${w.s}</b></div><div>Mobile number<b>${w.m.replace('  ', '&ensp;')}</b></div><div>Last 4 digits<b>${w.l}</b></div>`; };
$('#who').addEventListener('change', e => pick(+e.target.value)); pick(0);

// Call
const call = new BolnaWebCall({ publicKey: KEY, agentId: AGENT, transcript: 'final' });
let phase = 'idle', clock, began = 0, failed = false;
const say = (a, b) => { $('#state').textContent = a; $('#sub').textContent = b; };
function ui(p) {
  phase = p; const busy = p !== 'idle';
  $$('.js-call').forEach(b => { b.classList.toggle('live', p === 'live'); b.classList.toggle('wait', p === 'wait'); b.querySelector('span').innerHTML = busy ? (p === 'live' ? 'End<br>the call' : 'Cancel') : 'Start<br>the call'; });
  world.live = p === 'live'; if (p !== 'live') world.volume = 0; $('#mute').hidden = p !== 'live'; if (!busy) { clearInterval(clock); $('#mute').setAttribute('aria-pressed', 'false'); $('#mute').textContent = 'Mute'; }
}
function lines() {
  const L = $('#log'), t = call.getTranscript(); L.hidden = !t.length; L.replaceChildren(...t.map(x => { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = x.role === 'user' ? 'You' : 'Maya'; if (x.role === 'user') p.className = 'u'; p.append(b, x.text); return p; })); L.scrollTop = L.scrollHeight;
}
const tick = () => { const s = Math.floor((Date.now() - began) / 1000); $('#sub').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} of 4:00`; };
const WHY = { microphone_denied: ['Microphone is blocked', 'Allow the microphone in your browser, then start again.'], at_capacity: ['The line is busy', 'Another call is running or the daily limit is reached. Try again in a minute.'], mint_failed: ['The call could not start', 'The balance may be too low, or this site is not allowed yet.'], connect_failed: ['Could not connect', 'Check your internet, then start again.'], call_rejected: ['The call was refused', 'Start again in a few seconds.'], autoplay_blocked: ['Sound is blocked', 'Allow sound for this page, then start again.'] };
call.on('call-start', () => { began = Date.now(); ui('live'); say('Maya is on the line', ''); tick(); clock = setInterval(tick, 500); });
call.on('volume-level', v => world.volume = Math.min(1, v * 2.2));
call.on('transcript', lines);
call.on('error', e => { failed = true; ui('idle'); say(...(WHY[e.code] || ['Something went wrong', 'Start the call again.'])); console.warn(e.code, e.message); });
call.on('call-end', () => { const s = Math.round((Date.now() - began) / 1000); ui('idle'); if (!failed) say('Call ended', began ? `It lasted ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}. The balance updates in a moment.` : 'The call was cancelled.'); for (const w of [4000, 15000, 40000]) setTimeout(balance, w); });
$$('.js-call').forEach(b => b.addEventListener('click', async () => {
  if (phase !== 'idle') { ui('idle'); say('Call ended', ''); return call.stop(); }
  failed = false; began = 0; $('#call').scrollIntoView(); $('#log').hidden = true; ui('wait'); say('Connecting', 'Allow the microphone if your browser asks.');
  try { await call.start(); } catch (e) { if (!failed) { failed = true; ui('idle'); say(...(WHY[e?.code] || ['Something went wrong', 'Start the call again.'])); } }
}));
$('#mute').addEventListener('click', () => { const m = !call.isMuted(); call.setMuted(m); $('#mute').setAttribute('aria-pressed', m); $('#mute').textContent = m ? 'Unmute' : 'Mute'; });
