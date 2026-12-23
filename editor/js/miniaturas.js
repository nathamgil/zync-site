// Miniaturas do vídeo para a linha do tempo e para a lista de arquivos. Um quadro por vez, e só quando a prévia está parada.
import { tipoDe } from './fonte.js';
const H = 60;
export class Miniaturas {
  constructor(fonte, ocupado, chegou) { this.fonte = fonte; this.ocupado = ocupado; this.chegou = chegou; this.m = new Map(); this.prop = new Map(); this.fila = []; this.v = null; this.nome = ''; this.rodando = false; }
  /** quadro pronto (canvas) ou null; se não existe, entra na fila */
  pega(nome, t) {
    const k = nome + '|' + t, c = this.m.get(k); if (c !== undefined) return c;
    if (this.m.size > 900) this.m.clear();
    this.m.set(k, null); this.fila.push({ nome, t, k }); this.roda(); return null;
  }
  espera(v, ev, ms) { return new Promise((ok, no) => { const lim = () => { clearTimeout(r); v.removeEventListener(ev, a); v.removeEventListener('error', b); }, a = () => { lim(); ok(); }, b = () => { lim(); no(Error('miniatura')); }, r = setTimeout(b, ms); v.addEventListener(ev, a); v.addEventListener('error', b); }); }
  async roda() {
    if (this.rodando) return; this.rodando = true;
    while (this.fila.length && !this.fim) {
      if (this.ocupado()) { await new Promise(r => setTimeout(r, 400)); continue; }
      const q = this.fila.shift(), c = document.createElement('canvas');
      try {
        let src, w, h;
        if (tipoDe(q.nome) === 'imagem') { src = await createImageBitmap(await this.fonte.blob(q.nome)); w = src.width; h = src.height; }
        else {
          if (this.nome !== q.nome) { this.v ||= Object.assign(document.createElement('video'), { muted: true, preload: 'auto', playsInline: true, crossOrigin: 'anonymous' }); this.nome = q.nome; const p = this.espera(this.v, 'loadeddata', 15000); p.catch(() => {}); this.v.src = await this.fonte.url(q.nome); await p; }
          const p = this.espera(this.v, 'seeked', 6000); p.catch(() => {}); this.v.currentTime = Math.min(q.t + .01, Math.max(0, this.v.duration - .1)); await p; src = this.v; w = src.videoWidth; h = src.videoHeight;
        }
        c.height = H; c.width = Math.max(1, Math.round(H * w / h)); c.getContext('2d').drawImage(src, 0, 0, c.width, H); src.close?.(); this.prop.set(q.nome, w / h); this.m.set(q.k, c); this.chegou();
      } catch { if (this.nome === q.nome) this.nome = ''; this.falhas = (this.falhas || 0) + 1; if (this.falhas > 20) this.fila.length = 0; }
    }
    this.rodando = false;
  }
  fechar() { this.fim = true; this.fila.length = 0; if (this.v) { this.v.removeAttribute('src'); this.v.load(); } }
}
