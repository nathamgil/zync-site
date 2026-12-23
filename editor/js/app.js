// Sala de Corte 2: tela, linha do tempo e projeto.
import * as Tp from './tempo.js';
import { FontePC, FonteAparelho, Nuvem, Chave, NO_PC, tipoDe } from './fonte.js';
import { Motor, precisa, carregarFontes } from './imagem.js';
import { Mesa, efeito, EFEITOS, TAXA } from './som.js';
import { Pool, Acervo, exportar } from './exportar.js';
import { ABAS, ESQUERDA, DIREITA, CELULAR, abaAoDesenhar } from './paineis.js';
import { cenaTela } from './modelos.js';
import { Miniaturas } from './miniaturas.js';
const { dur, ini, onde, saida, durSeg, vel, r2, lim, id } = Tp, FPS = Tp.FPS;

export const $ = q => document.querySelector(q);
export function h(tag, p, ...f) { const e = document.createElement(tag); for (const [k, v] of Object.entries(p || {})) { if (v == null) continue; if (k === 'style') Object.assign(e.style, v); else if (k === 'dataset') Object.assign(e.dataset, v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...f.flat().filter(x => x != null && x !== false)); return e; }
export const fmt = s => Math.floor(s / 60) + ':' + (Math.max(0, s) % 60).toFixed(1).padStart(4, '0');

/** estado de tudo; os painéis recebem este objeto */
export const E = { P: null, slug: '', T: 0, sel: { tipo: 'nada' }, fonte: null, midias: [], esq: 'falas', dir: 'ajustes', cel: 'falas', pps: 40, lufs: null };
const G = 78; // coluna dos nomes na linha do tempo
let motor, pool, mesa, acervo, ctx, no = null, t0 = 0, hist = [], fut = [], gesto = '', gestoEm = 0, sujo = 0, salvando = false, tm, mixV = 0, mixPronta = null, mixTm, ondas = new Map();
// Cópia de segurança neste navegador: cobre motor desligado, aba fechada ou navegador travado antes de salvar.
const RASC = 'zync_editor_rascunho_', ULT = 'zync_editor_ultimo', semRev = P => { const { rev, ...r } = P; return JSON.stringify(r); };
let tentou = 0, enviado = null, rasTm = 0;
const rascunho = s => { try { return JSON.parse(localStorage.getItem(RASC + s)); } catch { return null; } };
const tiraRascunho = s => { clearTimeout(rasTm); rasTm = 0; try { localStorage.removeItem(RASC + s); } catch { /* navegação privada */ } };
function guardaRascunho() { clearTimeout(rasTm); rasTm = 0; if (!sujo || !E.P) return true; try { localStorage.setItem(RASC + E.slug, JSON.stringify(E.P)); return true; } catch { return false; } }
const st = E.st = t => { $('#st').textContent = t; };
const itens = () => [...(E.P.camadas ||= []), ...(E.P.sons ||= [])];
export const alvo = () => { const s = E.sel; return s.tipo === 'nada' ? null : s.tipo === 'seg' ? E.P.segs[s.i] : itens().find(c => c.id === s.id) || null; };
/** instante dentro do item escolhido */
export const tAlvo = () => { const o = alvo(); return !o ? 0 : E.sel.tipo === 'seg' ? lim(E.T - ini(E.P, E.sel.i), 0, durSeg(o)) : lim(E.T - o.ini, 0, o.dur); };
E.alvo = alvo; E.tAlvo = tAlvo;

// ---------- entrada ----------
const porta = (msg, ...ac) => { $('#ed').hidden = true; $('#porta').hidden = false; $('#porta-msg').textContent = msg; $('#porta-acoes').replaceChildren(...ac.filter(Boolean)); };
function telaEntrada(aviso, erro) {
  const i = h('input', { type: 'password', id: 'chave', autocomplete: 'current-password', placeholder: 'Cole a chave aqui' }), b = h('button', { className: 'p', textContent: 'Entrar' }), er = h('p', { className: 'erro', textContent: erro || '' });
  const vai = async () => { const v = i.value.trim(); if (!v) return i.focus(); b.disabled = true; er.textContent = 'Conferindo…'; try { await Nuvem.entra(v); i.value = ''; await noAparelho(); } catch (e) { b.disabled = false; er.textContent = e.message; } };
  b.onclick = vai; i.onkeydown = e => { if (e.key === 'Enter') vai(); };
  porta(aviso || 'Área privada.', Chave.le() ? h('button', { className: 'p', textContent: 'Tentar o computador de novo', onclick: () => entrar() }) : null, h('label', { htmlFor: 'chave', textContent: 'Chave de acesso (a mesma do funil)' }), i, b, er);
}
async function noPC(f) { await f.ola(); E.fonte = f; await abrirEditor(); }
async function noAparelho() { E.fonte = new FonteAparelho(); await abrirEditor(); }
async function entrar() {
  porta('Abrindo…'); const m = location.hash.match(/chave=([\w-]{20,})/); if (m) { Chave.poe(m[1]); history.replaceState(0, '', location.pathname); }
  if (NO_PC) { try { return await noPC(new FontePC('')); } catch (e) { return porta(e.message + ' Abra de novo pelo atalho “Abrir editor”.'); } }
  if (Chave.le()) {
    porta('Procurando o motor neste computador. Se o Chrome pedir para acessar outros apps ou a rede local, clique em Permitir.');
    try { return await noPC(new FontePC(Chave.le())); } catch (e) { if (e.c === 403) Chave.poe(null); else if (e.c !== 0) return porta(e.message); return telaEntrada(e.c === 403 ? 'A chave deste computador mudou. Abra pelo atalho “Abrir editor”.' : 'O motor do computador não respondeu. Dê dois cliques em “Abrir editor” na pasta do editor e tente de novo. Ou entre só com os arquivos deste navegador:'); }
  }
  const tk = Nuvem.token(); if (tk) try { await Nuvem.entra(tk); return await noAparelho(); } catch (e) { if (e.c === 0 && Chave.jaEntrou()) return noAparelho(); if (e.c === 401 || e.c === 404) return telaEntrada('Sua chave venceu. Cole uma nova.'); return telaEntrada('Área privada.', e.message); }
  telaEntrada('Área privada. No computador, abra pelo atalho “Abrir editor”. No celular, use a sua chave.');
}

// ---------- projeto ----------
async function abrirEditor() {
  await carregarFontes(); if (!motor) { motor = E.motor = new Motor($('#cv')); }
  pool?.fechar(); pool = new Pool(E.fonte); mesa = E.mesa = new Mesa(E.fonte); acervo = E.acervo = new Acervo(E.fonte); E.mini?.fechar(); E.mini = new Miniaturas(E.fonte, () => !!(no || querTocar || exportando || pintando), pintaMini); [E.midias, E.modelos] = await Promise.all([E.fonte.midias(), E.fonte.modelos()]);
  $('#porta').hidden = true; $('#ed').hidden = false; let ult = ''; try { ult = localStorage.getItem(ULT) || ''; } catch { /* navegação privada */ } await projetos(location.hash.slice(1) || ult); if (E.P && !sujo) st(E.P.video ? 'Pronto' : 'Este projeto tem roteiro e espera a gravação.');
}
async function projetos(s) {
  let l = await E.fonte.projetos(); if (!l.length) { await E.fonte.criar('meu-primeiro-video', Tp.novoProjeto('Meu primeiro vídeo')); l = await E.fonte.projetos(); }
  E.lista = l; $('#pj').replaceChildren(...l.map(p => new Option(p.titulo, p.slug))); const a = l.find(p => p.slug === s) || l[0]; $('#pj').value = a.slug; await carregar(a.slug);
}
E.projetos = projetos;
async function carregar(s, manter) {
  let n = await E.fonte.projeto(s), volta_ = null; const outro = !manter || !E.P || E.slug !== s, ra = outro ? rascunho(s) : null; parar(); clearTimeout(tm); enviado = null; tentou = 0;
  if (ra?.segs?.length && semRev(ra) !== semRev(n) && (ra.rev === n.rev || confirm('Achei uma edição sua que não chegou a ser salva, e o projeto mudou depois disso. Usar a sua edição? “Desfazer” volta para a outra.'))) { volta_ = JSON.stringify(n); ra.rev = n.rev; n = ra; } else if (ra) tiraRascunho(s); if (outro) { hist = []; fut = []; E.T = 0; E.sel = { tipo: 'nada' }; pool.fechar(); } else hist.push(JSON.stringify(E.P));
  E.P = n; E.slug = s; n.camadas ||= []; n.sons ||= []; sujo = 0; history.replaceState(0, '', '#' + s); try { localStorage.setItem(ULT, s); } catch { /* navegação privada */ } acervo.falhou.clear();
  if (outro) { E.abre(n.video ? 'falas' : 'roteiro'); E.dir = 'ajustes'; } if (!alvo()) E.sel = { tipo: 'nada' }; E.T = Math.min(E.T, Math.max(0, dur(n) - .03));
  medidas(); if (outro) verTudo(false); if (volta_) { hist = [volta_]; mudou(); st('Recuperei a sua última edição, que não tinha sido salva.'); } desenha(); sujaSom();
}
E.carregar = carregar;
function medidas() { const [w, a] = Tp.tamanho(E.P), k = E.P.ar === '16:9' ? 960 / 1920 : .5; const c = $('#cv'); if (c.width !== w * k || c.height !== a * k) { c.width = w * k; c.height = a * k; } $('#tela').style.setProperty('--ar', w / a); $('#palco').style.setProperty('--arn', w / a); }
function foto(g) { const agora = performance.now(); if (g && g === gesto && agora - gestoEm < 1500) { gestoEm = agora; return; } gesto = g || ''; gestoEm = agora; hist.push(JSON.stringify(E.P)); if (hist.length > 100) hist.shift(); fut = []; }
function mudou() { sujo++; st('Salvando…'); clearTimeout(tm); tm = setTimeout(salvar, 700); rasTm ||= setTimeout(guardaRascunho, 250); $('#uz').disabled = !hist.length; $('#rz').disabled = !fut.length; }
async function salvar() {
  if (salvando) { tm = setTimeout(salvar, 300); return; } if (!sujo) return; const n = sujo, s = E.slug, P = E.P, corpo = semRev(P); salvando = true;
  try { const r = await E.fonte.salvar(s, P); P.rev = r; if (E.slug === s) E.P.rev = r; tentou = 0; enviado = null; if (n === sujo) { sujo = 0; tiraRascunho(s); st('Salvo'); } else tm = setTimeout(salvar, 300); }
  catch (e) {
    const v = e.c === 409 ? await E.fonte.projeto(s).catch(() => null) : null;
    if (v && [corpo, enviado].includes(semRev(v))) { E.P.rev = v.rev; tm = setTimeout(salvar, 50); } // já tinha gravado, só a resposta se perdeu
    else if (v) { sujo = 0; tiraRascunho(s); await carregar(s, true); st('O projeto mudou em outro lugar. Abri a versão nova. Desfazer traz a sua.'); }
    else { enviado = corpo; tentou++; const ok = guardaRascunho(); tm = setTimeout(salvar, Math.min(15000, 2000 * tentou)); st('Ainda não salvou: ' + e.message + (ok ? ' Sua edição está guardada neste navegador. Tentando de novo…' : ' Não feche esta aba. Tentando de novo…')); }
  }
  salvando = false;
}
E.salvar = async () => { clearTimeout(tm); while (salvando) await new Promise(r => setTimeout(r, 50)); await salvar(); };
/** Toda mudança passa por aqui. o: {gesto, cortes (leva camadas junto), leve (não refaz painel), som} */
E.muda = (f, o = {}) => {
  foto(o.gesto); if (o.cortes) Tp.comAncora(E.P, f); else f();
  if (o.cortes) { E.P.segs = E.P.segs.filter(g => g.b - g.a > .05); if (!E.P.segs.length) { E.P = JSON.parse(hist.pop()); st('O vídeo precisa de pelo menos um trecho.'); return desenha(); } }
  if (E.sel.tipo === 'seg') E.sel.i = lim(E.sel.i, 0, E.P.segs.length - 1); E.T = lim(E.T, 0, Math.max(0, dur(E.P) - .03));
  medidas(); mudou(); if (o.som || o.cortes) sujaSom(); o.leve ? (linha(), quadro()) : desenha();
};
function volta(de, para) { if (!de.length) return; para.push(JSON.stringify(E.P)); const r = E.P.rev; E.P = JSON.parse(de.pop()); E.P.rev = r; gesto = ''; if (!alvo()) E.sel = { tipo: 'nada' }; medidas(); mudou(); desenha(); sujaSom(); }
function desenha() { linha(); E.painel(); quadro(); $('#uz').disabled = !hist.length; $('#rz').disabled = !fut.length; const v = !!E.P.video; for (const b of ['#exp', '#pl', '#dv', '#ap', '#dp']) $(b).disabled = !v; }
/** abre uma aba no lado dela; no celular os dois lados viram um só */
E.abre = k => { if (DIREITA.includes(k)) E.dir = k; else E.esq = k; E.cel = k; };
E.escolhe = (sel, aba) => { E.sel = sel; if (aba) E.abre(aba); else if (sel.tipo === 'som') E.abre('ajustes'); else if (sel.tipo !== 'nada') { if (E.dir === 'som') E.dir = 'ajustes'; if (sel.tipo === 'camada' && !DIREITA.includes(E.cel)) E.cel = E.dir; } linha(); E.painelDir(); quadro(); };

// ---------- prévia ----------
let pintando = false, denovo = false, ultimo = new Map();
async function quadro() {
  if (!E.P || no) return; if (pintando) { denovo = true; return; } pintando = true;
  do { denovo = false; const P = E.P, t = E.T; if (await acervo.garantir(P)) acervo.poe(motor); ultimo = await pool.parado(precisa(P, t)); if (no) break; motor.desenhar(E.P, E.T, ultimo, acervo.imagens); caixa(); if (acervo.falhou.size) st('Falta neste aparelho: ' + [...acervo.falhou].join(', ')); } while (denovo);
  pintando = false; agulha(); abaAoDesenhar(E);
}
E.quadro = quadro;
function sujaSom() { mixV++; mixPronta = null; clearTimeout(mixTm); mixTm = setTimeout(() => mix().catch(() => {}), 900); ondinhas(); }
E.sujaSom = sujaSom;
async function mix() { const v = mixV; if (mixPronta?.v === v) return mixPronta.p; const p = mesa.mixar(structuredClone(E.P)); mixPronta = { v, p }; const r = await p; if (v === mixV) { E.lufs = r.lufs; const e = $('#lufs'); if (e) e.textContent = r.lufs.toFixed(1); } return r; }
let querTocar = 0;
async function tocar() {
  if (no || querTocar) return parar(); if (!E.P.video) return; const q = querTocar = Math.random(); ctx ||= new AudioContext({ sampleRate: TAXA, latencyHint: 'interactive' }); ctx.resume(); $('#pl').textContent = 'Pausar'; if (!mixPronta) st('Preparando o som…'); if (E.T > dur(E.P) - .1) E.T = 0;
  let r; try { r = await mix(); } catch (e) { querTocar = 0; $('#pl').textContent = 'Tocar'; return st('O som falhou: ' + e.message); } if (querTocar !== q) return; await pool.parado(precisa(E.P, E.T)); if (querTocar !== q) return; if ($('#st').textContent === 'Preparando o som…') st('');
  const n = ctx.createBufferSource(); n.buffer = r.buffer; n.connect(ctx.destination); t0 = ctx.currentTime + .06 - E.T; n.start(ctx.currentTime + .06, E.T); no = n; $('#cx').hidden = true;
  const passo = () => {
    if (no !== n) return; const t = Math.max(E.T0 ?? 0, ctx.currentTime - t0 - (ctx.outputLatency || 0)); if (t >= dur(E.P)) { parar(); E.T = 0; quadro(); return; }
    E.T = Math.max(0, t); const L = pool.tocando(precisa(E.P, E.T), pool.proximos(E.P, E.T)); for (const [k, v] of L) ultimo.set(k, v); motor.desenhar(E.P, E.T, ultimo, acervo.imagens); agulha(true); abaAoDesenhar(E); requestAnimationFrame(passo);
  }; requestAnimationFrame(passo);
}
function parar() { querTocar = 0; if (no) { try { no.stop(); } catch { /* já parou */ } no = null; pool.parar(); } $('#pl').textContent = 'Tocar'; }
E.parar = parar; E.tocando = () => !!no;
const alterna = () => { if (no || querTocar) { parar(); quadro(); } else tocar(); };
const ir = E.ir = t => { E.falaSel = null; const toca = !!no; parar(); E.T = lim(t, 0, Math.max(0, dur(E.P) - .03)); agulha(); if (toca) tocar(); else quadro(); };
E.ouvir = async nome => { ctx ||= new AudioContext({ sampleRate: TAXA }); ctx.resume(); const c = nome.startsWith('sfx:') ? [efeito(nome.slice(4))] : await mesa.bruto(nome); if (!c) return st('Esse arquivo não tem som.'); E.ouvindo?.stop(); const b = ctx.createBuffer(c.length, c[0].length, TAXA); c.forEach((x, i) => b.copyToChannel(x, i)); const n = E.ouvindo = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = .5; n.buffer = b; n.connect(g).connect(ctx.destination); n.start(0, 0, 8); };

// ---------- mexer direto na imagem ----------
function caixa() {
  const e = $('#cx'), c = alvo(), r = E.T - (c?.ini || 0); if (no || !c || E.sel.tipo !== 'camada' || c.oculta || r < 0 || r >= c.dur) { e.hidden = true; return; }
  const q = c.tipo === 'imagem' ? acervo.imagens.get(c.midia) : ultimo.get('c' + c.id); if (!q && (c.tipo === 'imagem' || c.tipo === 'video')) { e.hidden = true; return; }
  const b = motor.caixa(E.P, c, r, q), [W, H] = Tp.tamanho(E.P); e.hidden = false; Object.assign(e.style, { left: (b.x - b.w / 2) / W * 100 + '%', top: (b.y - b.h / 2) / H * 100 + '%', width: b.w / W * 100 + '%', height: b.h / H * 100 + '%', transform: `rotate(${b.r}rad)` }); e.classList.toggle('mini', Math.min(e.offsetWidth, e.offsetHeight) < 70);
}
E.poe = (o, k, v, t) => { if (o.kf?.[k]?.length) Tp.poeKf(o, k, t, v); else o[k] = v; };
function arrasta(e, mexe, fim) { const el = e.target; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* sem captura */ } const m = x => mexe(x), f = x => { removeEventListener('pointermove', m); removeEventListener('pointerup', f); removeEventListener('pointercancel', f); fim?.(x); }; addEventListener('pointermove', m); addEventListener('pointerup', f); addEventListener('pointercancel', f); }
E.arrasta = arrasta;
function mexeTela() {
  $('#tela').onpointerdown = e => {
    if (!E.P?.video) return; const L = $('#tela').getBoundingClientRect(), [W, H] = Tp.tamanho(E.P), px = (e.clientX - L.left) / L.width * W, py = (e.clientY - L.top) / L.height * H, esc = e.target.closest('#cx i');
    if (no) return alterna(); let c = E.sel.tipo === 'camada' ? alvo() : null;
    const dentro = c => { const r = E.T - c.ini; if (c.oculta || r < 0 || r >= c.dur) return false; const q = c.tipo === 'imagem' ? acervo.imagens.get(c.midia) : ultimo.get('c' + c.id); if (!q && (c.tipo === 'imagem' || c.tipo === 'video')) return false; const b = motor.caixa(E.P, c, r, q), dx = px - b.x, dy = py - b.y, x = dx * Math.cos(-b.r) - dy * Math.sin(-b.r), y = dx * Math.sin(-b.r) + dy * Math.cos(-b.r); return Math.abs(x) < b.w / 2 + 10 && Math.abs(y) < b.h / 2 + 10; };
    if (!esc && !(c && dentro(c))) { c = [...E.P.camadas].sort((a, b) => (b.faixa || 1) - (a.faixa || 1)).find(dentro); if (!c) { if (E.sel.tipo === 'camada') return E.escolhe({ tipo: 'nada' }); return alterna(); } E.escolhe({ tipo: 'camada', id: c.id }); }
    const r = tAlvo(), x0 = Tp.val(c, 'x', r), y0 = Tp.val(c, 'y', r), e0 = Tp.val(c, 'esc', r), d0 = Math.hypot(px - x0 * W, py - y0 * H) || 1, g = 'tela' + e.timeStamp;
    arrasta(e, m => { const dx = (m.clientX - e.clientX) / L.width, dy = (m.clientY - e.clientY) / L.height; if (Math.hypot(dx, dy) < .004) return; E.muda(() => { if (esc) { const d = Math.hypot((m.clientX - L.left) / L.width * W - x0 * W, (m.clientY - L.top) / L.height * H - y0 * H); E.poe(c, 'esc', Tp.r3(lim(e0 * d / d0, .03, 8)), r); } else { let x = x0 + dx, y = y0 + dy; if (Math.abs(x - .5) < .012) x = .5; if (Math.abs(y - .5) < .008) y = .5; E.poe(c, 'x', Tp.r3(x), r); E.poe(c, 'y', Tp.r3(y), r); } }, { gesto: g, leve: true }); }, () => E.painelDir());
  };
}

