// Som: a mesma mixagem é ouvida na prévia e gravada no vídeo final.
import { durSeg, vel, midiaDe, dur, ini, voz, val } from './tempo.js';
export const TAXA = 48000;
const db = x => 10 ** (x / 20);

// ---------- FFT ----------
function fazFFT(n) {
  const cos = new Float32Array(n / 2), sen = new Float32Array(n / 2), rev = new Uint32Array(n), b = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sen[i] = Math.sin(2 * Math.PI * i / n); }
  for (let i = 0; i < n; i++) { let r = 0; for (let j = 0; j < b; j++) if (i >> j & 1) r |= 1 << (b - 1 - j); rev[i] = r; }
  return (re, im, inv) => {
    for (let i = 0; i < n; i++) if (rev[i] > i) { let t = re[i]; re[i] = re[rev[i]]; re[rev[i]] = t; t = im[i]; im[i] = im[rev[i]]; im[rev[i]] = t; }
    for (let s = 2; s <= n; s <<= 1) {
      const h = s >> 1, p = n / s;
      for (let i = 0; i < n; i += s) for (let j = 0, k = 0; j < h; j++, k += p) {
        const c = cos[k], w = inv ? sen[k] : -sen[k], x = i + j, y = x + h, tr = re[y] * c - im[y] * w, ti = re[y] * w + im[y] * c;
        re[y] = re[x] - tr; im[y] = im[x] - ti; re[x] += tr; im[x] += ti;
      }
    }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  };
}
const respira = () => new Promise(r => setTimeout(r));

const NF = 1024, HF = 256, BF = NF / 2 + 1, JF = Float32Array.from({ length: NF }, (_, i) => Math.sqrt(.5 - .5 * Math.cos(2 * Math.PI * i / NF)));
let FF = null;
/** Aprende o ruído constante do arquivo (ar-condicionado, rua): o piso de cada frequência. */
export function pisoRuido(x) {
  FF ||= fazFFT(NF); const q = Math.floor((x.length - NF) / HF) + 1; if (q < 8) return null; const passo = Math.max(1, Math.floor(q / 400)), am = Array.from({ length: BF }, () => []), re = new Float32Array(NF), im = new Float32Array(NF);
  for (let f = 0; f < q; f += passo) { let e = 0; for (let i = 0; i < NF; i++) { re[i] = x[f * HF + i] * JF[i]; im[i] = 0; e += re[i] * re[i]; } if (e < 1e-9) continue; FF(re, im); for (let k = 0; k < BF; k++) am[k].push(Math.hypot(re[k], im[k])); }
  return am[0].length ? am.map(L => { L.sort((a, b) => a - b); return L[Math.floor(L.length * .15)] * 1.6; }) : null;
}
/** Abaixa só o ruído aprendido, no pedaço [a, b) do arquivo. */
export function limpar(x, piso, forca, a, b) {
  const ini = Math.max(0, a - 24576), fim = Math.min(x.length, b + NF), sai = new Float32Array(b - a), re = new Float32Array(NF), im = new Float32Array(NF), g0 = new Float32Array(BF).fill(1), g = new Float32Array(BF), min = db(-24 * forca / 100), peso = 1 + 1.5 * forca / 100;
  for (let o = ini - NF + HF; o < fim; o += HF) {
    for (let i = 0; i < NF; i++) { re[i] = (x[o + i] || 0) * JF[i]; im[i] = 0; }
    FF(re, im);
    for (let k = 0; k < BF; k++) { const m = Math.hypot(re[k], im[k]) + 1e-9; g[k] = Math.max(min, Math.min(1, 1 - (peso * piso[k] / m) ** 2)); }
    for (let k = 0; k < BF; k++) { let v = (g[Math.max(0, k - 1)] + g[k] * 2 + g[Math.min(BF - 1, k + 1)]) / 4; v = g0[k] = v > g0[k] ? g0[k] * .3 + v * .7 : g0[k] * .8 + v * .2; re[k] *= v; im[k] *= v; if (k && k < NF / 2) { re[NF - k] *= v; im[NF - k] *= v; } }
    if (o + NF <= a) continue; FF(re, im, true);
    for (let i = Math.max(0, a - o); i < NF && o + i < b; i++) sai[o + i - a] += re[i] * JF[i] / 2;
  }
  return sai;
}

