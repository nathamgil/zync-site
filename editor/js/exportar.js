// Prévia ao vivo e geração do vídeo final. Os dois usam o mesmo Motor (imagem) e a mesma Mesa (som).
import { Motor, precisa, carregarFontes, lerCube } from './imagem.js';
import { LeitorQuadros, escreverMP4 } from './mp4.js';
import { TAXA } from './som.js';
import { FPS, dur, tamanho, onde, midiaDe, vel } from './tempo.js';

const espera = ms => new Promise(r => setTimeout(r, ms));
const evento = (el, nomes, ms) => new Promise(ok => { const f = () => { clearTimeout(t); nomes.forEach(n => el.removeEventListener(n, f)); ok(); }, t = setTimeout(f, ms); nomes.forEach(n => el.addEventListener(n, f)); });

/** Vídeos do navegador, usados na prévia. */
export class Pool {
  constructor(fonte) { this.fonte = fonte; this.m = new Map(); }
  async pega(q) {
    let e = this.m.get(q.papel); const k = q.nome + (q.est ? '|e' : '');
    if (!e || e.k !== k) {
      if (e) { e.v.pause(); e.v.removeAttribute('src'); e.v.load(); }
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; this.m.set(q.papel, e = { v, k });
      e.pronto = (async () => { v.src = await this.fonte.url(q.nome, q.est); v.load(); await evento(v, ['loadeddata', 'error'], 15000); e.erro = v.error || v.readyState < 2; })();
    }
    return e;
  }
  item(e) { return { src: e.v, w: e.v.videoWidth, h: e.v.videoHeight, ver: null }; }
  /** parado: espera cada vídeo chegar no quadro certo */
  async parado(L) {
    const r = new Map(), usa = new Set(L.map(q => q.papel)); for (const [p, e] of this.m) if (!usa.has(p)) e.v.pause();
    await Promise.all(L.map(async q => { const e = await this.pega(q); await e.pronto; if (e.erro) return; const v = e.v; v.pause(); const t = Math.min(q.t + .001, Math.max(0, (v.duration || 1e9) - .01)); if (Math.abs(v.currentTime - t) > .004) { const s = evento(v, ['seeked', 'error'], 4000); v.currentTime = t; await s; } else if (v.seeking) await evento(v, ['seeked'], 4000); if (v.videoWidth) r.set(q.papel, this.item(e)); }));
    return r;
  }
  /** tocando: os vídeos seguem o relógio do som */
  tocando(L, proximos) {
    const r = new Map(), usa = new Set(L.map(q => q.papel));
    for (const [p, e] of this.m) if (!usa.has(p) && !e.v.paused) e.v.pause();
    for (const q of L) { this.pega(q); const e = this.m.get(q.papel), v = e.v; if (v.readyState < 1) continue; if (v.playbackRate !== q.v) v.playbackRate = q.v; const d = v.currentTime - q.t, fim = q.t >= (v.duration || 1e9) - .05; if (Math.abs(d) > .18 && !v.seeking && !fim) v.currentTime = q.t; if (v.paused && !fim) v.play().catch(() => {}); if (v.readyState >= 2 && v.videoWidth) r.set(q.papel, this.item(e)); }
    for (const q of proximos) if (!usa.has(q.papel)) { this.pega(q); const v = this.m.get(q.papel).v; if (v.readyState >= 1 && !v.seeking && Math.abs(v.currentTime - q.t) > .05) v.currentTime = q.t; }
    return r;
  }
  proximos(P, t) {
    const L = [], [i, , r] = onde(P, t), g = P.segs[i], n = P.segs[i + 1]; if (n && (g.b - g.a) / vel(g) - r < 2 && !(P.segs[i].tr?.tipo && r < P.segs[i].tr.d)) L.push({ papel: 'p' + (i + 1) % 2, nome: midiaDe(P, n), t: n.a, est: n.est });
    for (const c of P.camadas || []) if (c.tipo === 'video' && !c.oculta && c.ini > t && c.ini - t < 2) L.push({ papel: 'c' + c.id, nome: c.midia, t: c.de || 0, est: c.est });
    return L;
  }
  parar() { for (const e of this.m.values()) e.v.pause(); }
  fechar() { for (const e of this.m.values()) { e.v.pause(); e.v.removeAttribute('src'); e.v.load(); } this.m.clear(); }
}