// ---------- linha do tempo ----------
function ondinhas() { for (const n of new Set(E.P.segs.map(g => Tp.midiaDe(E.P, g)).filter(Boolean))) if (!ondas.has(n)) { ondas.set(n, null); mesa.bruto(n).then(async c => { if (!c) return; const x = c[0], q = TAXA / 50, p = new Float32Array(Math.ceil(x.length / q)); for (let i = 0; i < p.length; i++) { let m = 0; for (let j = i * q; j < Math.min(x.length, (i + 1) * q); j += 4) m = Math.max(m, Math.abs(x[j])); p[i] = m; } ondas.set(n, p); linha(); }).catch(() => ondas.delete(n)); } }
let cheio = true; function verTudo(d = true) { cheio = true; const D = dur(E.P) || 10; E.pps = lim(($('#tl').clientWidth - G - 16) / D, 2, 400); if (d) linha(); }
const nomeItem = c => c.tipo === 'texto' ? (c.texto || 'Texto').replace(/\*/g, '') : c.tipo === 'forma' ? 'Forma' : c.tipo === 'rosto' ? 'Rosto' : c.midia?.startsWith('sfx:') ? EFEITOS[c.midia.slice(4)]?.[0] || 'Efeito' : c.midia;
function filas(L) { const F = []; for (const s of [...L].sort((a, b) => a.ini - b.ini)) { let i = F.findIndex(f => f <= s.ini + .001); if (i < 0) i = F.push(0) - 1; F[i] = s.ini + s.dur; s._f = i; } const r = L.map(s => [s, s._f]); L.forEach(s => delete s._f); return { r, n: F.length }; }
function linha() {
  const P = E.P, tl = $('#tl'), k = E.pps, D = dur(P), fora = Math.max(D, ...itens().map(c => c.ini + c.dur), 1), larg = Math.max(tl.clientWidth - 2, G + fora * k + 40), f = [], px = v => v * k + 'px', lx = v => G + v * k + 'px';
  const clip = (cls, a, d, sel, ps, ...x) => h('div', { className: 'clp ' + cls + (sel ? ' s' : ''), style: { left: lx(a), width: Math.max(4, d * k) + 'px' }, dataset: ps }, h('b', { dataset: { e: 'a' } }), ...x, h('b', { className: 'd', dataset: { e: 'b' } }));
  const pts = o => Object.values(o.kf || {}).flat().map(p => h('u', { style: { left: px(p.t) } }));
  const passo = [.5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find(x => x * k >= 62) || 600, reg = h('div', { className: 'trk r' }); for (let t = 0; t <= fora; t += passo) reg.append(h('span', { textContent: passo < 1 ? fmt(t) : Math.floor(t / 60) + ':' + String(Math.round(t % 60)).padStart(2, '0'), style: { left: lx(t) } })); f.push(reg);
  const faixa = (cor, nome, dados, ...x) => h('div', { className: 'trk ' + cor, dataset: dados || {} }, h('em', { textContent: nome }), ...x), RT = { texto: ['tx', 'Texto'], imagem: ['pc', 'Por cima'], video: ['pc', 'Por cima'], forma: ['fo', 'Forma'], rosto: ['ro', 'Rosto'] };
  const fx = [...new Set(P.camadas.map(c => c.faixa || 1))].sort((a, b) => b - a); for (const n of fx) { const L = P.camadas.filter(c => (c.faixa || 1) === n), F = filas(L); for (let q = F.n - 1; q >= 0; q--) { const l = F.r.filter(x => x[1] === q).map(x => x[0]), t = new Set(l.map(c => RT[c.tipo].join())), [cor, nome] = t.size === 1 ? RT[l[0].tipo] : ['va', 'Vários']; f.push(faixa(cor, nome, { faixa: n }, l.map(c => clip(c.tipo + (c.oculta ? ' oculta' : ''), c.ini, c.dur, E.sel.id === c.id, { id: c.id }, nomeItem(c), ...pts(c))))); } }
  pintas = [];
  if (P.video) {
    const v = faixa('v', 'Vídeo'), z = faixa('vz', 'Voz'); let o = 0;
    P.segs.forEach((g, i) => {
      const d = durSeg(g), c = h('canvas'), w = Math.min(3000, Math.max(1, Math.round(d * k))), nome = Tp.midiaDe(P, g), p = ondas.get(nome); c.width = w; c.height = 60; pintas.push({ c, g: { ...g }, nome, D });
      v.append(clip('princ', o, d, E.sel.tipo === 'seg' && E.sel.i === i, { i }, c, g.tr?.tipo && i ? h('span', { className: 'tr', style: { width: px(g.tr.d) } }) : null, h('span', { className: 'n', textContent: `${i + 1}${vel(g) !== 1 ? ' · ' + vel(g) + '×' : ''}` }), ...pts(g)));
      const y = h('canvas'); y.width = Math.min(1600, w); y.height = 34; if (p) { const x = y.getContext('2d'), W = y.width; x.fillStyle = '#0a6b27'; for (let j = 0; j < W; j++) { const s = Math.floor((g.a + j / W * (g.b - g.a)) * 50), e = Math.max(s + 1, Math.floor((g.a + (j + 1) / W * (g.b - g.a)) * 50)); let m = 0; for (let q = s; q < e; q++) m = Math.max(m, p[q] || 0); m = Math.sqrt(m) * 32; x.fillRect(j, 34 - m, 1, m); } }
      z.append(h('div', { className: 'clp voz' + (g.mudo ? ' oculta' : ''), dataset: { i }, title: g.mudo ? 'Sem som neste trecho' : '', style: { left: lx(o), width: Math.max(4, d * k) + 'px' } }, y));
      P.caps.forEach((c, i) => { if ((c.m || P.video) !== nome) return; const a = Math.max(c.a, g.a), b = Math.min(c.b, g.b); if (b - a > .05) z.append(h('div', { className: 'clp fala', textContent: (b - a) / vel(g) * k < 26 ? '' : c.pt || c.en, title: c.pt || c.en || '', dataset: { cap: i }, style: { left: lx(o + (a - g.a) / vel(g)), width: Math.max(3, (b - a) / vel(g) * k - 1) + 'px' } })); }); o += d;
    }); f.push(v, z);
  }
  if (P.sons.length) { const F = filas(P.sons); for (let q = 0; q < F.n; q++) f.push(faixa('so', 'Sons', null, F.r.filter(x => x[1] === q).map(([c]) => clip('som', c.ini, c.dur, E.sel.id === c.id, { id: c.id, som: 1 }, nomeItem(c))))); }
  if (P.musica && P.video) f.push(faixa('mu', 'Música', null, h('div', { className: 'clp musica', dataset: { mus: 1 }, textContent: P.musica, style: { left: lx(0), width: px(D) } })));
  f.forEach(x => { x.style.width = larg + 'px'; }); const sx = tl.scrollLeft, sy = tl.scrollTop; tl.replaceChildren(h('div', { id: 'ag' }), ...f); tl.scrollLeft = sx; tl.scrollTop = sy; agulha(); pintaMini();
}
E.linha = linha;
let pintas = [], pmTm = 0;
/** põe as miniaturas que já chegaram; as que faltam entram na fila */
function pintaMini() {
  if (pmTm) return; pmTm = setTimeout(() => {
    pmTm = 0; if (!E.mini) return;
    for (const { c, g, nome, D } of pintas) { if (!c.isConnected || !nome) continue; const a = E.mini.prop.get(nome) || 9 / 16, lt = 60 * a, x = c.getContext('2d'), passo = Math.max(1, Math.ceil(D / 80)); for (let q = 0; q < c.width; q += lt) { const t = Math.min(g.b - .05, g.a + (q + lt / 2) / c.width * (g.b - g.a)), m = E.mini.pega(nome, Math.max(0, Math.floor(t / passo) * passo)); if (m) x.drawImage(m, q, 0, lt, 60); } }
    for (const c of document.querySelectorAll('canvas.mn')) if (!c.dataset.ok) { const m = E.mini.pega(c.dataset.n, c.dataset.t * 1); if (m) { c.dataset.ok = 1; const x = c.getContext('2d'), e = Math.max(c.width / m.width, c.height / m.height); x.drawImage(m, (c.width - m.width * e) / 2, (c.height - m.height * e) / 2, m.width * e, m.height * e); } }
  }, 120);
}
E.pintaMini = pintaMini;
function agulha(segue) { const a = $('#ag'), tl = $('#tl'); if (!a || !E.P) return; const x = G + E.T * E.pps; a.style.transform = `translateX(${x - 1}px)`; a.style.height = tl.scrollHeight + 'px'; $('#rel').textContent = fmt(E.T) + ' / ' + fmt(dur(E.P)); if (segue && (x < tl.scrollLeft + G || x > tl.scrollLeft + tl.clientWidth - 30)) tl.scrollLeft = x - G - 60; E.fala?.(); }
function ima(t, menos, livre) { if (livre) return t; const pts = [0, E.T, dur(E.P)]; let o = 0; for (const g of E.P.segs) pts.push(o += durSeg(g)); for (const c of itens()) if (c !== menos) pts.push(c.ini, c.ini + c.dur); const p = pts.reduce((m, x) => Math.abs(x - t) < Math.abs(m - t) ? x : m, 1e9); return Math.abs(p - t) * E.pps < 8 ? p : t; }
function mexeLinha() {
  $('#tl').onpointerdown = e => {
    const tl = $('#tl'), x0 = e.clientX, L = tl.getBoundingClientRect(), tEm = x => (x - L.left + tl.scrollLeft - G) / E.pps, k = e.target.closest('.clp'), ed = e.target.dataset.e, g = 'tl' + e.timeStamp; if (e.clientY > L.bottom - (tl.offsetHeight - tl.clientHeight)) return;
    if (!k) { if (e.target.closest('.r')) { ir(tEm(x0)); arrasta(e, m => ir(tEm(m.clientX))); } else if (e.pointerType === 'mouse') { if (E.sel.tipo !== 'nada') E.escolhe({ tipo: 'nada' }); ir(tEm(x0)); } return; }
    if (k.dataset.mus) return E.escolhe({ tipo: 'nada' }, 'som');
    if (k.dataset.cap) { ir(tEm(x0)); E.abre('falas'); E.falaSel = +k.dataset.cap; E.painel(); return; }
    if (k.dataset.i != null) {
      const i = +k.dataset.i, novo = E.sel.tipo !== 'seg' || E.sel.i !== i; if (novo || !ed) { E.sel = { tipo: 'seg', i }; if (E.dir === 'som') E.dir = 'ajustes'; ir(tEm(x0)); linha(); E.painelDir(); return; }
      const s = E.P.segs[i], o = { ...s }, base = ini(E.P, i), v = vel(s); arrasta(e, m => { const d = (m.clientX - x0) / E.pps * v; E.muda(() => { if (ed === 'a') s.a = r2(lim(o.a + d, 0, o.b - .1)); else s.b = r2(Math.max(o.b + d, o.a + .1)); }, { gesto: g, leve: true, cortes: true }); E.T = ed === 'a' ? base : Math.max(0, base + durSeg(s) - .04); quadro(); }, async () => { const c = await mesa.bruto(Tp.midiaDe(E.P, s)); if (c && s.b > c[0].length / TAXA + .1) { s.b = r2(c[0].length / TAXA); mudou(); } E.painel(); linha(); quadro(); }); return;
    }
    const c = itens().find(c => c.id === k.dataset.id); if (!c) return; const som = !!k.dataset.som, ja = E.sel.id === c.id; if (!ja) { E.escolhe({ tipo: som ? 'som' : 'camada', id: c.id }); if (e.pointerType !== 'mouse') return; }
    const o = structuredClone(c), y0 = e.clientY; let mexeu = false;
    arrasta(e, m => {
      const d = (m.clientX - x0) / E.pps; if (!mexeu && Math.abs(m.clientX - x0) < 4 && Math.abs(m.clientY - y0) < 12) return; mexeu = true;
      E.muda(() => { const v = c.v || 1; if (ja && ed === 'a') { const t = lim(ima(o.ini + d, c, m.altKey), Math.max(0, c.de != null ? o.ini - (o.de || 0) / v : 0), o.ini + o.dur - .1); c.ini = r2(t); c.dur = r2(o.ini + o.dur - t); if (c.de != null) c.de = r2((o.de || 0) + (t - o.ini) * v); } else if (ja && ed === 'b') c.dur = r2(Math.max(.1, ima(o.ini + o.dur + d, c, m.altKey) - o.ini)); else { let t = ima(o.ini + d, c, m.altKey); if (t === o.ini + d) t = ima(o.ini + o.dur + d, c, m.altKey) - o.dur; c.ini = r2(Math.max(0, t)); if (!som) c.faixa = lim((o.faixa || 1) + Math.round((y0 - m.clientY) / 38), 1, 9); } }, { gesto: g, leve: true, som: som || c.tipo === 'video' });
    }, () => { if (mexeu) E.painelDir(); else E.escolhe(E.sel); });
  };
  $('#tl').addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX); }, { passive: false });
}
function zoom(f, x) { cheio = false; const tl = $('#tl'), L = tl.getBoundingClientRect(), p = (x ? x - L.left : tl.clientWidth / 2) - G, t = (tl.scrollLeft + p) / E.pps; E.pps = lim(E.pps * f, 2, 600); linha(); tl.scrollLeft = t * E.pps - p; }