/** Muda a velocidade sem mudar o tom da voz (WSOLA). */
export function esticar(x, v) {
  if (Math.abs(v - 1) < .001) return x;
  const N = 1536, H = N / 2, B = 480, n = Math.round(x.length / v), y = new Float32Array(n + N), jan = new Float32Array(N);
  for (let i = 0; i < N; i++) jan[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N);
  let ant = 0;
  for (let o = 0; o < n; o += H) {
    const alvo = Math.round(o * v); let m = alvo;
    if (o) {
      let melhor = -Infinity; const ref = ant + H;
      for (let c = Math.max(0, alvo - B); c <= alvo + B; c += 4) {
        let s = 0, e = 1e-6;
        for (let i = 0; i < H; i += 8) { const a = x[ref + i] || 0, b = x[c + i] || 0; s += a * b; e += b * b; }
        s /= Math.sqrt(e); if (s > melhor) { melhor = s; m = c; }
      }
    }
    for (let i = 0; i < N; i++) y[o + i] += (x[m + i] || 0) * (o === 0 && i < H ? 1 : jan[i]);
    ant = m;
  }
  return y.subarray(0, n);
}

// ---------- nível em LUFS (ITU BS.1770) ----------
export function lufs(canais) {
  const f = (x, b0, b1, b2, a1, a2) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], r = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = r; y[i] = r; } return y; };
  const K = canais.map(c => f(f(c, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585), 1, -2, 1, -1.99004745483398, .99007225036621));
  const N = 19200, H = 4800, L = [];
  for (let o = 0; o + N <= K[0].length; o += H) { let e = 0; for (const c of K) for (let i = o; i < o + N; i++) e += c[i] * c[i]; L.push(e / N); }
  const l = e => -.691 + 10 * Math.log10(e + 1e-12), med = A => A.reduce((s, x) => s + x, 0) / A.length;
  const a = L.filter(e => l(e) > -70); if (!a.length) return -70;
  const p = l(med(a)) - 10; return l(med(a.filter(e => l(e) > p)));
}

/** Limitador com antecipação: segura picos sem distorcer. */
export function limitar(canais, teto) {
  const n = canais[0].length, A = 240, g = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) { let p = 0; for (const c of canais) p = Math.max(p, Math.abs(c[i])); if (p > teto) g[i] = teto / p; }
  let m = 1; const solta = 1 / (TAXA * .12);
  for (let i = 0; i < n; i++) { m = Math.min(g[i], m + solta); g[i] = m; }
  for (let i = n - 2; i >= 0; i--) g[i] = Math.min(g[i], g[i + 1] + 1 / A);
  for (const c of canais) for (let i = 0; i < n; i++) c[i] *= g[i];
}

// ---------- efeitos sonoros feitos aqui, sem arquivo de terceiros ----------
const acaso = s => () => { s = Math.imul(s ^ s >>> 15, 1 | s); s ^= s + Math.imul(s ^ s >>> 7, 61 | s); return ((s ^ s >>> 14) >>> 0) / 2147483648 - 1; };
const gera = (d, f) => { const n = Math.round(d * TAXA), y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = f(i / TAXA, i / n); return y; };
const passaBanda = (d, freq, env, q = .25) => { const r = acaso(7); let a = 0, b = 0; return gera(d, (t, u) => { const f = 2 * Math.sin(Math.PI * Math.min(freq(u), 7000) / TAXA); a += f * b; const h = r() - a - q * b; b += f * h; return b * env(u); }); };
const S = (f, t) => Math.sin(2 * Math.PI * f * t);
export const EFEITOS = {
  passagem: ['Passagem de ar', () => passaBanda(.55, u => 300 + 3800 * Math.sin(Math.PI * u) ** 2, u => Math.sin(Math.PI * u) ** 2 * .7)],
  estalo: ['Estalo (pop)', () => gera(.12, t => S(420 + 900 * Math.exp(-t * 60), t) * Math.exp(-t * 45) * .8)],
  clique: ['Clique', () => { const r = acaso(3); return gera(.04, t => (r() * .5 + S(2400, t) * .5) * Math.exp(-t * 220)); }],
  impacto: ['Impacto grave', () => { const r = acaso(5); let l = 0; return gera(1.3, t => { l += .06 * (r() - l); return (S(48 + 60 * Math.exp(-t * 18), t) * .85 + l * 1.4 * Math.exp(-t * 14)) * Math.exp(-t * 3.6) * Math.min(1, t * 900); }); }],
  subida: ['Subida de tensão', () => { const r = passaBanda(1.8, u => 200 + 5200 * u * u, u => u ** 2 * .5 * Math.min(1, (1 - u) * 30)); for (let i = 0, f = 0; i < r.length; i++) { const u = i / r.length; f += (180 + 700 * u * u) / TAXA; r[i] += Math.sin(2 * Math.PI * f) * u ** 2 * .18 * Math.min(1, (1 - u) * 30); } return r; }],
  sino: ['Sino de acerto', () => gera(1.1, t => (S(1318.5, t) + .5 * S(2637, t) + .25 * S(3951, t)) * Math.exp(-t * 5) * .4 * Math.min(1, t * 400))],
  camera: ['Câmera', () => { const r = acaso(9); return gera(.2, t => r() * (Math.exp(-t * 90) + (t > .09 ? .8 * Math.exp(-(t - .09) * 110) : 0)) * .6); }],
  erro: ['Erro', () => gera(.42, t => (Math.sign(S(155, t)) * .25 + S(155, t) * .2) * (t < .17 || t > .22 ? 1 : 0) * Math.min(1, (.42 - t) * 40))],
  coracao: ['Coração', () => gera(.7, t => S(58, t) * (Math.exp(-(((t - .06) / .035) ** 2)) + .8 * Math.exp(-(((t - .3) / .04) ** 2))) * .95)],
  digitar: ['Digitação', () => { const r = acaso(11), h = [0, .11, .19, .31, .4, .52, .6, .73]; return gera(.85, t => { let s = 0; for (const x of h) if (t >= x) s += Math.exp(-(t - x) * 260); return r() * s * .45; }); }],
};
const cacheEf = {};
export const efeito = n => cacheEf[n] ||= (EFEITOS[n]?.[1] || (() => new Float32Array(1)))();

