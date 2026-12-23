// Leitura e escrita de MP4/MOV sem biblioteca de fora. Leitor de quadros exato para o exportar.
const txt = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));

function caixas(d, ini, fim) {
  const L = [];
  for (let o = ini; o + 8 <= fim;) {
    let n = d.getUint32(o), h = 8;
    const t = txt(d, o + 4);
    if (n === 1) { n = Number(d.getBigUint64(o + 8)); h = 16; }
    if (n === 0) n = fim - o;
    if (n < h) break;
    L.push({ t, a: o + h, b: Math.min(o + n, fim) });
    o += n;
  }
  return L;
}
const acha = (d, cx, ...cam) => { for (const t of cam) { cx = caixas(d, cx.a, cx.b).find(c => c.t === t); if (!cx) return null; } return cx; };

/** ler(ini, fim) devolve ArrayBuffer; fim exclusivo. */
export async function abrirMP4(ler, tamanho) {
  let moov = null;
  for (let o = 0; o + 8 <= tamanho;) {
    const d = new DataView(await ler(o, Math.min(o + 16, tamanho)));
    let n = d.getUint32(0);
    const t = txt(d, 4);
    if (n === 1) n = Number(d.getBigUint64(8));
    if (n === 0) n = tamanho - o;
    if (n < 8) break;
    if (t === 'moov') { moov = await ler(o, o + n); break; }
    o += n;
  }
  if (!moov) throw Error('MP4 sem índice');
  const d = new DataView(moov), raiz = { a: 8, b: moov.byteLength };
  for (const tr of caixas(d, raiz.a, raiz.b).filter(c => c.t === 'trak')) {
    const hd = acha(d, tr, 'mdia', 'hdlr');
    if (!hd || txt(d, hd.a + 8) !== 'vide') continue;
    const tk = acha(d, tr, 'tkhd'), mo = tk.a + (d.getUint8(tk.a) === 1 ? 52 : 40);
    const ma = d.getInt32(mo) / 65536, mb = d.getInt32(mo + 4) / 65536;
    const giro = ((Math.round(Math.atan2(mb, ma) * 180 / Math.PI) % 360) + 360) % 360;
    const md = acha(d, tr, 'mdia', 'mdhd'), escala = d.getUint32(md.a + (d.getUint8(md.a) === 1 ? 20 : 12));
    const st = acha(d, tr, 'mdia', 'minf', 'stbl'), tb = n => acha(d, st, n);
    const sd = tb('stsd'), en = caixas(d, sd.a + 8, sd.b)[0];
    const largura = d.getUint16(en.a + 24), altura = d.getUint16(en.a + 26);
    const conf = caixas(d, en.a + 78, en.b).find(c => ['avcC', 'hvcC', 'vpcC', 'av1C'].includes(c.t));
    if (!conf) throw Error('formato de vídeo não reconhecido');
    const h2 = x => x.toString(16).padStart(2, '0');
    let codec;
    if (conf.t === 'avcC') codec = 'avc1.' + h2(d.getUint8(conf.a + 1)) + h2(d.getUint8(conf.a + 2)) + h2(d.getUint8(conf.a + 3));
    else if (conf.t === 'hvcC') {
      const b1 = d.getUint8(conf.a + 1); let cp = d.getUint32(conf.a + 2), r = 0;
      for (let i = 0; i < 32; i++) { r = (r << 1) | (cp & 1); cp >>>= 1; }
      codec = `hvc1.${['', 'A', 'B', 'C'][b1 >> 6]}${b1 & 31}.${(r >>> 0).toString(16)}.${b1 & 32 ? 'H' : 'L'}${d.getUint8(conf.a + 12)}`;
      const c = []; for (let i = 6; i < 12; i++) c.push(d.getUint8(conf.a + i));
      while (c.length && !c[c.length - 1]) c.pop();
      codec += c.map(x => '.' + x.toString(16)).join('');
    } else throw Error('formato de vídeo não aceito na leitura direta');
    const descricao = moov.slice(conf.a, conf.b);
    // tabelas
    const zs = tb('stsz'), fixo = d.getUint32(zs.a + 4), N = d.getUint32(zs.a + 8), tam = new Uint32Array(N);
    for (let i = 0; i < N; i++) tam[i] = fixo || d.getUint32(zs.a + 12 + 4 * i);
    const dts = new Float64Array(N), pts = new Float64Array(N), ts = tb('stts');
    for (let i = 0, k = 0, t = 0; i < d.getUint32(ts.a + 4); i++) {
      const q = d.getUint32(ts.a + 8 + 8 * i), v = d.getUint32(ts.a + 12 + 8 * i);
      for (let j = 0; j < q && k < N; j++, k++) { dts[k] = t; t += v; }
    }
    pts.set(dts);
    const ct = tb('ctts');
    if (ct) for (let i = 0, k = 0; i < d.getUint32(ct.a + 4); i++) {
      const q = d.getUint32(ct.a + 8 + 8 * i), v = d.getInt32(ct.a + 12 + 8 * i);
      for (let j = 0; j < q && k < N; j++, k++) pts[k] += v;
    }
    let desloc = 0;
    const el = acha(d, tr, 'edts', 'elst');
    if (el) {
      const v1 = d.getUint8(el.a) === 1, q = d.getUint32(el.a + 4), mv = acha(d, raiz, 'mvhd');
      const esc = d.getUint32(mv.a + (d.getUint8(mv.a) === 1 ? 20 : 12));
      for (let i = 0; i < q; i++) {
        const o = el.a + 8 + i * (v1 ? 20 : 12);
        const du = v1 ? Number(d.getBigUint64(o)) : d.getUint32(o), mt = v1 ? Number(d.getBigInt64(o + 8)) : d.getInt32(o + 4);
        if (mt === -1) desloc += du / esc * escala; else { desloc -= mt; break; }
      }
    }
    for (let i = 0; i < N; i++) pts[i] = (pts[i] + desloc) / escala;
    const chave = new Uint8Array(N), ss = tb('stss');
    if (ss) for (let i = 0; i < d.getUint32(ss.a + 4); i++) chave[d.getUint32(ss.a + 8 + 4 * i) - 1] = 1; else chave.fill(1);
    const co = tb('stco') || tb('co64'), g = co.t === 'co64', nc = d.getUint32(co.a + 4), sc = tb('stsc'), ne = d.getUint32(sc.a + 4);
    const pos = new Float64Array(N);
    for (let c = 0, k = 0, e = 0; c < nc; c++) {
      while (e + 1 < ne && d.getUint32(sc.a + 8 + 12 * (e + 1)) <= c + 1) e++;
      let o = g ? Number(d.getBigUint64(co.a + 8 + 8 * c)) : d.getUint32(co.a + 8 + 4 * c);
      for (let j = 0; j < d.getUint32(sc.a + 12 + 12 * e) && k < N; j++, k++) { pos[k] = o; o += tam[k]; }
    }
    if (!N) throw Error('vídeo vazio');
    return { codec, descricao, largura, altura, giro, N, tam, pts, chave, pos };
  }
  throw Error('sem faixa de vídeo');
}