/** Imagens e LUTs carregadas, divididas entre prévia e exportação. */
export class Acervo {
  constructor(fonte) { this.fonte = fonte; this.imagens = new Map(); this.luts = new Map(); this.falhou = new Set(); }
  async garantir(P) {
    const im = new Set((P.camadas || []).filter(c => c.tipo === 'imagem').map(c => c.midia)), lt = new Set([P.corr, ...P.segs.map(g => g.cor), ...(P.camadas || []).map(c => c.cor)].map(c => c?.lut).filter(Boolean)); let novo = false;
    for (const n of im) if (!this.imagens.has(n) && !this.falhou.has(n)) try { let b = await createImageBitmap(await this.fonte.blob(n)); const f = 2560 / Math.max(b.width, b.height); if (f < 1) b = await createImageBitmap(b, { resizeWidth: Math.round(b.width * f), resizeHeight: Math.round(b.height * f), resizeQuality: 'high' }); this.imagens.set(n, { src: b, w: b.width, h: b.height, ver: 1 }); novo = true; } catch { this.falhou.add(n); }
    for (const n of lt) if (!this.luts.has(n) && !this.falhou.has(n)) try { this.luts.set(n, lerCube(await (await this.fonte.blob(n)).text())); novo = true; } catch { this.falhou.add(n); }
    return novo;
  }
  poe(motor) { for (const [n, l] of this.luts) if (!motor.luts.has(n)) motor.poeLut(n, l); }
}

class LeitorElemento {
  constructor(url) { this.url = url; }
  async abrir() { const v = this.v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = this.url; v.load(); await evento(v, ['loadeddata', 'error'], 20000); if (v.error || v.readyState < 2) throw Error('Não consegui abrir um dos vídeos.'); return this; }
  async quadro(t) { const v = this.v, x = Math.min(t + .001, v.duration - .01); if (Math.abs(v.currentTime - x) > .002) { const s = evento(v, ['seeked', 'error'], 8000); v.currentTime = x; await s; } return { src: v, w: v.videoWidth, h: v.videoHeight, ver: null }; }
  fechar() { this.v.removeAttribute('src'); this.v.load(); }
}
class LeitorDireto {
  constructor(l) { this.l = l; }
  async abrir() { this.r = new LeitorQuadros(this.l.ler, this.l.tamanho); await this.r.abrir(); await this.r.quadro(0); return this; }
  async quadro(t) {
    const q = await this.r.quadro(t), g = this.r.f.giro; if (!g) return { src: q, w: q.displayWidth, h: q.displayHeight, ver: q.timestamp };
    if (this.ver !== q.timestamp) { const vira = g % 180 !== 0, w = vira ? q.displayHeight : q.displayWidth, h = vira ? q.displayWidth : q.displayHeight; this.c ||= new OffscreenCanvas(w, h); const x = this.c.getContext('2d'); x.setTransform(1, 0, 0, 1, w / 2, h / 2); x.rotate(g * Math.PI / 180); x.drawImage(q, -q.displayWidth / 2, -q.displayHeight / 2); this.ver = q.timestamp; }
    return { src: this.c, w: this.c.width, h: this.c.height, ver: this.ver };
  }
  fechar() { this.r.fechar(); }
}

async function codificaSom(buffer) {
  if (!window.AudioEncoder) throw Error('Este navegador não grava som em MP4. Use o Chrome atualizado.');
  const cfg = { codec: 'mp4a.40.2', sampleRate: TAXA, numberOfChannels: 2, bitrate: 192000 }; if (!(await AudioEncoder.isConfigSupported(cfg)).supported) throw Error('Este navegador não grava som AAC. Use o Chrome no Windows ou no Android.');
  const am = []; let asc = null, erro = null; const e = new AudioEncoder({ output: (c, m) => { if (m?.decoderConfig?.description && !asc) { const d = m.decoderConfig.description; asc = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); } const d = new Uint8Array(c.byteLength); c.copyTo(d); am.push(d); }, error: x => { erro = x; } }); e.configure(cfg);
  const N = 4096, a = buffer.getChannelData(0), b = buffer.getChannelData(1), tot = buffer.length + 4096;
  for (let o = 0; o < tot; o += N) { if (erro) throw erro; const d = new Float32Array(N * 2); if (o < a.length) { d.set(a.subarray(o, o + N), 0); d.set(b.subarray(o, o + N), N); } const x = new AudioData({ format: 'f32-planar', sampleRate: TAXA, numberOfFrames: N, numberOfChannels: 2, timestamp: Math.round(o / TAXA * 1e6), data: d }); e.encode(x); x.close(); if (e.encodeQueueSize > 30) await espera(1); }
  await e.flush(); e.close(); if (erro) throw erro; return { am, asc: asc || new Uint8Array([0x11, 0x90]) };
}
/** quanto o codificador atrasa o som: mede com um clique, em vez de supor */
let atraso = null;
async function medeAtraso() {
  if (atraso != null) return atraso; const n = TAXA, b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: TAXA }), p = 24000; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < 480; i++) d[p + i] = Math.sin(i * .4) * .9; }
  try { const s = await codificaSom(b), L = []; let e = null; const d = new AudioDecoder({ output: x => { const f = new Float32Array(x.numberOfFrames); x.copyTo(f, { planeIndex: 0, format: 'f32-planar' }); L.push(f); x.close(); }, error: x => { e = x; } }); d.configure({ codec: 'mp4a.40.2', sampleRate: TAXA, numberOfChannels: 2, description: s.asc }); s.am.forEach((x, i) => d.decode(new EncodedAudioChunk({ type: 'key', timestamp: Math.round(i * 1024 / TAXA * 1e6), data: x }))); await d.flush(); d.close(); if (e) throw e;
    const y = new Float32Array(L.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of L) { y.set(x, o); o += x.length; } const i = y.findIndex(v => Math.abs(v) > .35); const at = i - p - 2; atraso = at >= 0 && at < 4096 ? at : 1024; } catch { atraso = 1024; }
  return atraso;
}

