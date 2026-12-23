// Modelos prontos: cada um devolve camadas ou sons que continuam editáveis depois.
import { id } from './tempo.js';
const tx = (o, x) => ({ id: id(), tipo: 'texto', faixa: 2, x: .5, y: .5, esc: 1, rot: 0, op: 1, fonte: 'Montserrat', tam: 70, corT: '#ffffff', corD: '#ffe03c', larg: .86, ...o, ...x });
const fm = (o, x) => ({ id: id(), tipo: 'forma', faixa: 1, forma: 'caixa', x: .5, y: .5, w: .5, h: .1, esc: 1, rot: 0, op: 1, raio: .2, corF: '#ffe03c', ...o, ...x });
const T = (ini, dur) => ({ ini, dur });
export const TEXTOS = {
  impacto: ['Título de impacto', 'pula na tela, contorno preto', t => [tx({ texto: 'Escreva *aqui*', tam: 118, contorno: 11, y: .3, ent: { tipo: 'pular', d: .45 }, sai: { tipo: 'surgir', d: .2 } }, T(t, 2.5))]],
  simples: ['Texto simples', 'surge e some', t => [tx({ texto: 'Seu texto', sombra: true, ent: { tipo: 'surgir', d: .3 }, sai: { tipo: 'surgir', d: .3 } }, T(t, 3))]],
  maquina: ['Máquina de escrever', 'letra por letra', t => [tx({ texto: 'Escrevendo na tela...', fonte: 'Mono', tam: 58, fundo: '#101418', y: .35, ent: { tipo: 'escrever', d: 1.4 }, sai: { tipo: 'surgir', d: .2 } }, T(t, 3.5))]],
  palavras: ['Frase palavra a palavra', 'cada palavra sobe', t => [tx({ texto: 'Uma frase que *chega* aos poucos', tam: 88, sombra: true, contorno: 6, ent: { tipo: 'palavras', d: 1.3 }, sai: { tipo: 'surgir', d: .25 } }, T(t, 3.5))]],
  nome: ['Nome e cargo', 'faixa no terço de baixo', t => [fm({ x: .36, y: .7, w: .56, h: .16, raio: .16, corF: '#ffffff', ent: { tipo: 'esquerda', d: .45 }, sai: { tipo: 'esquerda', d: .35 } }, T(t, 4)), tx({ texto: 'Nome', tam: 60, corT: '#101418', x: .36, y: .7, dy: -26, larg: .52, ent: { tipo: 'esquerda', d: .55 }, sai: { tipo: 'esquerda', d: .35 } }, T(t, 4)), tx({ texto: 'cargo ou assunto', fonte: 'Mona', tam: 34, corT: '#0b4fd1', x: .36, y: .7, dy: 34, larg: .52, ent: { tipo: 'esquerda', d: .65 }, sai: { tipo: 'esquerda', d: .35 } }, T(t, 4))]],
  numero: ['Número grande', 'gira e cresce', t => [tx({ texto: '1', tam: 420, corT: '#ffe03c', contorno: 14, y: .4, ent: { tipo: 'girar', d: .5 }, sai: { tipo: 'pular', d: .3 } }, T(t, 1.6))]],
  elegante: ['Citação elegante', 'letra com serifa, sobe devagar', t => [tx({ texto: 'Uma frase para guardar', fonte: 'Gloock', tam: 92, sombra: true, larg: .76, ent: { tipo: 'subir', d: .8 }, sai: { tipo: 'surgir', d: .5 } }, T(t, 4))]],
  esporte: ['Chamada esportiva', 'entra da direita', t => [tx({ texto: 'AGORA *VAI*', fonte: 'Barlow', tam: 170, corD: '#ff5a1f', contorno: 8, y: .45, ent: { tipo: 'direita', d: .35 }, sai: { tipo: 'esquerda', d: .3 } }, T(t, 1.8))]],
  chamada: ['Chamada final', 'botão pulsando', t => [tx({ texto: 'Me segue pra parte 2', tam: 56, corT: '#101418', fundo: '#ffe03c', y: .62, laco: 'pulsar', ent: { tipo: 'pular', d: .4 } }, T(t, 3))]],
};
export const FORMAS = {
  caixa: ['Caixa', t => [fm({}, T(t, 3))]], circulo: ['Círculo', t => [fm({ forma: 'elipse', w: .3, h: .3 }, T(t, 3))]],
  moldura: ['Moldura', t => [fm({ vazado: true, borda: 14, corB: '#ffe03c', w: .8, h: .5, raio: .08, ent: { tipo: 'pular', d: .35 } }, T(t, 3))]],
  progresso: ['Barra de progresso', (t, D) => [{ ...fm({ faixa: 3, rel: 'tela', x: 0, y: .994, w: 2, h: .012, raio: 0 }, T(0, D)), kf: { w: [{ t: 0, v: 0, c: 'linear' }, { t: D, v: 2, c: 'linear' }] } }]],
  escurecer: ['Escurecer a cena', t => [fm({ rel: 'tela', w: 1, h: 1, raio: 0, corF: '#000000', op: .55, ent: { tipo: 'surgir', d: .3 }, sai: { tipo: 'surgir', d: .3 } }, T(t, 3))]],
};
/** Cena "título + tela gravada + rosto", arrumada para cada formato. tela: {midia, tipo, a: largura/altura} */
export function cenaTela(ar, t, d, tela) {
  const [W, H] = { '9:16': [1080, 1920], '4:5': [1080, 1350], '16:9': [1920, 1080] }[ar];
  const L = { '9:16': { tx: [.5, .085, 84, .88], te: [.5, .315, 972, 640], ro: [.5, .715, 972, 860] }, '4:5': { tx: [.5, .085, 72, .88], te: [.5, .33, 972, 450], ro: [.5, .755, 972, 580] }, '16:9': { tx: [.155, .45, 76, .25], te: [.515, .42, 800, 640], ro: [.862, .5, 450, 900] } }[ar];
  const larg = Math.min(L.te[2], L.te[3] * tela.a), base = Math.min(W, H * tela.a), lado = ar === '16:9', en = { tipo: 'surgir', d: .3 };
  return [
    fm({ rel: 'tela', w: 1, h: 1, raio: 0, corF: '#101418', faixa: 1, ent: en }, T(t, d)),
    { id: id(), tipo: tela.tipo, midia: tela.midia, faixa: 2, ini: t, dur: d, ...(tela.tipo === 'video' ? { de: 0, vol: 0 } : {}), x: L.te[0], y: L.te[1], esc: Math.round(larg / base * 1000) / 1000, rot: 0, op: 1, cantos: .06, ent: { tipo: 'subir', d: .45 } },
    { id: id(), tipo: 'rosto', faixa: 2, ini: t, dur: d, x: L.ro[0], y: L.ro[1], w: L.ro[2] / 1080, h: L.ro[3] / 1080, z: 1, fx: .5, fy: .3, esc: 1, rot: 0, op: 1, cantos: .08, limpa: true, ent: en },
    tx({ texto: 'Seu *título* aqui', faixa: 3, x: L.tx[0], y: L.tx[1], tam: L.tx[2], larg: L.tx[3], alinh: lado ? 'esquerda' : 'centro', ent: { tipo: 'subir', d: .45 } }, T(t, d)),
  ];
}
const k = (...L) => L.map(([t, v, c]) => ({ t, v, c: c || 'suave' }));
/** Animações que viram keyframes na camada escolhida (d = duração da camada). */
export const MOVIMENTOS = {
  zoom: ['Zoom lento', (c, d) => ({ esc: k([0, c.esc, 'linear'], [d, c.esc * 1.18]) })],
  afasta: ['Afastar devagar', (c, d) => ({ esc: k([0, c.esc * 1.18, 'linear'], [d, c.esc]) })],
  passeio: ['Passeio lateral', (c, d) => ({ esc: k([0, c.esc * 1.15]), x: k([0, c.x - .06, 'linear'], [d, c.x + .06]) })],
  soco: ['Soco (zoom rápido)', c => ({ esc: k([0, c.esc], [.12, c.esc * 1.25, 'sai'], [.4, c.esc]) })],
  cai: ['Cair e quicar', c => ({ y: k([0, -.3, 'quica'], [.8, c.y]) })],
  pendulo: ['Entrar balançando', c => ({ rot: k([0, -28], [.25, 16], [.5, -8], [.75, 4], [1, c.rot || 0]), op: k([0, 0], [.15, c.op ?? 1]) })],
  atravessa: ['Atravessar a tela', (c, d) => ({ x: k([0, -.5, 'linear'], [d, 1.5]) })],
};
export const ZOOM = {
  entra: ['Aproximar devagar', (g, d) => ({ z: k([0, g.z || 1, 'linear'], [d, (g.z || 1) * 1.15]) })],
  sai: ['Afastar devagar', (g, d) => ({ z: k([0, (g.z || 1) * 1.15, 'linear'], [d, g.z || 1]) })],
  soco: ['Soco de zoom', g => ({ z: k([0, g.z || 1, 'sai'], [.15, (g.z || 1) * 1.3]) })],
};
const V = o => ({ ...o });
export const VISUAIS = {
  nenhum: ['Sem mudança', {}], natural: ['Natural vivo', V({ contraste: 1.06, sat: 1.12, baixas: .15, nit: .25 })], quente: ['Quente', V({ temp: .3, contraste: 1.05, sat: 1.1, altas: -.1 })], frio: ['Frio', V({ temp: -.28, tinta: -.04, contraste: 1.05 })],
  cinema: ['Cinema', V({ contraste: 1.1, sat: 1.05, vinheta: .35, rodas: { s: [-.3, -.1, 0], m: [0, 0, 0], a: [.24, .14, 0] } })], noite: ['Noite clara', V({ expo: .35, contraste: 1.12, sat: 1.2, baixas: .5, nit: .4 })],
  pb: ['Preto e branco', V({ sat: 0, contraste: 1.2 })], antigo: ['Filme antigo', V({ sat: .7, temp: .22, contraste: .92, vinheta: .5, curvas: { m: [[0, .08], [.5, .52], [1, .93]] } })],
};
/** roda (x,y,luz) de cada região → números que o desenho usa */
export function aplicaRodas(g) {
  const R = g.rodas || {}, f = ([x, y, l] = [0, 0, 0], e) => { const c = [x, -.5 * x + .866 * y, -.5 * x - .866 * y]; return c.map(v => (v * .5 + l) * e); };
  g.lev = f(R.s, .3); g.gama = f(R.m, .6).map(v => Math.max(.1, 1 + v)); g.ganho = f(R.a, .6).map(v => Math.max(0, 1 + v)); return g;
}
