const { JSDOM } = require('jsdom');
const fs = require('fs');
const W = process.env.WORK_DIR || '/home/claude/work/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

function make({ voiceKey = null, xtVoice = '1', targetOffset = 9500 }) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'http://localhost/index.html', runScripts: 'outside-only' });
  const w = dom.window;
  const store = {};
  w.localStorage.setItem('x', '1'); w.localStorage.clear();
  if (voiceKey !== null) w.localStorage.setItem('voiceEnabled', voiceKey);
  w.localStorage.setItem('xt_voice', xtVoice);
  w.fetch = () => Promise.resolve({ headers: { get: () => null } });
  w.matchMedia = () => ({ matches: false });
  w.requestAnimationFrame = cb => setTimeout(cb, 16);
  w.cancelAnimationFrame = id => clearTimeout(id);
  w.vibrations = [];
  w.navigator.vibrate = p => { w.vibrations.push(p); return true; };
  w.spoken = [];
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  w.speechSynthesis = { cancel() {}, speak(u) { w.spoken.push(u.text); } };
  w.getCountdownTarget = () => new Date(Date.now() + targetOffset);
  return { dom, w };
}

const errors = [];
const run = (w) => { ['extras.js', 'extras2.js', 'extras3.js'].forEach(f => { try { w.eval(fs.readFileSync(W + f, 'utf8')); } catch (e) { errors.push(f + ': ' + e.message); } }); };

// --- 1) Carga conjunta sin errores; overlay duplicado eliminado
{
  const { w } = make({});
  run(w);
  ok(errors.length === 0, 'extras.js + extras2.js + extras3.js cargan sin excepciones' + (errors.length ? ' -> ' + errors.join('; ') : ''));
  ok(w.document.querySelector('.xt-big') === null, 'ya no existe el overlay duplicado .xt-big de extras.js');
  ok(w.document.getElementById('xhFab') && w.document.querySelector('.xt-fab'), 'los dos botones flotantes siguen presentes');
  ok(w.document.getElementById('xsSky') && w.document.getElementById('xsMoon'), 'extras3 crea capa de cielo y luna');
  ok(w.document.documentElement.dataset.sky, 'extras3 fija data-sky en <html>');
  ok(w.XS && typeof w.XS.moonInfo === 'function', 'API de extras3 expuesta para depuración');
  w.close();
}

// --- 2) Voz: index.html con voz activa (sin clave o "true") => extras2 NO habla
for (const vk of [null, 'true']) {
  const { w } = make({ voiceKey: vk, xtVoice: '1', targetOffset: 9500 });
  run(w);
  setTimeout(() => {}, 0);
  ok(true, `(voz principal ${vk === null ? 'sin clave' : vk}) preparado`);
  w._check = w.spoken.length;
}

// --- 3) Voz principal apagada ('false') y voz de extras activa => extras2 SÍ habla
const pending = [];
function waitAndCheck(label, vk, expectSpeak) {
  return new Promise(res => {
    const { w } = make({ voiceKey: vk, xtVoice: '1', targetOffset: 9500 });
    run(w);
    setTimeout(() => {
      const n = w.spoken.filter(t => /^\d+$/.test(t)).length;
      if (expectSpeak) ok(n > 0, `${label}: extras2 habla la cuenta (${n} locuciones)`);
      else ok(n === 0, `${label}: extras2 NO habla (evita duplicado, ${n} locuciones)`);
      w.close(); res();
    }, 1300);
  });
}
(async () => {
  await waitAndCheck('voz principal activa (sin clave)', null, false);
  await waitAndCheck('voz principal activa ("true")', 'true', false);
  await waitAndCheck('voz principal apagada ("false")', 'false', true);

  // --- 4) Vibración de la cuenta final sin overlay visual
  {
    const { w } = make({ targetOffset: 9500 });
    run(w);
    await new Promise(r => setTimeout(r, 1300));
    ok(w.vibrations.length > 0, `vibración de cuenta final activa (${w.vibrations.length} avisos)`);
    ok(w.document.querySelector('.xt-big') === null, 'sin overlay visual durante la cuenta');
    w.close();
  }

  // --- 5) Funciones puras de extras3: fases lunares conocidas y SVG válido
  {
    const { w } = make({}); run(w);
    const X = w.XS;
    const nm = X.moonInfo(Date.UTC(2024, 0, 11, 11, 57));
    ok(nm.illum < 0.02 && nm.name === 'Luna nueva', `luna nueva 11-ene-2024: ${nm.name}, ${(nm.illum*100).toFixed(1)}% iluminada`);
    const fm = X.moonInfo(Date.UTC(2024, 0, 25, 17, 54));
    ok(fm.illum > 0.98 && fm.name === 'Luna llena', `luna llena 25-ene-2024: ${fm.name}, ${(fm.illum*100).toFixed(1)}% iluminada`);
    const q = X.moonInfo(Date.UTC(2024, 1, 2, 0, 0));
    ok(q.name.includes('Cuarto') || q.name.includes('Gibosa') || q.name.includes('Luna'), `fase intermedia 2-feb-2024: ${q.name}`);
    let bad = 0;
    for (let i = 0; i <= 200; i++) { const t = Date.UTC(2026, 0, 1) + i * 0.148 * 864e5; const s = X.moonSVG(t); if (/NaN|undefined/.test(s)) bad++; }
    ok(bad === 0, 'SVG lunar sin NaN en 200 muestras del ciclo');
    ok([X.skyPhase(6), X.skyPhase(12), X.skyPhase(18), X.skyPhase(22), X.skyPhase(3)].join() === 'amanecer,dia,atardecer,noche,noche', 'tono del cielo por hora: 6,12,18,22,3');
    const dec31 = X.moonInfo(Date.UTC(2026, 11, 31, 12));
    console.log(`INFO 31-dic-2026 12:00 UTC: ${dec31.name}, ${(dec31.illum*100).toFixed(0)}% iluminada, edad ${dec31.age.toFixed(1)} días`);
    w.close();
  }

  console.log(fails === 0 && errors.length === 0 ? '\nTODO OK' : `\nFALLOS: ${fails}, errores de carga: ${errors.length}`);
  process.exit(fails === 0 && errors.length === 0 ? 0 : 1);
})();