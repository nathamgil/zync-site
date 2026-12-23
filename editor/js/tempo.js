// Regras do projeto: linha do tempo, animação por keyframes e valores padrão. Sem tela, sem rede.
export const FPS = 30;
export const FORMATOS = { '9:16': [1080, 1920], '4:5': [1080, 1350], '16:9': [1920, 1080] };
export const formato = P => FORMATOS[P.ar] ? P.ar : '9:16';
export const tamanho = P => FORMATOS[formato(P)];
export const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
export const lim = (x, a, b) => Math.max(a, Math.min(b, x));
export const id = () => Math.random().toString(36).slice(2, 9);

// ---------- curvas ----------
const quica = x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };
function bezier([x1, y1, x2, y2], x) {
  let lo = 0, hi = 1, m = x;
  const f = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  for (let i = 0; i < 24; i++) { m = (lo + hi) / 2; f(x1, x2, m) < x ? lo = m : hi = m; }
  return f(y1, y2, m);
}
export const CURVAS = {
  suave: ['Suave', x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2],
  linear: ['Constante', x => x],
  entra: ['Acelera', x => x ** 3],
  sai: ['Freia', x => 1 - (1 - x) ** 3],
  passa: ['Passa e volta', x => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2],
  quica: ['Quica', quica],
  segura: ['Pula no fim', x => x < 1 ? 0 : 1],
};
export const curva = (c, x) => x <= 0 ? 0 : x >= 1 ? 1 : Array.isArray(c) ? bezier(c, x) : (CURVAS[c] || CURVAS.suave)[1](x);

export const PADRAO = {
  x: .5, y: .5, esc: 1, rot: 0, op: 1, vol: 0, mx: .5, my: .5, mw: .8, mh: .8, mraio: 0, msuave: 0,
  z: 1, fx: .5, fy: .5, tam: 70, w: .5, h: .1, raio: .2,
};
/** Valor da propriedade no instante t (segundos desde o começo do item). */
export function val(o, k, t) {
  const L = o.kf?.[k];
  if (!L?.length) return o[k] ?? PADRAO[k] ?? 0;
  if (t <= L[0].t) return L[0].v;
  for (let i = 1; i < L.length; i++) if (t < L[i].t) {
    const a = L[i - 1], b = L[i];
    return a.v + (b.v - a.v) * curva(a.c || 'suave', (t - a.t) / (b.t - a.t));
  }
  return L[L.length - 1].v;
}
export function poeKf(o, k, t, v, c) {
  o.kf ||= {}; const L = o.kf[k] ||= [], e = L.find(x => Math.abs(x.t - t) < 1 / FPS / 2);
  if (e) { e.v = v; if (c) e.c = c; } else { L.push({ t: r3(t), v, c: c || 'suave' }); L.sort((a, b) => a.t - b.t); }
}

// ---------- linha principal ----------
export const vel = g => g.v || 1, durSeg = g => (g.b - g.a) / vel(g);
export const midiaDe = (P, g) => g.m || P.video;
export const dur = P => P.video ? P.segs.reduce((s, g) => s + durSeg(g), 0) : 0;
export const ini = (P, i) => { let s = 0; for (let j = 0; j < i; j++) s += durSeg(P.segs[j]); return s; };
/** t da saída → [trecho, segundo no arquivo original, segundo desde o começo do trecho] */
export function onde(P, t) {
  let o = 0; const n = P.segs.length;
  for (let i = 0; i < n; i++) {
    const g = P.segs[i], d = durSeg(g);
    if (t < o + d - 1e-6 || i === n - 1) { const r = lim(t - o, 0, d); return [i, Math.min(g.a + r * vel(g), g.b - .001), r]; }
    o += d;
  }
  return [0, 0, 0];
}
/** segundo no arquivo original → t da saída, ou -1 se foi cortado */
export function saida(P, s, m, perto = 0) {
  let o = 0, r = -1;
  for (const g of P.segs) {
    if (midiaDe(P, g) === (m || P.video) && s >= g.a && s < g.b) { const t = o + (s - g.a) / vel(g); if (r < 0 || Math.abs(t - perto) < Math.abs(r - perto)) r = t; }
    o += durSeg(g);
  }
  return r;
}
/** Faz a mudança nos cortes e carrega camadas e sons junto com a cena em que estavam. */
export function comAncora(P, f) {
  const itens = [...(P.camadas || []), ...(P.sons || [])], D0 = dur(P);
  const anc = itens.map(c => { const [i, s] = onde(P, c.ini), g = P.segs[i]; return c.ini < .02 ? null : { m: midiaDe(P, g), s, depois: P.segs.slice(i + 1).map(x => [midiaDe(P, x), x.a]) }; });
  const cheias = itens.map(c => c.ini < .02 && c.ini + c.dur >= D0 - .1);
  f();
  const D1 = dur(P);
  itens.forEach((c, i) => {
    if (cheias[i]) { c.dur = r2(D1); return; }
    const a = anc[i]; if (!a) return;
    let t = saida(P, a.s, a.m, c.ini);
    for (let j = 0; t < 0 && j < a.depois.length; j++) t = saida(P, a.depois[j][1] + .001, a.depois[j][0], c.ini);
    c.ini = r2(t < 0 ? Math.max(0, Math.min(c.ini, D1 - c.dur)) : t);
  });
}

// ---------- legenda ----------
/** Palavras com tempo. Projeto antigo não tem o tempo de cada palavra: divide pelo tamanho (aproximado). */
export function palavras(c) {
  const t = (c.pt || '').trim().split(/\s+/).filter(Boolean);
  if (c.w?.length === t.length) return c.w.map((w, i) => [w[0], w[1], t[i]]);
  const n = t.reduce((s, x) => s + x.length + 1.5, 0) || 1, d = c.b - c.a; let a = c.a;
  return t.map(x => { const b = a + d * (x.length + 1.5) / n, r = [a, b, x]; a = b; return r; });
}
export function falaEm(P, i, s) {
  const m = midiaDe(P, P.segs[i]);
  return P.caps.findIndex(k => (k.m || P.video) === m && s >= k.a && s < k.b);
}
export const LEG = { estilo: 'classica', tam: 48, y: .82, cor: '#ffffff', destaque: '#ffe03c', caixaAlta: false, ligada: true, fonte: 'Montserrat' };
export const leg = P => ({ ...LEG, ...P.legenda });
export const VOZ = { tratar: true, limpar: 35, nivel: -16 };
export const voz = P => ({ ...VOZ, ...P.voz });

export function novoProjeto(titulo) {
  return { titulo, video: '', formato: 'cheio', ar: '9:16', headline: '', handle: '', musica: '', musicaLufs: -33, cor: false, mostrarEn: true, roteiro: '', segs: [{ a: 0, b: 1, z: 1, fx: .5, fy: .5 }], caps: [], camadas: [], sons: [], rev: 0 };
}
export const slugDe = n => n.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 54) || 'video';