// ---------- ações ----------
E.dividir = () => {
  const s = E.sel; if (s.tipo === 'camada' || s.tipo === 'som') { const c = alvo(), r = E.T - c.ini; if (r <= .05 || r >= c.dur - .05) return st('Ponha a agulha no meio do item para dividir.'); E.muda(() => { const n = structuredClone(c); n.id = id(); n.ini = r2(E.T); n.dur = r2(c.dur - r); c.dur = r2(r); if (n.de != null) n.de = r2((n.de || 0) + r * (c.v || 1)); if (n.kf) for (const k in n.kf) { const v = Tp.val(c, k, r); n.kf[k] = [{ t: 0, v, c: n.kf[k].findLast(p => p.t <= r)?.c || 'suave' }, ...n.kf[k].filter(p => p.t > r).map(p => ({ ...p, t: Tp.r3(p.t - r) }))]; c.kf[k] = [...c.kf[k].filter(p => p.t < r), { t: Tp.r3(r), v, c: 'suave' }]; } delete n.ent; delete c.sai; (s.tipo === 'som' ? E.P.sons : E.P.camadas).push(n); E.sel = { ...s, id: n.id }; }, { som: true }); return; }
  const [i, x, r] = onde(E.P, E.T), g = E.P.segs[i]; if (r < .05 || r > durSeg(g) - .05) return st('A agulha já está em cima de um corte.');
  E.muda(() => { const n = { ...structuredClone(g), a: r2(x) }; delete n.tr; if (n.kf) for (const k in n.kf) { const v = Tp.val(g, k, r); n.kf[k] = [{ t: 0, v, c: 'suave' }, ...n.kf[k].filter(p => p.t > r).map(p => ({ ...p, t: Tp.r3(p.t - r) }))]; g.kf[k] = [...g.kf[k].filter(p => p.t < r), { t: Tp.r3(r), v, c: 'suave' }]; } g.b = r2(x); E.P.segs.splice(i + 1, 0, n); E.sel = { tipo: 'seg', i: i + 1 }; }, { cortes: true });
};
E.apagar = () => { const s = E.sel; if (s.tipo === 'nada') return st('Clique primeiro no que quer apagar, na linha do tempo.'); if (s.tipo === 'seg') E.muda(() => E.P.segs.splice(s.i, 1), { cortes: true }); else E.muda(() => { const k = s.tipo === 'som' ? 'sons' : 'camadas'; E.P[k] = E.P[k].filter(c => c.id !== s.id); E.sel = { tipo: 'nada' }; }, { som: true }); };
E.duplicar = () => { const s = E.sel; if (s.tipo === 'nada') return st('Clique primeiro no que quer duplicar, na linha do tempo.'); if (s.tipo === 'seg') E.muda(() => { E.P.segs.splice(s.i + 1, 0, structuredClone(E.P.segs[s.i])); E.sel = { tipo: 'seg', i: s.i + 1 }; }, { cortes: true }); else E.muda(() => { const n = { ...structuredClone(alvo()), id: id() }; n.ini = r2(n.ini + .3); if (s.tipo === 'camada') n.faixa = Math.min(9, (n.faixa || 1) + 1); (s.tipo === 'som' ? E.P.sons : E.P.camadas).push(n); E.sel = { ...s, id: n.id }; }, { som: true }); };
E.camadas = L => { E.muda(() => E.P.camadas.push(...L)); E.T = Math.min(L[0].ini + Math.min(Math.max(...L.map(c => c.ent?.d || 0)) + .05, L[0].dur / 2), Math.max(0, dur(E.P) - .03)); E.escolhe({ tipo: 'camada', id: L.at(-1).id }, 'ajustes'); };
E.som = (midia, d) => { const n = { id: id(), midia, ini: r2(E.T), dur: r2(d), de: 0, db: midia.startsWith('sfx:') ? -8 : -14 }; E.muda(() => E.P.sons.push(n), { som: true }); E.escolhe({ tipo: 'som', id: n.id }, 'ajustes'); };
async function duracao(n) { const v = document.createElement(tipoDe(n) === 'som' ? 'audio' : 'video'); v.preload = 'metadata'; v.muted = true; const u = await E.fonte.url(n); return new Promise((ok, no) => { const t = setTimeout(() => no(Error('O arquivo demorou demais para abrir.')), 20000); v.onloadedmetadata = () => { clearTimeout(t); ok(v.duration); v.removeAttribute('src'); }; v.onerror = () => { clearTimeout(t); no(Error('Este navegador não abre esse arquivo' + (E.fonte.pc ? '.' : '. Abra no PC, que converte sozinho.'))); }; v.src = u; }); }
E.duracao = duracao;
/** pôr um arquivo que já está no editor: 'cima', 'fim', 'som', 'musica' */
E.usar = async (n, onde_) => {
  const tp = tipoDe(n); try {
    if (onde_ === 'musica') return E.muda(() => { E.P.musica = n; }, { som: true });
    if (tp === 'som' || onde_ === 'som') return E.som(n, Math.min(await duracao(n), Math.max(1, dur(E.P) - E.T)));
    if (tp === 'imagem') return E.camadas([{ id: id(), tipo: 'imagem', midia: n, faixa: 1, ini: r2(E.T), dur: 3, x: .5, y: .5, esc: 1, rot: 0, op: 1, ent: { tipo: 'surgir', d: .2 } }]);
    const d = await duracao(n);
    if (onde_ === 'fim' || !E.P.video) { const vazio = !E.P.video; E.muda(() => { const g = { a: 0, b: r2(d), z: 1, fx: .5, fy: .5 }; if (vazio) { E.P.video = n; E.P.segs = [g]; E.P.caps = []; } else { if (n !== E.P.video) g.m = n; E.P.segs.push(g); } E.sel = { tipo: 'seg', i: E.P.segs.length - 1 }; }, { cortes: true }); verTudo(); E.escolhe(E.sel, 'falas'); ondinhas(); return st(vazio ? (E.fonte.pc ? 'Vídeo no lugar. Agora clique em Transcrever.' : 'Vídeo no lugar.') : 'Vídeo colocado no fim.'); }
    E.camadas([{ id: id(), tipo: 'video', midia: n, faixa: 1, ini: r2(E.T), dur: r2(Math.min(d, Math.max(1, dur(E.P) - E.T))), de: 0, x: .5, y: .5, esc: 1, rot: 0, op: 1, vol: 0 }]);
  } catch (e) { st(e.message); }
};
/** cena pronta: título + tela gravada + rosto (o rosto é o próprio vídeo principal, sempre sincronizado) */
E.cena = async n => {
  try {
    let a, d = 6; if (tipoDe(n) === 'imagem') { const b = await createImageBitmap(await E.fonte.blob(n)); a = b.width / b.height; b.close(); }
    else { const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; const u = await E.fonte.url(n); await new Promise((ok, no_) => { const t = setTimeout(() => no_(Error('O arquivo demorou demais para abrir.')), 20000); v.onloadedmetadata = () => { clearTimeout(t); ok(); }; v.onerror = () => { clearTimeout(t); no_(Error('Este navegador não abre esse arquivo.')); }; v.src = u; }); a = v.videoWidth / v.videoHeight; d = v.duration; v.removeAttribute('src'); }
    const resta = dur(E.P) - E.T; if (resta < .5) return st('A agulha está no fim. Volte um pouco e tente de novo.');
    E.camadas(cenaTela(Tp.formato(E.P), r2(E.T), r2(Math.min(d, resta)), { midia: n, tipo: tipoDe(n), a })); st('Cena pronta. Escreva o título.');
  } catch (e) { st(e.message); }
};
let filaJob = null;
E.enviar = async (arquivos, uso) => {
  for (const f of arquivos) { try { st('Guardando ' + f.name + '…'); const r = await E.fonte.subir(f); E.midias = await E.fonte.midias(); if (r.preparando) { st('Convertendo o vídeo para edição. Pode levar alguns minutos…'); await new Promise((ok, no_) => { filaJob = j => j.estado === 'pronto' ? ok() : no_(Error('A conversão falhou: ' + j.msg)); }); filaJob = null; } if (tipoDe(r.nome) === 'lut') { E.painel(); st('LUT guardado.'); if (uso === 'lut') return r.nome; } else if (uso !== 'guardar') await E.usar(r.nome, uso); else { st('Guardado.'); return r.nome; } } catch (e) { filaJob = null; st(e.message); return; } }
  E.painel();
};
E.escolheArquivo = (aceita, varios) => new Promise(ok => { const a = $('#arq'); a.accept = aceita; a.multiple = !!varios; a.value = ''; a.onchange = () => ok([...a.files]); a.oncancel = () => ok([]); a.click(); });
E.trabalho = async (u, msg) => { parar(); await E.salvar(); try { const r = await E.fonte.post(u, ''); st(r.ok ? msg : 'Já tem um trabalho em andamento. Espere terminar.'); return r.ok; } catch (e) { st(e.message); } };

