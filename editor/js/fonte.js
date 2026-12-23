// De onde vêm os dados. Nada daqui é público: ou está no PC dele (motor + chave), ou no aparelho, ou no repositório privado dele.
export const NO_PC = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
const BASE = NO_PC ? location.origin : 'http://127.0.0.1:5870';
const VIDEO = /\.(mp4|mov|m4v|webm|mkv)$/i, IMG = /\.(png|jpe?g|webp|gif)$/i, SOM = /\.(mp3|wav|m4a|aac|ogg)$/i;
export const tipoDe = n => VIDEO.test(n) ? 'video' : IMG.test(n) ? 'imagem' : SOM.test(n) ? 'som' : /\.cube$/i.test(n) ? 'lut' : '';
const falha = (m, c) => Object.assign(Error(m), { c });
const guarda = { le: k => { try { return localStorage.getItem(k); } catch { return null; } }, poe: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* navegação privada */ } } };

// ---------- PC ----------
export class FontePC {
  constructor(chave) { this.k = chave || ''; this.pc = true; this.nome = 'neste computador'; }
  async rede(u, o = {}) {
    const c = { ...o, headers: { ...(this.k ? { 'X-Chave': this.k } : {}), ...o.headers } };
    if (!NO_PC) c.targetAddressSpace = 'loopback';
    let r; try { r = await fetch(BASE + u, c); } catch { throw falha('O motor do PC não respondeu.', 0); }
    return r;
  }
  async js(u, o) { const r = await this.rede(u, o); let j = {}; try { j = await r.json(); } catch { /* sem corpo */ } if (!r.ok) throw falha(j.erro || 'O motor recusou o pedido.', r.status); return j; }
  post(u, body) { return this.js(u, { method: 'POST', body }); }
  ola() { return this.js('/api/ola'); }
  projetos() { return this.js('/api/projetos'); }
  projeto(s) { return this.js('/api/projeto/' + s); }
  async salvar(s, P) { return (await this.post('/api/projeto/' + s, JSON.stringify(P))).rev; }
  criar(s, P) { return this.post('/api/criar/' + s, JSON.stringify(P)); }
  job() { return this.js('/api/job'); }
  midias() { return this.js('/api/midias'); }
  subir(f) { return this.post('/api/midia/' + encodeURIComponent(f.name), f); }
  async url(n, est) { return `${BASE}/${est ? 'estavel' : 'edit'}/${encodeURIComponent(n)}` + (this.k ? '?k=' + this.k : ''); }
  async leitor(n, est) {
    const u = `/${est ? 'estavel' : 'edit'}/${encodeURIComponent(n)}`, r = await this.rede(u, { headers: { Range: 'bytes=0-0' } });
    if (!r.ok) throw falha('Arquivo não encontrado: ' + n, r.status); const t = +r.headers.get('Content-Range').split('/')[1];
    return { tamanho: t, ler: async (a, b) => { const x = await this.rede(u, { headers: { Range: `bytes=${a}-${b - 1}` } }); if (x.status !== 206) throw falha('Falhou a leitura de ' + n); return x.arrayBuffer(); } };
  }
  async som(n) { const r = await this.rede('/audio/' + encodeURIComponent(n)); return r.ok ? r.arrayBuffer() : null; }
  async blob(n) { const r = await this.rede('/midia/' + encodeURIComponent(n)); if (!r.ok) throw falha('Arquivo não encontrado: ' + n); return r.blob(); }
  modelos() { return this.js('/api/modelos'); }
  poeModelos(l) { return this.post('/api/modelos', JSON.stringify(l)); }
  versoes(s) { return this.js('/api/versoes/' + s); }
  versao(s, v) { return this.js(`/api/versao/${s}/${v}`); }
  guardaSaida(nome, blob) { return this.post('/api/saida/' + nome, blob); }
  saidas(s) { return this.js('/api/saidas/' + s); }
  async saidaBlob(n) { const r = await this.rede('/saida/' + encodeURIComponent(n)); if (!r.ok) throw falha('Vídeo não encontrado.'); return r.blob(); }
}