/** Entrega o quadro que está na tela no instante t. Um leitor por uso (trecho principal, camada...). */
export class LeitorQuadros {
  constructor(ler, tamanho) { this.ler = ler; this.tamanho = tamanho; this.fila = []; this.prox = 0; this.erro = null; this.buf = null; }
  async abrir() {
    this.f = await abrirMP4(this.ler, this.tamanho);
    this.cfg = { codec: this.f.codec, description: this.f.descricao, codedWidth: this.f.largura, codedHeight: this.f.altura };
    const s = await VideoDecoder.isConfigSupported(this.cfg);
    if (!s.supported) throw Error('este navegador não abre ' + this.f.codec);
    // pts em ordem de exibição, para saber qual quadro vale em t
    this.ordem = Float64Array.from(this.f.pts).sort();
    this.liga(); return this;
  }
  liga() {
    this.dec = new VideoDecoder({ output: q => { this.fila.push(q); this.acorda?.(); }, error: e => { this.erro = e; this.acorda?.(); } });
    this.dec.configure(this.cfg);
  }
  async bytes(i) {
    const a = this.f.pos[i], b = a + this.f.tam[i];
    if (!this.buf || a < this.buf.a || b > this.buf.b) {
      const f = Math.min(this.tamanho, Math.max(b, a + 4e6));
      this.buf = { a, b: f, d: await this.ler(a, f) };
    }
    return new Uint8Array(this.buf.d, a - this.buf.a, b - a);
  }
  alvo(t) {
    const o = this.ordem; let lo = 0, hi = o.length - 1;
    if (t + 1e-3 < o[0]) return o[0];
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (o[m] <= t + 1e-3) lo = m; else hi = m - 1; }
    return o[lo];
  }
  chaveAntes(pts) {
    const { f } = this; let r = 0;
    for (let i = 0; i < f.N; i++) if (f.chave[i] && f.pts[i] <= pts + 1e-6) r = i;
    return r;
  }
  async quadro(t) {
    const al = this.alvo(t), us = Math.round(al * 1e6);
    if (this.atual && Math.abs(this.atual.timestamp - us) < 2) return this.atual;
    const k = this.chaveAntes(al);
    if ((this.atual && us < this.atual.timestamp) || k > this.prox) {
      this.fila.forEach(q => q.close()); this.fila = [];
      if (this.dec.state !== 'closed') this.dec.close();
      this.liga(); this.prox = k; this.fim = false;
    }
    for (;;) {
      if (this.erro) throw this.erro;
      while (this.fila.length) {
        const q = this.fila.shift();
        if (q.timestamp < us - 1) { q.close(); continue; }
        this.atual?.close(); return this.atual = q;
      }
      if (this.prox < this.f.N && this.dec.decodeQueueSize < 12) {
        const i = this.prox++;
        this.dec.decode(new EncodedVideoChunk({ type: this.f.chave[i] ? 'key' : 'delta', timestamp: Math.round(this.f.pts[i] * 1e6), data: await this.bytes(i) }));
        if (this.prox % 4) continue;
      } else if (this.prox >= this.f.N && !this.fim) { this.fim = true; await this.dec.flush(); continue; }
      else if (this.fim) { if (this.atual) return this.atual; throw Error('quadro não encontrado'); }
      if (!this.fila.length) await new Promise(r => { this.acorda = r; setTimeout(r, 30); });
    }
  }
  fechar() { this.fila.forEach(q => q.close()); this.fila = []; this.atual?.close(); this.atual = null; if (this.dec && this.dec.state !== 'closed') this.dec.close(); }
}

