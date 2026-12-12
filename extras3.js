/* extras3.js - Cielo ambiental: tono según la hora local y fase lunar de hoy (cálculo local, sin red, sin datos personales).
   Se quita borrando su <script> en index.html. No modifica nada existente. */
(() => {
'use strict';
const DAY = 864e5, SYNODIC = 29.530588853, REF_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // luna nueva de referencia (UTC)
const PHASES = ['Luna nueva', 'Luna creciente', 'Cuarto creciente', 'Gibosa creciente', 'Luna llena', 'Gibosa menguante', 'Cuarto menguante', 'Luna menguante'];
const TINT = { amanecer: 'linear-gradient(#ff9e6b,#7a5cff)', dia: 'linear-gradient(#7fc8ff,#ffe9a6)', atardecer: 'linear-gradient(#ff6b6b,#3b2a6b)', noche: 'linear-gradient(#0a1230,#000)' };

/* Fase lunar: f = fracción del ciclo sinódico (0 = nueva, 0.5 = llena). Precisión aproximada de ±0,5 días. */
function moonInfo(t) {
  const age = ((((t - REF_NEW_MOON) / DAY) % SYNODIC) + SYNODIC) % SYNODIC;
  const f = age / SYNODIC;
  return { age, frac: f, illum: (1 - Math.cos(2 * Math.PI * f)) / 2, name: PHASES[Math.floor(f * 8 + 0.5) % 8] };
}

/* Disco lunar en SVG: la parte iluminada es la región entre el limbo y el terminador elíptico. */
function moonSVG(t) {
  const m = moonInfo(t), r = 20, f = Math.min(m.frac, 1 - m.frac), c = Math.cos(2 * Math.PI * f);
  const rx = Math.abs(r * c).toFixed(2), sweep = c > 0 ? 0 : 1;
  const lit = `M0,${-r} A${r},${r} 0 0 1 0,${r} A${rx},${r} 0 0 ${sweep} 0,${-r} Z`;
  const flip = m.frac > 0.5 ? ' transform="scale(-1 1)"' : '';
  return `<svg viewBox="-24 -24 48 48" width="44" height="44" aria-hidden="true"><circle r="${r}" fill="#1a2550"/><g${flip}><path d="${lit}" fill="#f3e6b0"/></g></svg>`;
}

/* Tono del cielo según la hora local del usuario. */
function skyPhase(h) {
  return h >= 5 && h < 8 ? 'amanecer' : h >= 8 && h < 17 ? 'dia' : h >= 17 && h < 20 ? 'atardecer' : 'noche';
}

function apply() {
  const now = Date.now(), ph = skyPhase(new Date(now).getHours());
  document.documentElement.dataset.sky = ph;

  let sky = document.getElementById('xsSky');
  if (!sky) {
    sky = document.createElement('div');
    sky.id = 'xsSky';
    sky.setAttribute('aria-hidden', 'true');
    sky.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;opacity:.07;';
    document.body.appendChild(sky);
  }
  sky.style.background = TINT[ph];

  // La luna va dentro de la píldora .brand (en flujo normal), nunca como capa fija sobre el contenido.
  const brand = document.querySelector('.brand');
  let mo = document.getElementById('xsMoon');
  if (brand && !mo) {
    mo = document.createElement('span');
    mo.id = 'xsMoon';
    mo.style.cssText = 'display:inline-flex;align-items:center;margin-left:8px;vertical-align:middle;line-height:0;';
    brand.appendChild(mo);
  }
  if (mo) {
    const m = moonInfo(now);
    mo.innerHTML = moonSVG(now).replace('width="44" height="44"', 'width="22" height="22"');
    mo.setAttribute('role', 'img');
    mo.setAttribute('aria-label', m.name + ', ' + Math.round(m.illum * 100) + '% iluminada');
  }
}

window.XS = { moonInfo, moonSVG, skyPhase }; // expuesto para depurar; no lo usa otro código
apply();
setInterval(apply, 60000);
})();