// ---------- mixagem ----------
export class Mesa {
  constructor(fonte) { this.fonte = fonte; this.brutos = new Map(); this.limpos = new Map(); this.monos = new Map(); this.esticados = new Map(); }
  /** canais do arquivo em 48 kHz, ou null se não tem som */
  bruto(nome) {
    if (!this.brutos.has(nome)) this.brutos.set(nome, (async () => {
      if (nome.startsWith('sfx:')) return [efeito(nome.slice(4))];
      let d; try { d = await this.fonte.som(nome); } catch { d = null; }
      if (!d) return null;
      try { const b = await new OfflineAudioContext(1, 1, TAXA).decodeAudioData(d); return Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i)); } catch { return null; }
    })());
    return this.brutos.get(nome);
  }
  /** voz em um canal, só do pedaço pedido; a limpeza é feita e guardada em blocos de 5 s */
  async mono(nome, limpeza, a, b) {
    if (!this.monos.has(nome)) this.monos.set(nome, (async () => { const c = await this.bruto(nome); if (!c) return null; const x = c.length > 1 ? c[0].map((v, i) => (v + c[1][i]) / 2) : c[0]; return { x, piso: pisoRuido(x) }; })());
    const m = await this.monos.get(nome); if (!m) return null; b = Math.min(b, m.x.length); if (b <= a) return new Float32Array(0); if (!limpeza || !m.piso) return m.x.subarray(a, b);
    const B = 5 * TAXA, r = new Float32Array(b - a); for (let i = Math.floor(a / B); i * B < b; i++) { const k = `${nome}|${limpeza}|${i}`, o = i * B; let p = this.limpos.get(k); if (!p) { if (this.limpos.size > 240) this.limpos.clear(); this.limpos.set(k, p = limpar(m.x, m.piso, limpeza, o, Math.min(o + B, m.x.length))); await respira(); } const u = Math.max(a, o), v = Math.min(b, o + p.length); r.set(p.subarray(u - o, v - o), u - a); }
    return r;
  }
  estica(x, v, k) {
    if (Math.abs(v - 1) < .001) return x;
    if (!this.esticados.has(k)) { if (this.esticados.size > 40) this.esticados.clear(); this.esticados.set(k, esticar(x, v)); }
    return this.esticados.get(k);
  }
  async mixar(P) {
    const D = dur(P), n = Math.max(1, Math.round(D * TAXA)), V = voz(P), fala = new Float32Array(n), limpeza = V.tratar ? +V.limpar : 0;
    for (let i = 0; i < P.segs.length; i++) {
      const g = P.segs[i], nome = midiaDe(P, g); if (!nome || g.mudo) continue;
      const a = Math.round(g.a * TAXA), b = Math.round(g.b * TAXA), x = await this.mono(nome, limpeza, a, b); if (!x) continue;
      const y = this.estica(x, vel(g), [nome, limpeza, a, b, vel(g)].join('|'));
      const o = Math.round(ini(P, i) * TAXA), q = Math.min(y.length, Math.round(durSeg(g) * TAXA), n - o), F = 720, G = 960, vg = db(g.db || 0);
      for (let j = 0; j < q; j++) fala[o + j] += y[j] * vg * Math.min(1, j / F, (q - j) / G);
    }
    let vz = fala;
    if (V.tratar) {
      const c = new OfflineAudioContext(1, n, TAXA), s = c.createBufferSource(), bf = c.createBuffer(1, n, TAXA);
      bf.copyToChannel(fala, 0); s.buffer = bf; let u = s;
      const fil = (type, f, Q, g) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = Q; if (g) x.gain.value = g; u.connect(x); u = x; };
      fil('highpass', 90, .7); fil('lowpass', 13000, .7); fil('peaking', 220, 1.1, -2.5); fil('peaking', 3000, 1.3, 3); fil('peaking', 7200, 2, -2);
      const k = c.createDynamicsCompressor(); k.threshold.value = -24; k.ratio.value = 3; k.knee.value = 8; k.attack.value = .006; k.release.value = .18;
      u.connect(k); k.connect(c.destination); s.start(); vz = (await c.startRendering()).getChannelData(0);
      // o compressor do navegador atrasa 6 ms: devolve ao lugar para a boca não descolar
      const at = Math.round(.006 * TAXA), r = new Float32Array(n); r.set(vz.subarray(at)); vz = r;
    }
    const E = new Float32Array(n), Dd = new Float32Array(n), nv = lufs([vz, vz]), gv = nv > -60 ? db(V.nivel - nv) : 1;
    for (let i = 0; i < n; i++) E[i] = Dd[i] = vz[i] * gv;
    limitar([E, Dd], .84);
    // envelope da fala, para abaixar a música
    const PASSO = 480, env = new Float32Array(Math.ceil(n / PASSO) + 1); let e = 0;
    for (let i = 0; i < env.length; i++) { let s = 0; for (let j = i * PASSO; j < Math.min(n, (i + 1) * PASSO); j++) s += E[j] * E[j]; const falando = Math.sqrt(s / PASSO) > .02 ? 1 : 0; e = falando > e ? Math.min(1, e + .12) : Math.max(0, e - .022); env[i] = e; }
    const soma = (c, o, q, f) => { const a = c[0], b = c[1] || c[0], i0 = Math.max(0, -o); for (let i = i0; i < q && o + i < n; i++) { const g = f(i); if (g) { E[o + i] += (a[i] || 0) * g; Dd[o + i] += (b[i] || 0) * g; } } };
    if (P.musica) {
      const c = await this.bruto(P.musica);
      if (c) {
        const t = c[0].length, de = Math.round(Math.min(P.musicaDe ?? 20, t / TAXA / 2) * TAXA), nm = this['l' + P.musica] ??= lufs([c[0], c[1] || c[0]]), g = db((P.musicaLufs ?? -33) - nm), ab = 1 - db(-(P.abaixar ?? 6));
        const a = c[0], b = c[1] || c[0], fi = .3 * TAXA, fo = TAXA;
        for (let i = 0; i < n; i++) { const p = (de + i) % t, x = i / PASSO, k = x | 0, en = env[k] + (env[k + 1] - env[k] || 0) * (x - k), v = g * (1 - ab * en) * Math.min(1, i / fi, (n - i) / fo); E[i] += a[p] * v; Dd[i] += b[p] * v; }
      }
    }
    for (const s of P.sons || []) {
      const c = await this.bruto(s.midia); if (!c) continue;
      const de = Math.round((s.de || 0) * TAXA), q = Math.round(s.dur * TAXA), g = db(s.db ?? -8), fi = Math.max(1, (s.entra || .005) * TAXA), fo = Math.max(1, (s.sai || .02) * TAXA);
      soma(c.map(x => x.subarray(de)), Math.round(s.ini * TAXA), q, i => g * Math.min(1, i / fi, (q - i) / fo));
    }
    for (const s of P.camadas || []) if (s.tipo === 'video' && !s.oculta && (s.vol > 0 || s.kf?.vol)) {
      const c = await this.bruto(s.midia); if (!c) continue;
      const v = s.v || 1, de = Math.round((s.de || 0) * TAXA), q = Math.round(s.dur * TAXA), corte = c.map((x, j) => this.estica(x.subarray(de, de + Math.ceil(q * v)), v, [s.midia, j, de, q, v].join('|')));
      let g = 0; soma(corte, Math.round(s.ini * TAXA), q, i => { if (i % 480 === 0) g = val(s, 'vol', i / TAXA); return g * Math.min(1, i / 720, (q - i) / 960); });
    }
    limitar([E, Dd], .84);
    const b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: TAXA }); b.copyToChannel(E, 0); b.copyToChannel(Dd, 1);
    return { buffer: b, lufs: lufs([E, Dd]) };
  }
}