// ---------- escrita ----------
const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], u16 = n => [n >> 8 & 255, n & 255], s4 = t => [...t].map(c => c.charCodeAt(0));
const cat = L => { const n = L.reduce((s, x) => s + x.length, 0), r = new Uint8Array(n); let o = 0; for (const x of L) { r.set(x, o); o += x.length; } return r; };
const cx = (t, ...p) => { const c = cat(p); return cat([u32(c.length + 8), s4(t), c]); };
const cxv = (t, v, fl, ...p) => cx(t, [v, fl >> 16 & 255, fl >> 8 & 255, fl & 255], ...p);
const lista32 = L => { const r = new Uint8Array(L.length * 4), d = new DataView(r.buffer); L.forEach((x, i) => d.setUint32(i * 4, x)); return r; };
const MAT = [...u32(65536), ...u32(0), ...u32(0), ...u32(0), ...u32(65536), ...u32(0), ...u32(0), ...u32(0), ...u32(0x40000000)];

/** v: {w,h,avcC,fps,am:[{d:Uint8Array,k:bool}]}  a: {taxa,canais,asc,atraso,am:[Uint8Array],amostras} */
export function escreverMP4(v, a) {
  const T = 90000, dv = Math.round(T / v.fps), DV = dv * v.am.length, MS = Math.round(DV / T * 1000);
  const esds = (() => {
    const tag = (n, p) => [n, 0x80, 0x80, 0x80, p.length, ...p];
    const dsi = tag(5, [...a.asc]), dc = tag(4, [0x40, 0x15, 0, 0, 0, ...u32(192000), ...u32(192000), ...dsi]);
    return cxv('esds', 0, 0, tag(3, [...u16(1), 0, ...dc, ...tag(6, [2])]));
  })();
  // pedaços de meio segundo, vídeo e som intercalados
  const pv = Math.round(v.fps / 2), pa = Math.ceil(a.taxa / 2 / 1024), ordem = [], cv = [], ca = [];
  for (let i = 0, j = 0; i < v.am.length || j < a.am.length;) {
    if (i < v.am.length) { const p = v.am.slice(i, i += pv).map(x => x.d); ordem.push([cv, p]); }
    if (j < a.am.length) { ordem.push([ca, a.am.slice(j, i < v.am.length ? j += pa : j = a.am.length)]); }
  }
  const stsc = (n, por, tot) => {
    const L = [[1, por]], q = Math.ceil(tot / por), r = tot - (q - 1) * por;
    if (n > 1 && r !== por) L.push([n, r]);
    return cxv('stsc', 0, 0, u32(L.length), ...L.map(([c, k]) => [...u32(c), ...u32(k), ...u32(1)]));
  };
  const nv = Math.ceil(v.am.length / pv), na = ordem.filter(o => o[0] === ca).length, ultA = na ? ordem.filter(o => o[0] === ca).at(-1)[1].length : 0;
  const stscA = (() => { const L = []; if (na > 1) L.push([1, pa]); if (na === 1 || ultA !== pa) L.push([na, ultA]); return cxv('stsc', 0, 0, u32(L.length), ...L.map(([c, k]) => [...u32(c), ...u32(k), ...u32(1)])); })();
  const trak = (id, som, w, h, midia) => cx('trak',
    cxv('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(MS), u32(0), u32(0), u16(0), u16(0), u16(som ? 256 : 0), u16(0), MAT, u32(w * 65536), u32(h * 65536)), ...midia);
  const monta = (ov, oa) => {
    const vid = trak(1, false, v.w, v.h, [cx('mdia',
      cxv('mdhd', 0, 0, u32(0), u32(0), u32(T), u32(DV), u16(0x55c4), u16(0)), cxv('hdlr', 0, 0, u32(0), s4('vide'), u32(0), u32(0), u32(0), s4('Video\0')),
      cx('minf', cxv('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0)), cx('dinf', cxv('dref', 0, 0, u32(1), cxv('url ', 0, 1))),
        cx('stbl', cxv('stsd', 0, 0, u32(1), cx('avc1', [0, 0, 0, 0, 0, 0], u16(1), new Uint8Array(16), u16(v.w), u16(v.h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), [255, 255],
          cx('avcC', v.avcC), cx('colr', s4('nclx'), u16(1), u16(1), u16(1), [0]))),
          cxv('stts', 0, 0, u32(1), u32(v.am.length), u32(dv)), cxv('stss', 0, 0, (L => cat([u32(L.length), lista32(L)]))(v.am.flatMap((x, i) => x.k ? [i + 1] : []))),
          stsc(nv, pv, v.am.length), cxv('stsz', 0, 0, u32(0), u32(v.am.length), lista32(v.am.map(x => x.d.length))), cxv('stco', 0, 0, u32(ov.length), lista32(ov)))))]);
    const DA = a.am.length * 1024;
    const aud = trak(2, true, 0, 0, [cx('edts', cxv('elst', 0, 0, u32(1), u32(MS), u32(a.atraso), u16(1), u16(0))), cx('mdia',
      cxv('mdhd', 0, 0, u32(0), u32(0), u32(a.taxa), u32(DA), u16(0x55c4), u16(0)), cxv('hdlr', 0, 0, u32(0), s4('soun'), u32(0), u32(0), u32(0), s4('Som\0')),
      cx('minf', cxv('smhd', 0, 0, u16(0), u16(0)), cx('dinf', cxv('dref', 0, 0, u32(1), cxv('url ', 0, 1))),
        cx('stbl', cxv('stsd', 0, 0, u32(1), cx('mp4a', [0, 0, 0, 0, 0, 0], u16(1), u32(0), u32(0), u16(a.canais), u16(16), u32(0), u32(a.taxa * 65536), esds)),
          cxv('stts', 0, 0, u32(1), u32(a.am.length), u32(1024)), stscA, cxv('stsz', 0, 0, u32(0), u32(a.am.length), lista32(a.am.map(x => x.length))), cxv('stco', 0, 0, u32(oa.length), lista32(oa)))))]);
    return cx('moov', cxv('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(MS), u32(65536), u16(256), new Uint8Array(10), MAT, new Uint8Array(24), u32(3)), vid, aud);
  };
  const ftyp = cx('ftyp', s4('isom'), u32(512), s4('isomiso2avc1mp41'));
  const base = ftyp.length + monta(Array(nv).fill(0), Array(na).fill(0)).length + 8;
  let o = base; const corpo = [];
  for (const [l, p] of ordem) { l.push(o); for (const x of p) { corpo.push(x); o += x.length; } }
  return new Blob([ftyp, monta(cv, ca), new Uint8Array(u32(o - base + 8)), new Uint8Array(s4('mdat')), ...corpo], { type: 'video/mp4' });
}