// ---------- janelas ----------
const dlg = $('#dlg'), janela = (t, ...f) => { dlg.replaceChildren(h('h2', { textContent: t }), ...f.flat().filter(Boolean)); if (!dlg.open) dlg.showModal(); }, bot = (t, f, c) => h('button', { textContent: t, className: c || '', onclick: f }), fecha = () => dlg.close();
E.janela = janela; E.bot = bot;
function menuProjeto() {
  const nome = (t, v, f) => { const i = h('input', { type: 'text', value: v, maxLength: 80 }); const vai = async () => { if (!i.value.trim()) return; try { await f(i.value.trim()); fecha(); } catch (e) { st(e.message); er.textContent = e.message; } }, er = h('p'); i.onkeydown = e => { if (e.key === 'Enter') vai(); }; janela(t, h('div', { className: 'linha' }, i, bot('Guardar', vai, 'p')), er, bot('Voltar', menuProjeto)); i.focus(); i.select(); };
  const cria = async (P, t) => { let s = Tp.slugDe(t), b = s, n = 1; const tem = new Set((await E.fonte.projetos()).map(p => p.slug)); while (tem.has(s)) s = `${b}-${++n}`; await E.fonte.criar(s, { ...P, titulo: t }); await projetos(s); };
  janela('Projeto', h('div', { className: 'grade' },
    bot('Novo projeto', () => nome('Nome do projeto novo', 'Meu vídeo', async t => { await E.salvar(); await cria(Tp.novoProjeto(t), t); })), bot('Mudar o nome', () => nome('Novo nome', E.P.titulo, async t => { E.muda(() => { E.P.titulo = t; }); await E.salvar(); await projetos(E.slug); })), bot('Duplicar este', () => nome('Nome da cópia', E.P.titulo + ' (cópia)', async t => { await E.salvar(); await cria(structuredClone(E.P), t); })),
    bot('Enviar para a nuvem privada', () => nuvem('envia')), bot('Trazer da nuvem privada', () => nuvem('traz')), E.fonte.pc && bot('Versões anteriores', versoes), !NO_PC && bot('Sair deste navegador', () => { if (!confirm('Sair? Os vídeos guardados neste navegador continuam aqui.')) return; Chave.poe(null); Nuvem.sai(); sujo = 0; for (const k of Object.keys(localStorage)) if (k.startsWith(RASC) || k === ULT) localStorage.removeItem(k); location.reload(); }, 'perigo')),
    h('p', { textContent: `Você está trabalhando com os arquivos guardados ${E.fonte.nome}. A nuvem privada leva só cortes, textos e roteiro; os vídeos não sobem.` }), bot('Fechar', fecha));
}
async function versoes() {
  try {
    await E.salvar(); const s = E.slug, l = await E.fonte.versoes(s), nome = v => v.replace(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)\d\d$/, '$3/$2/$1 às $4:$5');
    janela('Versões anteriores', h('p', { textContent: l.length ? 'O editor guarda uma cópia a cada 5 minutos de trabalho. “Desfazer” volta para a versão de agora.' : 'Ainda não há versão anterior deste projeto.' }), h('div', { className: 'grade' }, l.map(v => bot(nome(v), async () => { try { const P = await E.fonte.versao(s, v); E.muda(() => { P.rev = E.P.rev; P.camadas ||= []; P.sons ||= []; E.P = P; E.sel = { tipo: 'nada' }; }, { som: true }); fecha(); st('Voltei para a versão de ' + nome(v)); } catch (e) { st(e.message); fecha(); } }))), bot('Voltar', menuProjeto));
  } catch (e) { st(e.message); }
}
async function nuvem(q) {
  if (!Nuvem.token()) { const i = h('input', { type: 'password', placeholder: 'Chave de acesso (a mesma do funil)' }), er = h('p'); return janela('Entrar na nuvem privada', h('div', { className: 'linha' }, i, bot('Entrar', async () => { try { await Nuvem.entra(i.value.trim()); nuvem(q); } catch (e) { er.textContent = e.message; } }, 'p')), er, bot('Fechar', fecha)); }
  if (q === 'envia') { janela('Enviando…'); try { await E.salvar(); const P = structuredClone(E.P); delete P.rev; await Nuvem.envia(E.slug, P); janela('Projeto enviado', h('p', { textContent: 'No outro aparelho, abra Projeto e escolha “Trazer da nuvem privada”.' }), bot('Fechar', fecha, 'p')); } catch (e) { janela('Não foi', h('p', { textContent: e.message }), bot('Fechar', fecha)); } return; }
  janela('Procurando…'); try { const l = await Nuvem.lista(); janela('Trazer da nuvem privada', l.length ? h('div', { className: 'grade' }, l.map(s => bot(s, async () => { try { const P = await Nuvem.baixa(s), a = (await E.fonte.projetos()).find(p => p.slug === s); if (a && !confirm('Já existe um projeto com esse nome aqui. Trocar pelo da nuvem?')) return; if (a) { P.rev = a.rev; await E.fonte.salvar(s, P); } else await E.fonte.criar(s, P); fecha(); await projetos(s); st('Projeto trazido.'); } catch (e) { st(e.message); fecha(); } }))) : h('p', { textContent: 'Ainda não há projeto na nuvem.' }), bot('Fechar', fecha)); } catch (e) { janela('Não foi', h('p', { textContent: e.message }), bot('Fechar', fecha)); }
}
function baixa(blob, nome) { const a = h('a', { href: URL.createObjectURL(blob), download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
let exportando = false, cancela = false;
async function janelaExportar() {
  parar(); const cx = {}, atual = Tp.formato(E.P); const q = h('select', {}, new Option('Instagram (recomendado)', 12e6), new Option('Arquivo leve', 6e6), new Option('Qualidade máxima', 24e6)), velhos = await E.fonte.saidas(E.slug).catch(() => []);
  const nomes = { '9:16': 'Em pé 9:16 (Reels, TikTok)', '4:5': 'Retrato 4:5 (feed)', '16:9': 'Deitado 16:9 (YouTube)' };
  janela('Gerar vídeo', ...Object.entries(nomes).map(([k, n]) => h('label', { className: 'f marca' }, cx[k] = h('input', { type: 'checkbox', checked: k === atual }), n)), h('label', { className: 'f larga' }, h('span', { textContent: 'Qualidade' }), q),
    velhos.length && h('p', { textContent: 'Já prontos neste projeto:' }), velhos.length && h('div', { className: 'linha' }, velhos.map(n => bot('Ver ' + n, async () => mostraVideo(await E.fonte.saidaBlob(n), n)))),
    h('div', { className: 'linha' }, bot('Gerar', () => vaiExportar(Object.keys(cx).filter(k => cx[k].checked), +q.value), 'p'), bot('Fechar', fecha)));
}
function mostraVideo(b, n, extra) { const u = URL.createObjectURL(b); dlg.addEventListener('close', () => URL.revokeObjectURL(u), { once: true }); janela(n, h('video', { src: u, controls: true, playsInline: true }), extra && h('p', { textContent: extra }), h('div', { className: 'linha' }, bot('Baixar', () => baixa(b, n), 'p'), bot('Fechar', fecha))); }
async function vaiExportar(L, taxa) {
  if (!L.length || exportando) return; exportando = true; cancela = false; const pr = h('progress', { max: 1, value: 0 }), tx = h('p', { textContent: 'Começando…' }); janela('Gerando', pr, tx, h('p', { textContent: 'Deixe esta aba na frente até terminar.' }), bot('Cancelar', () => { cancela = true; })); const nao = e => e.preventDefault(); dlg.addEventListener('cancel', nao); let trava = null; try { trava = await navigator.wakeLock?.request('screen'); } catch { /* sem trava de tela */ }
  const prontos = []; try {
    await E.salvar(); for (const ar of L) { const P = structuredClone(E.P); P.ar = ar; const r = await exportar({ P, fonte: E.fonte, mesa, acervo, taxa, parou: () => cancela, progresso: (p, m, s) => { pr.value = p; tx.textContent = `${ar}: ${m} ${Math.round(p * 100)}%` + (s ? ` · faltam uns ${s > 90 ? Math.round(s / 60) + ' min' : Math.ceil(s) + ' s'}` : ''); } }); const n = E.slug + (ar === '9:16' ? '' : '-' + ar.replace(':', 'x')); await E.fonte.guardaSaida(n, r.blob); prontos.push([n + '.mp4', r]); }
    E.ultimaExportacao = prontos.map(([n, r]) => ({ n, lufs: r.lufs, segundos: r.segundos, tamanho: r.blob.size, atraso: r.atraso })); const info = r => `${(r.blob.size / 1e6).toFixed(1)} MB · som em ${r.lufs.toFixed(1)} LUFS · levou ${Math.round(r.segundos)} s`;
    if (prontos.length === 1) mostraVideo(prontos[0][1].blob, prontos[0][0], info(prontos[0][1]) + (E.fonte.pc ? ' · guardado na pasta “saida”' : '')); else janela('Vídeos prontos', ...prontos.map(([n, r]) => h('div', { className: 'item' }, h('span', { textContent: n + ' · ' + info(r) }), bot('Baixar', () => baixa(r.blob, n), 'p mini'))), bot('Fechar', fecha)); st('Vídeo pronto');
  } catch (e) { E.ultimoErro = String(e.stack || e); janela(e.cancelado ? 'Cancelado' : 'Não consegui gerar', h('p', { textContent: e.cancelado ? 'Nada foi gravado desta vez.' : e.message }), bot('Fechar', fecha)); } finally { exportando = false; dlg.removeEventListener('cancel', nao); trava?.release(); }
}

// ---------- teleprompter ----------
let tv = 70, tg = 0, ta = false, ty = 0, tu = 0;
const rola = t => { if (!ta) return; ty += tv * Math.max(0, t - tu) / 1000; tu = t; $('#tp').scrollTop = ty; requestAnimationFrame(rola); };
E.teleprompter = () => { parar(); $('#tpt').textContent = E.P.roteiro || 'O roteiro está vazio.'; $('#tp').hidden = false; tg ||= innerWidth < 820 ? 44 : 64; $('#tpt').style.fontSize = tg + 'px'; $('#tp').scrollTop = ty = 0; $('#tp').requestFullscreen?.().catch(() => {}); };
$('#tpp').onclick = () => { ta = !ta; ty = $('#tp').scrollTop; tu = performance.now(); $('#tpp').textContent = ta ? 'Pausar' : 'Rolar'; if (ta) requestAnimationFrame(rola); };
$('#tpm').onclick = () => { tv = Math.max(20, tv - 15); }; $('#tpM').onclick = () => { tv += 15; }; $('#tpl').onclick = () => { tg = Math.max(24, tg - 6); $('#tpt').style.fontSize = tg + 'px'; }; $('#tpL').onclick = () => { tg += 6; $('#tpt').style.fontSize = tg + 'px'; };
$('#tpe').onclick = () => { const s = $('#tpt').style; s.transform = s.transform ? '' : 'scaleX(-1)'; }; $('#tpx').onclick = () => { ta = false; $('#tpp').textContent = 'Rolar'; $('#tp').hidden = true; if (document.fullscreenElement) document.exitFullscreen(); };

// ---------- ligação ----------
const celular = matchMedia('(max-width:820px)'); celular.addEventListener('change', () => { if (E.P) { medidas(); desenha(); } });
function lado(abas, onde_, L, qual, clica) {
  const t = $(abas), c = $(onde_), marca = qual + '|' + (DIREITA.includes(qual) ? JSON.stringify(E.sel) : ''), y = c.dataset.a === marca ? c.scrollTop : 0;
  t.replaceChildren(...L.map(k => h('button', { role: 'tab', textContent: ABAS[k].nome, ariaSelected: String(k === qual), onclick: () => clica(k) }))); c.dataset.a = marca; c.replaceChildren(...[ABAS[qual].monta(E)].flat(9).filter(Boolean)); c.scrollTop = y; t.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
const troca = k => { E.abre(k); E.painel(); quadro(); };
E.painelDir = () => { if (celular.matches) return E.painel(); lado('#abasD', '#abaD', DIREITA, E.dir, troca); };
E.painel = () => { E.fala = null; if (celular.matches) { $('#abaD').replaceChildren(); $('#abasD').replaceChildren(); lado('#abas', '#aba', CELULAR, E.cel, troca); } else { lado('#abas', '#aba', ESQUERDA, E.esq, troca); E.painelDir(); } };
$('#pl').onclick = alterna; $('#dv').onclick = E.dividir; $('#ap').onclick = E.apagar; $('#dp').onclick = E.duplicar; $('#uz').onclick = () => volta(hist, fut); $('#rz').onclick = () => volta(fut, hist);
$('#zm').onclick = () => zoom(1 / 1.5); $('#zM').onclick = () => zoom(1.5); $('#zt').onclick = () => verTudo(); $('#menu').onclick = menuProjeto; $('#exp').onclick = janelaExportar;
$('#pj').onchange = async e => { const v = e.target.value; parar(); await E.salvar(); try { await carregar(v); st(E.P.video ? 'Pronto' : 'Este projeto tem roteiro e espera a gravação.'); } catch (x) { st(x.message); } };
mexeLinha(); mexeTela(); addEventListener('resize', () => { if (E.P) cheio ? verTudo() : linha(); });
addEventListener('beforeunload', e => { if (exportando || !guardaRascunho()) e.preventDefault(); });
addEventListener('pagehide', guardaRascunho); document.addEventListener('visibilitychange', () => { if (document.hidden && sujo) { guardaRascunho(); E.salvar(); } });
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (E.P && e.dataTransfer.files.length) E.enviar([...e.dataTransfer.files], E.P.video ? 'cima' : 'fim'); });
addEventListener('keydown', e => {
  if (!$('#tp').hidden) { if (e.key === 'Escape') $('#tpx').click(); if (e.key === ' ') { e.preventDefault(); $('#tpp').click(); } return; }
  if ($('#ed').hidden || dlg.open) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, campo = e.target.matches('input:not([type=range]):not([type=checkbox]),textarea,select'); if (campo) return;
  if (c && k === 'z') { e.preventDefault(); e.shiftKey ? volta(fut, hist) : volta(hist, fut); } else if (c && k === 'y') { e.preventDefault(); volta(fut, hist); } else if (c && k === 'd') { e.preventDefault(); E.duplicar(); } else if (c) return;
  else if (k === ' ') { if (e.target.matches('button')) e.target.blur(); e.preventDefault(); alterna(); } else if (k === 's') E.dividir(); else if (k === 'delete' || k === 'backspace') E.apagar(); else if (k === 'arrowleft' && !e.target.matches('[type=range]')) ir(E.T - (e.shiftKey ? 1 : 1 / FPS)); else if (k === 'arrowright' && !e.target.matches('[type=range]')) ir(E.T + (e.shiftKey ? 1 : 1 / FPS)); else if (k === 'home') ir(0); else if (k === 'end') ir(1e9);
});
let jobAnt = '', nJob = '';
setInterval(async () => {
  if (!E.fonte?.pc || !E.P || exportando) return;
  try {
    const j = await E.fonte.job(), nomes = { transcrever: 'Ouvindo o vídeo e escrevendo as falas', preparar: 'Convertendo o vídeo para edição', estabilizar: 'Estabilizando o vídeo' };
    if (j.estado === 'rodando') { st((nomes[j.nome] || 'Trabalhando') + '… pode levar alguns minutos'); nJob = j.n; } else if ((jobAnt === 'rodando' || filaJob) && j.n) {
      if (filaJob && j.nome === 'preparar') filaJob(j); else if (nJob === j.n) { st(j.estado === 'erro' ? 'Deu erro: ' + j.msg : j.nome === 'transcrever' ? 'Falas prontas' : 'Pronto'); if (j.nome === 'estabilizar') { E.midias = await E.fonte.midias(); E.painel(); } if (j.nome === 'transcrever' && j.slug === E.slug && j.estado === 'pronto') await carregar(E.slug, true); }
    } jobAnt = j.estado;
    if (!sujo && !salvando && !no && !querTocar) { const s = E.slug, n = await E.fonte.projeto(s); if (n.rev !== E.P.rev && s === E.slug && !sujo && !salvando) { await carregar(s, true); st('Atualizado pelo Claude'); } }
  } catch (e) { if (e.c === 0 && !sujo) st('O motor do PC desligou. Abra “Abrir editor” de novo.'); }
}, 2500);
if (window.top !== window.self) document.body.textContent = 'Abra o editor direto pelo endereço.'; else { if (NO_PC) window.E = E; entrar().catch(e => porta('Não abriu: ' + e.message)); }