// ---------- aparelho ----------
const abre = () => new Promise((ok, no) => { const r = indexedDB.open('sala-de-corte', 1); r.onupgradeneeded = () => { for (const s of ['projetos', 'midias', 'kv']) r.result.createObjectStore(s); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(falha('O navegador não deixou guardar dados neste aparelho.')); });
export class FonteAparelho {
  constructor() { this.pc = false; this.nome = 'neste aparelho'; this.urls = new Map(); }
  async bd(s, modo, f) { this.d ||= await abre(); return new Promise((ok, no) => { const t = this.d.transaction(s, modo), r = f(t.objectStore(s)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(falha(t.error?.name === 'QuotaExceededError' ? 'Faltou espaço neste aparelho.' : 'Não consegui guardar neste aparelho.')); }); }
  pega(s, k) { return this.bd(s, 'readonly', o => o.get(k)); } poe(s, k, v) { return this.bd(s, 'readwrite', o => o.put(v, k)); }
  async projetos() { const k = await this.bd('projetos', 'readonly', o => o.getAllKeys()), v = await this.bd('projetos', 'readonly', o => o.getAll()); return k.map((s, i) => ({ slug: s, titulo: v[i].titulo, video: !!v[i].video, rev: v[i].rev })); }
  async projeto(s) { const p = await this.pega('projetos', s); if (!p) throw falha('Projeto não encontrado.', 404); return p; }
  async salvar(s, P) { const v = await this.pega('projetos', s); if (v && v.rev !== P.rev) throw falha('conflito', 409); const r = (P.rev || 0) + 1; await this.poe('projetos', s, { ...structuredClone(P), rev: r }); return r; }
  async criar(s, P) { if (await this.pega('projetos', s)) throw falha('Já existe um projeto com esse nome.', 409); await this.poe('projetos', s, { ...structuredClone(P), rev: 1 }); return { rev: 1 }; }
  async job() { return { estado: 'livre' }; }
  async midias() { return (await this.bd('midias', 'readonly', o => o.getAllKeys())).map(nome => ({ nome, tipo: tipoDe(nome) })); }
  async subir(f, querNome) {
    navigator.storage?.persist?.(); const m = f.name.match(/^(.*?)(\.[^.]+)$/) || [0, f.name, ''], base = m[1].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'arquivo', ext = m[2].toLowerCase();
    if (!tipoDe('x' + ext)) throw falha('Esse tipo de arquivo não entra no editor.');
    const tem = new Set(await this.bd('midias', 'readonly', o => o.getAllKeys())); let n = querNome || base + ext, i = 1; if (!querNome) while (tem.has(n)) n = `${base}-${++i}${ext}`;
    await this.poe('midias', n, new Blob([f], { type: f.type })); return { nome: n };
  }
  async blob(n) { const b = await this.pega('midias', n); if (!b) throw falha('Este arquivo não está neste aparelho: ' + n, 404); return b; }
  async url(n) { if (!this.urls.has(n)) this.urls.set(n, URL.createObjectURL(await this.blob(n))); return this.urls.get(n); }
  async leitor(n) { const b = await this.blob(n); return { tamanho: b.size, ler: (a, z) => b.slice(a, z).arrayBuffer() }; }
  async som(n) { const b = await this.blob(n); if (b.size > 400e6) throw falha('Vídeo grande demais para o som deste aparelho. Use o PC.'); return b.arrayBuffer(); }
  async modelos() { return await this.pega('kv', 'modelos') || []; } poeModelos(l) { return this.poe('kv', 'modelos', l); }
  async guardaSaida() { /* no aparelho o vídeo é baixado direto */ } async saidas() { return []; }
}

// ---------- repositório privado: identidade e troca de projetos entre aparelhos ----------
const REPO = 'nathamgil/zync-crm', GH = 'https://api.github.com/repos/' + REPO, TK = 'zync_crm_token';
export const Nuvem = {
  token: () => guarda.le(TK), sai() { guarda.poe(TK); guarda.poe('zync_editor_dono'); },
  async rede(c, o = {}, tk = this.token()) { let r; try { r = await fetch(GH + c, { cache: 'no-store', ...o, headers: { Authorization: 'Bearer ' + tk, Accept: 'application/vnd.github+json', ...o.headers } }); } catch { throw falha('Sem internet para conferir a chave.', 0); } return r; },
  /** Quem valida é o GitHub: sem acesso ao repositório privado dele, não entra. */
  async entra(tk) {
    const r = await this.rede('', {}, tk); if (!r.ok) throw falha(r.status === 403 || r.status === 429 ? 'O GitHub recusou agora. Espere um minuto e tente de novo.' : 'Chave recusada.', r.status);
    const j = await r.json(); if (j.private !== true || j.full_name !== REPO) throw falha('Chave recusada.', 403); guarda.poe(TK, tk); guarda.poe('zync_editor_dono', '1');
  },
  async lista() { const r = await this.rede('/contents/editor'); if (r.status === 404) return []; if (!r.ok) throw falha('A nuvem não respondeu.', r.status); return (await r.json()).filter(x => x.name.endsWith('.json')).map(x => x.name.slice(0, -5)); },
  async baixa(s) { const r = await this.rede(`/contents/editor/${s}.json`); if (!r.ok) throw falha('Não encontrei esse projeto na nuvem.', r.status); const j = await r.json(); return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g, '')), c => c.charCodeAt(0)))); },
  async envia(s, P) {
    const a = await this.rede(`/contents/editor/${s}.json`), sha = a.ok ? (await a.json()).sha : undefined; let b = ''; for (const x of new TextEncoder().encode(JSON.stringify(P))) b += String.fromCharCode(x);
    const r = await this.rede(`/contents/editor/${s}.json`, { method: 'PUT', body: JSON.stringify({ message: 'Editor: ' + s, content: btoa(b), sha }) }); if (!r.ok) throw falha(r.status === 403 || r.status === 404 ? 'Sua chave não tem permissão para gravar.' : 'Não consegui enviar para a nuvem.', r.status);
  },
};
export const Chave = { le: () => guarda.le('zync_editor_chave'), poe: v => guarda.poe('zync_editor_chave', v), jaEntrou: () => guarda.le('zync_editor_dono') === '1' };