export async function exportar({ P, fonte, mesa, acervo, taxa = 12e6, progresso = () => {}, parou = () => false }) {
  if (!window.VideoEncoder) throw Error('Este navegador não grava vídeo. Use o Chrome ou o Edge atualizado.');
  const [W, H] = tamanho(P), D = dur(P), N = Math.max(1, Math.round(D * FPS)); if (!P.video) throw Error('Este projeto ainda não tem vídeo.');
  progresso(0, 'Preparando o som'); await carregarFontes(); await acervo.garantir(P); if (acervo.falhou.size) throw Error('Falta um arquivo que o projeto usa: ' + [...acervo.falhou].join(', '));
  const at = await medeAtraso(), mix = await mesa.mixar(P), som = await codificaSom(mix.buffer);
  const tela = document.createElement('canvas'); tela.width = W; tela.height = H; const motor = new Motor(tela); acervo.poe(motor);
  const base = { width: W, height: H, bitrate: taxa, framerate: FPS, latencyMode: 'quality', avc: { format: 'avc' } }; let cfg = null;
  for (const c of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const x = { ...base, codec: c }; if ((await VideoEncoder.isConfigSupported(x)).supported) { cfg = x; break; } } if (!cfg) throw Error('Este aparelho não grava vídeo H.264.');
  const am = []; let avcC = null, erro = null;
  const enc = new VideoEncoder({ output: (c, m) => { if (m?.decoderConfig?.description && !avcC) { const d = m.decoderConfig.description; avcC = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); } const d = new Uint8Array(c.byteLength); c.copyTo(d); am.push({ d, k: c.type === 'key', t: c.timestamp }); }, error: e => { erro = e; } });
  enc.configure(cfg); const L = new Map(), t0 = performance.now();
  const pega = async q => { const k = q.nome + (q.est ? '|e' : ''); let r = L.get(q.papel); if (!r || r.k !== k) { r?.l.fechar(); let l; try { l = await new LeitorDireto(await fonte.leitor(q.nome, q.est)).abrir(); } catch { l = await new LeitorElemento(await fonte.url(q.nome, q.est)).abrir(); } L.set(q.papel, r = { k, l }); } return r.l; };
  try {
    for (let n = 0; n < N; n++) {
      if (parou()) throw Object.assign(Error('Cancelado.'), { cancelado: true }); if (erro) throw erro;
      const t = n / FPS, quadros = new Map(), req = precisa(P, t); for (const q of req) quadros.set(q.papel, await (await pega(q)).quadro(q.t));
      for (const [p, r] of L) if (p[0] === 'c' && !req.some(q => q.papel === p)) { r.l.fechar(); L.delete(p); }
      motor.desenhar(P, t, quadros, acervo.imagens);
      const f = new VideoFrame(tela, { timestamp: Math.round(n * 1e6 / FPS), duration: Math.round(1e6 / FPS), alpha: 'discard' }); enc.encode(f, { keyFrame: n % 60 === 0 }); f.close();
      while (enc.encodeQueueSize > 8 && !erro) await espera(2); if (n % 5 === 0) { const s = (performance.now() - t0) / 1000; progresso((n + 1) / N, 'Gerando o vídeo', n > 20 ? s / (n + 1) * (N - n) : null); await espera(0); }
    }
    await enc.flush(); if (erro) throw erro;
  } finally { L.forEach(r => r.l.fechar()); if (enc.state !== 'closed') enc.close(); motor.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  if (am.length !== N || am.some((x, i) => i && x.t <= am[i - 1].t)) throw Error('A gravação saiu com quadros faltando ou fora de ordem. Tente de novo.');
  return { blob: escreverMP4({ w: W, h: H, avcC, fps: FPS, am }, { taxa: TAXA, canais: 2, asc: som.asc, atraso: at, am: som.am }), lufs: mix.lufs, segundos: (performance.now() - t0) / 1000, atraso: at };
}
