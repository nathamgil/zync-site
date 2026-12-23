// Imagem: um só desenho (WebGL) para a prévia e para o vídeo final. É isso que garante que os dois batem.
import { tamanho, onde, durSeg, vel, midiaDe, val, falaEm, palavras, leg, curva } from './tempo.js';

const VS = `#version 300 es
in vec2 a;uniform vec2 T,C,S;uniform float R;uniform vec4 Q;uniform bool vira;out vec2 l,u;
void main(){l=a;u=Q.xy+a*Q.zw;vec2 p=(a-.5)*S;float c=cos(R),s=sin(R);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+C;vec2 n=p/T*2.-1.;gl_Position=vec4(n.x,vira?n.y:-n.y,0,1);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler3D;in vec2 l,u;out vec4 o;
uniform sampler2D X,U0,U1;uniform sampler3D L0,L1;uniform vec2 px,S;uniform vec4 tinta;uniform bool solido,noite;uniform float op,pluma,cantos,borda,soma;uniform vec4 corB;
uniform int mt;uniform vec4 mr;uniform float mraio,msuave;uniform bool minv;uniform vec4 chave;uniform int nG;uniform bool B0,B1;
uniform vec4 g1[2],g2[2],g3[2];uniform vec3 lev[2],gam[2],gan[2];uniform vec2 lutf;
const vec3 Y=vec3(.2126,.7152,.0722);
float cx(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 cor(vec3 c,int i){
 c*=exp2(g1[i].x);c*=vec3(1.+g1[i].y*.3,1.+g1[i].z*.2,1.-g1[i].y*.3);
 float y=clamp(dot(c,Y),0.,1.);c+=g2[i].z*.35*y*y*(1.-y)*4.*.7+g2[i].w*.35*(1.-y)*(1.-y)*y*4.*.7;
 c=gan[i]*(c+lev[i]*(1.-c));c=pow(max(c,0.),1./max(gam[i],.05));
 c=(c-.5)*g2[i].x+.5;y=dot(c,Y);c=mix(vec3(y),c,g2[i].y);return clamp(c,0.,1.);}
vec3 curv(sampler2D t,vec3 c){c=c*(255./256.)+.5/256.;return vec3(texture(t,vec2(c.r,.5)).r,texture(t,vec2(c.g,.5)).g,texture(t,vec2(c.b,.5)).b);}
vec3 lut(sampler3D t,vec3 c,float f){float n=float(textureSize(t,0).x);return mix(c,texture(t,c*(n-1.)/n+.5/n).rgb,f);}
void main(){
 vec4 c=solido?tinta:texture(X,u);
 if(!solido){
  if(c.a>0.)c.rgb/=c.a;
  float nit=noite?.6:0.;for(int i=0;i<nG;i++)nit+=g1[i].w;
  if(nit!=0.){vec3 v=(texture(X,u+vec2(px.x,0)).rgb+texture(X,u-vec2(px.x,0)).rgb+texture(X,u+vec2(0,px.y)).rgb+texture(X,u-vec2(0,px.y)).rgb)*.25;c.rgb=clamp(c.rgb+(c.rgb-v)*nit*1.4,0.,1.);}
  if(noite){float y=dot(c.rgb,Y);vec3 h=c.rgb-y;y=pow(clamp((y-.5)*1.14+.51,0.,1.),1./1.13);c.rgb=clamp(y+h*1.25,0.,1.);}
  if(chave.w>0.){vec3 k=chave.rgb;vec2 d=vec2(c.b-dot(c.rgb,Y),c.r-dot(c.rgb,Y))-vec2(k.b-dot(k,Y),k.r-dot(k,Y));float a=smoothstep(chave.w*.5,chave.w*.5+.1,length(d));c.a*=a;if(k.g>k.r&&k.g>k.b)c.g=min(c.g,max(c.r,c.b)+.03);}
  if(nG>0){c.rgb=cor(c.rgb,0);if(B0)c.rgb=curv(U0,c.rgb);if(lutf.x>0.)c.rgb=lut(L0,c.rgb,lutf.x);}
  if(nG>1){c.rgb=cor(c.rgb,1);if(B1)c.rgb=curv(U1,c.rgb);if(lutf.y>0.)c.rgb=lut(L1,c.rgb,lutf.y);}
  for(int i=0;i<nG;i++){vec2 d=(l-.5)*vec2(1.,1.);c.rgb*=1.-g3[i].x*smoothstep(.25,.75,length(d));}
  c.rgb=clamp(c.rgb+soma,0.,1.);
 }
 vec2 p=(l-.5)*S;float a=1.;
 if(cantos>0.||borda>0.){float d=cx(p,S*.5,cantos*min(S.x,S.y)*.5);if(borda>0.){float b=smoothstep(-borda-1.,-borda+1.,d);c=mix(c,vec4(corB.rgb,1.),b*corB.a);}a*=1.-smoothstep(-1.,.5,d);}
 if(mt>0){vec2 q=(l-mr.xy)*S,h=mr.zw*S*.5;float d=mt==1?cx(q,h,mraio*min(h.x,h.y)):(length(q/max(h,vec2(.01)))-1.)*min(h.x,h.y);float f=max(msuave*min(S.x,S.y)*.5,.75),m=1.-smoothstep(-f,f,d);a*=minv?1.-m:m;}
 if(pluma>0.)a*=clamp(min(l.y,1.-l.y)/pluma,0.,1.);
 a*=op*c.a;o=vec4(c.rgb*a,a);}`;
const FB = `#version 300 es
precision highp float;in vec2 l,u;out vec4 o;uniform sampler2D X;uniform vec2 d;
void main(){vec4 s=vec4(0);float w=0.;for(int i=-7;i<=7;i++){float k=exp(-float(i*i)/18.);s+=k*texture(X,l+d*float(i));w+=k;}o=s/w;}`;

export const FONTES = { Montserrat: 'Montserrat (forte)', Barlow: 'Barlow (esportiva)', Gloock: 'Gloock (elegante)', Mona: 'Mona (limpa)', Mono: 'Space Mono (máquina)' };
const PESO = { Montserrat: 800, Barlow: 'italic 800', Gloock: 400, Mona: 700, Mono: 700 };
export const fonte = (n, t) => `${PESO[n] || 800} ${t}px "${FONTES[n] ? n : 'Montserrat'}", "Segoe UI Emoji", sans-serif`;
export const carregarFontes = () => Promise.all(Object.keys(FONTES).map(n => document.fonts.load(fonte(n, 40), 'Aç')));
export const rgb = h => { const n = parseInt((h || '#000000').slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const claro = h => { const [r, g, b] = rgb(h); return .2126 * r + .7152 * g + .0722 * b > .5; };

export const ENTRADAS = { '': 'Nenhuma', surgir: 'Surgir', subir: 'Subir', descer: 'Descer', esquerda: 'Vir da esquerda', direita: 'Vir da direita', pular: 'Pular na tela', girar: 'Girar', escrever: 'Escrever letra por letra', palavras: 'Palavra por palavra' };
export const LACOS = { '': 'Parado', pulsar: 'Pulsar', flutuar: 'Flutuar', tremer: 'Tremer', balancar: 'Balançar' };
export const TRANSICOES = { '': 'Corte seco', fundir: 'Fundir', escurecer: 'Passar pelo preto', clarao: 'Clarão branco', esquerda: 'Empurrar para a esquerda', cima: 'Empurrar para cima', aproximar: 'Aproximar', girar: 'Girar' };
export const ESTILOS = { classica: 'Clássica (português e inglês)', destaque: 'Palavra colorida', caixa: 'Palavra em caixa', uma: 'Uma palavra por vez', acumula: 'Palavras aparecendo' };

export function pontosCurva(L) {
  // interpolação cúbica monótona: não cria ondas na cor
  const n = L.length, dx = [], m = [], s = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = L[i + 1][0] - L[i][0] || 1e-6; s[i] = (L[i + 1][1] - L[i][1]) / dx[i]; }
  m[0] = s[0] || 0; m[n - 1] = s[n - 2] || 0;
  for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]);
  return x => {
    if (x <= L[0][0]) return L[0][1]; if (x >= L[n - 1][0]) return L[n - 1][1];
    let i = 0; while (x > L[i + 1][0]) i++;
    const h = dx[i], t = (x - L[i][0]) / h, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = 3 * t * t - 2 * t ** 3, d = t ** 3 - t * t;
    return Math.max(0, Math.min(1, a * L[i][1] + b * h * m[i] + c * L[i + 1][1] + d * h * m[i + 1]));
  };
}
export function lerCube(t) {
  let n = 0; const v = [];
  for (const l of t.split(/\r?\n/)) { const s = l.trim(); if (!s || s[0] === '#') continue; if (s.startsWith('LUT_3D_SIZE')) n = +s.split(/\s+/)[1]; else if (/^[-\d.]/.test(s)) for (const x of s.split(/\s+/)) v.push(+x); }
  if (!(n >= 2 && n <= 65) || v.length !== n ** 3 * 3 || v.some(Number.isNaN)) throw Error('Esse arquivo não é um LUT 3D .cube que eu consiga ler.');
  return { n, d: Uint8Array.from({ length: n ** 3 * 4 }, (_, i) => i % 4 === 3 ? 255 : Math.round(Math.max(0, Math.min(1, v[(i >> 2) * 3 + i % 4])) * 255)) };
}

/** Quais quadros de vídeo o instante t precisa. */
export function precisa(P, t) {
  const L = []; if (!P.video) return L;
  const [i, s, r] = onde(P, t), g = P.segs[i];
  L.push({ papel: 'p' + i % 2, nome: midiaDe(P, g), t: s, est: g.est, v: vel(g) });
  if (i && g.tr?.tipo && r < g.tr.d) { const a = P.segs[i - 1]; L.push({ papel: 'p' + (i - 1) % 2, nome: midiaDe(P, a), t: a.b + r * vel(a), est: a.est, v: vel(a) }); }
  for (const c of P.camadas || []) if (c.tipo === 'video' && !c.oculta && t >= c.ini && t < c.ini + c.dur) L.push({ papel: 'c' + c.id, nome: c.midia, t: (c.de || 0) + (t - c.ini) * (c.v || 1), est: c.est, v: c.v || 1 });
  return L;
}
export const ordenadas = P => (P.camadas || []).map((c, i) => [c, i]).sort((a, b) => (a[0].faixa || 1) - (b[0].faixa || 1) || a[1] - b[1]).map(x => x[0]);

function mover(tipo, x, W, H) {
  const m = { dx: 0, dy: 0, s: 1, r: 0, op: 1 }; if (!tipo || x >= 1) return m;
  const f = curva('sai', x);
  if (tipo === 'surgir') m.op = x;
  if (tipo === 'subir') { m.dy = (1 - f) * H * .08; m.op = Math.min(1, x * 2); }
  if (tipo === 'descer') { m.dy = -(1 - f) * H * .08; m.op = Math.min(1, x * 2); }
  if (tipo === 'esquerda') m.dx = -(1 - f) * W * 1.1;
  if (tipo === 'direita') m.dx = (1 - f) * W * 1.1;
  if (tipo === 'pular') { m.s = Math.max(.001, curva('passa', x)); m.op = Math.min(1, x * 4); }
  if (tipo === 'girar') { m.s = Math.max(.001, f); m.r = (f - 1) * Math.PI; m.op = Math.min(1, x * 3); }
  return m;
}

export class Motor {
  constructor(tela) {
    this.tela = tela;
    const gl = this.gl = tela.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: true });
    if (!gl) throw Error('Este navegador não tem WebGL 2, que o editor usa para desenhar o vídeo.');
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    this.A = prog(VS, FS); this.B = prog(VS, FB);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(this.A.p); ['X', 'U0', 'U1', 'L0', 'L1'].forEach((n, i) => gl.uniform1i(this.A.u[n], i));
    this.tex = new Map(); this.can = new Map(); this.luts = new Map(); this.curvas = new Map();
    this.vazio3 = this.tex3({ n: 2, d: Uint8Array.from([0, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255, 255, 255, 0, 255, 0, 0, 255, 255, 255, 0, 255, 255, 0, 255, 255, 255, 255, 255, 255, 255]) });
    this.vazio2 = this.novaTex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.fb = [0, 1].map(() => { const t = this.novaTex(), f = gl.createFramebuffer(); return { t, f, w: 0 }; });
  }
  novaTex(tipo = this.gl.TEXTURE_2D) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(tipo, t); for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['WRAP_R', 'CLAMP_TO_EDGE']]) if (k !== 'WRAP_R' || tipo === gl.TEXTURE_3D) gl.texParameteri(tipo, gl['TEXTURE_' + k], gl[v]); return t; }
  tex3({ n, d }) { const gl = this.gl, t = this.novaTex(gl.TEXTURE_3D); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); return t; }
  poeLut(nome, l) { this.luts.set(nome, this.tex3(l)); }
  /** sobe a imagem só quando ela mudou (ver = versão) */
  textura(k, src, ver, mip) {
    const gl = this.gl; let e = this.tex.get(k); if (!e) this.tex.set(k, e = { t: this.novaTex(), ver: null });
    if (e.ver !== ver || ver == null) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      e.ver = ver;
    }
    return e.t;
  }
  larga(k) { const e = this.tex.get(k); if (e) { this.gl.deleteTexture(e.t); this.tex.delete(k); } this.can.delete(k); }
  curvaTex(c) {
    const k = JSON.stringify(c); let t = this.curvas.get(k); if (t) return t;
    if (this.curvas.size > 60) { this.curvas.forEach(x => this.gl.deleteTexture(x)); this.curvas.clear(); }
    const f = ['m', 'r', 'g', 'b'].map(n => c[n]?.length > 1 ? pontosCurva(c[n]) : x => x), d = new Uint8Array(1024);
    for (let i = 0; i < 256; i++) { const m = f[0](i / 255); for (let j = 0; j < 3; j++) d[i * 4 + j] = Math.round(f[j + 1](m) * 255); d[i * 4 + 3] = 255; }
    const gl = this.gl; t = this.novaTex(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); this.curvas.set(k, t); return t;
  }
  /** desenha um retângulo; medidas em pontos do vídeo final (1080 de largura) */
  quad(o) {
    const gl = this.gl, { u } = this.A, W = this.W, H = this.H, G = o.grupo;
    let [x, y] = [o.x, o.y], w = o.w, h = o.h, r = o.r || 0, op = o.op ?? 1;
    if (G) { const c = Math.cos(G.r), s = Math.sin(G.r), X = (x - W / 2) * G.s, Y = (y - H / 2) * G.s; x = W / 2 + X * c - Y * s + G.dx; y = H / 2 + X * s + Y * c + G.dy; w *= G.s; h *= G.s; r += G.r; op *= G.op; }
    if (op <= .001) return;
    gl.useProgram(this.A.p); gl.uniform2f(u.T, W, H); gl.uniform2f(u.C, x, y); gl.uniform2f(u.S, w, h); gl.uniform1f(u.R, r); gl.uniform4fv(u.Q, o.uv || [0, 0, 1, 1]); gl.uniform1i(u.vira, 0);
    gl.uniform1f(u.op, op); gl.uniform1i(u.solido, o.cor ? 1 : 0); if (o.cor) gl.uniform4f(u.tinta, ...rgb(o.cor), o.vazado ? 0 : 1);
    gl.uniform1i(u.noite, o.noite ? 1 : 0); gl.uniform1f(u.soma, o.soma || 0); gl.uniform1f(u.pluma, o.pluma || 0); gl.uniform1f(u.cantos, o.cantos || 0); gl.uniform1f(u.borda, o.borda || 0); gl.uniform4f(u.corB, ...rgb(o.corB || '#ffffff'), 1);
    const m = o.masc; gl.uniform1i(u.mt, m ? (m.tipo === 'elipse' ? 2 : 1) : 0); if (m) { gl.uniform4f(u.mr, m.x, m.y, m.w, m.h); gl.uniform1f(u.mraio, m.raio); gl.uniform1f(u.msuave, m.suave); gl.uniform1i(u.minv, m.inv ? 1 : 0); }
    gl.uniform4f(u.chave, ...(o.chave ? [...rgb(o.chave.cor), o.chave.tol || .3] : [0, 0, 0, 0]));
    const gs = (o.grades || []).filter(Boolean); gl.uniform1i(u.nG, gs.length); gl.uniform2f(u.px, 1 / (o.tw || 1), 1 / (o.th || 1));
    if (gs.length) {
      const v = (f, n) => { const a = new Float32Array(2 * n); gs.forEach((g, i) => a.set(f(g), i * n)); return a; };
      gl.uniform4fv(u.g1, v(g => [g.expo || 0, g.temp || 0, g.tinta || 0, g.nit || 0], 4)); gl.uniform4fv(u.g2, v(g => [g.contraste ?? 1, g.sat ?? 1, g.altas || 0, g.baixas || 0], 4)); gl.uniform4fv(u.g3, v(g => [g.vinheta || 0, 0, 0, 0], 4));
      gl.uniform3fv(u.lev, v(g => g.lev || [0, 0, 0], 3)); gl.uniform3fv(u.gam, v(g => g.gama || [1, 1, 1], 3)); gl.uniform3fv(u.gan, v(g => g.ganho || [1, 1, 1], 3));
      const tem = gs.map(g => g.curvas && Object.values(g.curvas).some(c => c?.length > 1)), lt = gs.map(g => this.luts.get(g.lut));
      const ct = [0, 1].map(i => tem[i] ? this.curvaTex(gs[i].curvas) : this.vazio2);
      gl.uniform1i(u.B0, tem[0] ? 1 : 0); gl.uniform1i(u.B1, tem[1] ? 1 : 0); gl.uniform2f(u.lutf, lt[0] ? gs[0].lutf ?? 1 : 0, lt[1] ? gs[1].lutf ?? 1 : 0);
      for (const i of [0, 1]) { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, ct[i]); gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_3D, lt[i] || this.vazio3); }
    } else for (const i of [0, 1]) { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, this.vazio2); gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_3D, this.vazio3); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.t || this.vazio2);
    const b = o.fusao; b === 'somar' ? gl.blendFunc(gl.ONE, gl.ONE) : b === 'clarear' ? gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR) : b === 'multiplicar' ? gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA) : gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  cobre(vw, vh, w, h, z = 1, fx = .5, fy = .5) { const v = vw / vh, d = w / h; let a = v > d ? d / v : 1, b = v > d ? 1 : v / d; a /= z; b /= z; return [(1 - a) * fx, (1 - b) * fy, a, b]; }
  fundo(q, t) {
    const gl = this.gl, w = 54 * (this.W / 1080), h = Math.round(w * this.H / this.W), { u } = this.B;
    for (const f of this.fb) if (f.w !== w * 1e4 + h) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.t, 0); f.w = w * 1e4 + h; }
    gl.disable(gl.BLEND); gl.useProgram(this.B.p); gl.viewport(0, 0, w, h); gl.uniform2f(u.T, 1, 1); gl.uniform2f(u.C, .5, .5); gl.uniform2f(u.S, 1, 1); gl.uniform1f(u.R, 0); gl.uniform1i(u.vira, 1);
    const uv = this.cobre(q.w, q.h, this.W, this.H), passo = (alvo, tex, dx, dy, Q) => { gl.bindFramebuffer(gl.FRAMEBUFFER, alvo.f); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform4fv(u.Q, Q); gl.uniform2f(u.d, dx, dy); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    // 1ª passada reduz já no recorte certo, usando o mesmo programa com l = recorte
    this.reduz(q, t, uv, this.fb[0].f, w, h);
    gl.useProgram(this.B.p); gl.viewport(0, 0, w, h); passo(this.fb[1], this.fb[0].t, 1 / w, 0, [0, 0, 1, 1]); passo(this.fb[0], this.fb[1].t, 0, 1 / h, [0, 0, 1, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.tela.width, this.tela.height); gl.enable(gl.BLEND);
    return this.fb[0].t;
  }
  reduz(q, t, uv, alvo, w, h) {
    const gl = this.gl, { u } = this.A; gl.bindFramebuffer(gl.FRAMEBUFFER, alvo); gl.viewport(0, 0, w, h);
    gl.useProgram(this.A.p);
    this.quadCru(t, uv, u);
  }
  quadCru(t, uv, u) { const gl = this.gl; for (const [k, v] of [['solido', 0], ['noite', 0], ['mt', 0], ['nG', 0]]) gl.uniform1i(u[k], v); for (const k of ['soma', 'pluma', 'cantos', 'borda', 'R']) gl.uniform1f(u[k], 0); gl.uniform1f(u.op, 1); gl.uniform4f(u.chave, 0, 0, 0, 0); gl.uniform2f(u.T, 1, 1); gl.uniform2f(u.C, .5, .5); gl.uniform2f(u.S, 1, 1); gl.uniform4fv(u.Q, uv); gl.uniform1i(u.vira, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  principal(P, g, r, q, papel, grupo) {
    if (!q) return; const W = this.W, H = this.H, t = this.textura(papel, q.src, q.ver, P.formato !== 'cheio'), z = val(g, 'z', r), fx = val(g, 'fx', r), fy = g.fy == null && !g.kf?.fy ? .8 : val(g, 'fy', r);
    const cor = { noite: P.cor, grades: [P.corr, g.cor], tw: q.w, th: q.h };
    if (P.formato === 'cheio') return this.quad({ t, x: W / 2, y: H / 2, w: W, h: H, uv: this.cobre(q.w, q.h, W, H, z, fx, fy), grupo, ...cor });
    const f = this.fundo(q, t);
    this.quad({ t: f, x: W / 2, y: H / 2, w: W, h: H, soma: -.12, grupo, noite: P.cor, grades: [P.corr, g.cor].map(c => c && { ...c, nit: 0 }), tw: 1e6, th: 1e6 });
    if (P.formato === 'inteiro') { const e = Math.min(W / q.w, H / q.h); return this.quad({ t, x: W / 2, y: H / 2, w: q.w * e, h: q.h * e, uv: this.cobre(q.w, q.h, q.w, q.h, z, fx, fy), grupo, ...cor }); }
    const h = H * .75; this.quad({ t, x: W / 2, y: H * .078125 + h / 2, w: W, h, uv: this.cobre(q.w, q.h, W, h, z, fx, fy), pluma: .0625, grupo, ...cor });
  }

  // ---------- texto ----------
  tela2d(k, chave, w, h, f) {
    let e = this.can.get(k); if (!e) this.can.set(k, e = { c: document.createElement('canvas') });
    if (e.chave !== chave) { e.chave = chave; e.ver = (e.ver || 0) + 1; e.w = w; e.h = h; e.c.width = Math.max(1, Math.ceil(w * this.k)); e.c.height = Math.max(1, Math.ceil(h * this.k)); const x = e.c.getContext('2d'); x.scale(this.k, this.k); f(x); }
    return e;
  }
  quebra(x, ps, larg, esp) {
    const L = [[]]; let w = 0;
    for (const p of ps) { p.w = x.measureText(p.t).width; if (p.nova || (w && w + esp + p.w > larg)) { L.push([]); w = 0; } p.x = w ? w + esp : 0; w = p.x + p.w; L.at(-1).push(p); }
    return L.map(l => ({ ps: l, w: l.length ? l.at(-1).x + l.at(-1).w : 0 }));
  }
  mede() { return this._m ||= document.createElement('canvas').getContext('2d'); }
  texto(c, r) {
    const tam = c.tam || 70, F = fonte(c.fonte, tam), m = this.mede(); m.font = F;
    const alto = c.caixaAlta ? s => s.toUpperCase() : s => s, ps = []; let dest = false;
    (c.texto || '').split('\n').forEach((l, i) => l.split(/ +/).forEach((p, j) => { let d = dest; if (p.startsWith('*')) { d = dest = true; p = p.slice(1); } if (/\*[.,!?…]*$/.test(p)) { p = p.replace('*', ''); dest = false; } ps.push({ t: alto(p), d, nova: i > 0 && j === 0 }); }));
    const esp = m.measureText(' ').width, L = this.quebra(m, ps, this.W * (c.larg || .86), esp), lh = tam * 1.18, ct = c.contorno ?? 0, pad = Math.ceil(tam * .3 + ct * 2), fd = c.fundo ? tam * .28 : 0;
    const w = Math.max(1, ...L.map(l => l.w)) + 2 * (pad + fd), h = L.length * lh + 2 * (pad + fd) - (lh - tam) * .5;
    const e = c.ent?.tipo, d = c.ent?.d || .5, x = Math.min(1, r / d), total = ps.reduce((s, p) => s + p.t.length, 0);
    const letras = e === 'escrever' ? Math.floor(x * total + .001) : 1e9, pal = e === 'palavras' ? x * ps.length : 1e9;
    const al = c.alinh || 'centro', visto = e === 'palavras' && x < 1 ? Math.round(pal * 8) : letras;
    return this.tela2d('t' + c.id, JSON.stringify([this.k, this.W, c.texto, c.fonte, tam, c.larg, c.corT, c.corD, ct, c.corC, c.fundo, c.sombra, al, c.caixaAlta, Math.min(visto, 1e8)]), w, h, g => {
      g.font = F; g.textBaseline = 'middle'; g.lineJoin = 'round'; let n = 0, ip = 0;
      if (c.fundo) L.forEach((l, i) => { if (!l.w) return; const lx = al === 'esquerda' ? pad : al === 'direita' ? w - pad - 2 * fd - l.w : (w - l.w) / 2 - fd; g.fillStyle = c.fundo; g.beginPath(); g.roundRect(lx, pad + i * lh, l.w + 2 * fd, lh + fd * 1.1, tam * .22); g.fill(); });
      L.forEach((l, i) => { const lx = al === 'esquerda' ? pad + fd : al === 'direita' ? w - pad - fd - l.w : (w - l.w) / 2, y = pad + fd * .55 + i * lh + lh / 2 + tam * .02;
        for (const p of l.ps) {
          const f = Math.max(0, Math.min(1, pal - ip++)), s = p.t.slice(0, Math.max(0, letras - n)); n += p.t.length; if (!s || !f) continue;
          g.save(); g.globalAlpha = f; const yy = y + (1 - f) * tam * .3;
          if (c.sombra) { g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = tam * .18 * this.k; g.shadowOffsetY = tam * .05 * this.k; }
          if (ct) { g.lineWidth = ct * 2; g.strokeStyle = c.corC || '#000000'; g.strokeText(s, lx + p.x, yy); g.shadowColor = 'transparent'; }
          g.fillStyle = p.d ? c.corD || '#ffe03c' : c.corT || '#ffffff'; g.fillText(s, lx + p.x, yy); g.restore();
        } });
    });
  }
  legenda(P, i, seg) {
    const L = leg(P); if (!L.ligada) return null; const n = falaEm(P, i, seg); if (n < 0) return null;
    const c = P.caps[n], W = this.W, larg = W - 180, sty = L.estilo, ps = palavras(c); if (!ps.length && !c.en && !c.orig) return null;
    let at = -1; for (let j = 0; j < ps.length; j++) if (seg >= ps[j][0] - .02) at = j;
    const usa = sty === 'classica' ? -9 : at, mai = s => L.caixaAlta ? s.toUpperCase() : s, tam = L.tam * (sty === 'uma' ? 1.75 : 1), m = this.mede(), en = P.mostrarEn !== false && sty !== 'uma' && c.en;
    const chave = JSON.stringify([this.k, W, sty, tam, L.cor, L.destaque, L.caixaAlta, L.fonte, usa, c.pt, c.orig, en]);
    const blocos = []; const bloco = (t, tm, cor, pal) => { m.font = fonte(L.fonte, tm); const q = this.quebra(m, t, larg, m.measureText(' ').width); blocos.push({ q, tm, cor, pal }); };
    if (sty === 'uma') { if (at >= 0) bloco([{ t: mai(ps[at][2]), j: at }], tam, L.cor, 1); }
    else { if (c.orig) bloco(c.orig.split(/\s+/).map(t => ({ t: mai(t) })), tam * .75, '#a0d9ff'); if (ps.length) bloco(ps.map((p, j) => ({ t: mai(p[2]), j })), tam, L.cor, 1); if (en) bloco(en.split(/\s+/).map(t => ({ t: mai(t) })), tam * .82, '#ffe03c'); }
    if (!blocos.length) return null;
    const h = blocos.reduce((s, b) => s + b.q.length * b.tm * 1.22, 0) + 40, e = this.tela2d('leg', chave, W, h, g => {
      let y = 20; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const b of blocos) { g.font = fonte(L.fonte, b.tm); for (const l of b.q) { const x0 = (W - l.w) / 2, my = y + b.tm * .61; for (const p of l.ps) {
        if (sty === 'acumula' && b.pal && p.j > at) continue; const on = b.pal && p.j === at, cx = on && sty === 'caixa';
        if (cx) { g.fillStyle = L.destaque; g.beginPath(); g.roundRect(x0 + p.x - b.tm * .16, my - b.tm * .58, p.w + b.tm * .32, b.tm * 1.14, b.tm * .2); g.fill(); }
        else { g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowOffsetX = g.shadowOffsetY = 2 * this.k; g.strokeStyle = '#000'; g.lineWidth = b.tm * .22; g.strokeText(p.t, x0 + p.x, my); g.restore(); }
        g.fillStyle = cx ? (claro(L.destaque) ? '#0c0c0c' : '#ffffff') : on && (sty === 'destaque' || sty === 'uma') ? L.destaque : b.cor; g.fillText(p.t, x0 + p.x, my);
      } y += b.tm * 1.22; } }
    });
    const s = sty === 'uma' && at >= 0 ? 1 + .18 * (1 - curva('sai', Math.min(1, (seg - ps[at][0]) / .12))) : 1;
    return { e, w: W, h, y: L.y, s };
  }
  titulo(P) {
    const L = (P.headline || '').split('\n').filter(x => x.trim()); if (!L.length) return null; const m = this.mede(); m.font = fonte('Montserrat', 54);
    return this.tela2d('tit', JSON.stringify([this.k, this.W, L]), this.W, 84 + 80 * (L.length - 1), g => { g.font = fonte('Montserrat', 54); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; L.forEach((t, i) => { const w = g.measureText(t).width; g.beginPath(); g.roundRect(this.W / 2 - w / 2 - 28, 80 * i, w + 56, 84, 22); g.fill(); }); g.fillStyle = '#0c0c0c'; L.forEach((t, i) => g.fillText(t, this.W / 2, 80 * i + 44)); });
  }
  marca(P) {
    if (!P.handle) return null; const m = this.mede(); m.font = fonte('Montserrat', 112); const w = m.measureText(P.handle).width + 20;
    return this.tela2d('mrc', JSON.stringify([this.k, P.handle]), w, 150, g => { g.font = fonte('Montserrat', 112); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.24)'; g.strokeText(P.handle, w / 2, 75); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillText(P.handle, w / 2, 75); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(255,255,255,.36)'; g.fillText(P.handle, w / 2, 75); });
  }

  /** Onde a camada está no instante r: base para desenhar e para a caixa de seleção. */
  caixa(P, c, r, q) {
    const W = this.W, H = this.H, e = val(c, 'esc', r); let w, h, cv = null;
    if (c.tipo === 'texto') { cv = this.texto(c, r); w = cv.w; h = cv.h; }
    else if (c.tipo === 'rosto') { w = val(c, 'w', r) * 1080; h = val(c, 'h', r) * 1080; }
    else if (c.tipo === 'forma') { const [bw, bh] = c.rel === 'tela' ? [W, H] : [1080, 1080]; w = val(c, 'w', r) * bw; h = val(c, 'h', r) * bh; }
    else { const a = q ? q.w / q.h : 1, f = Math.min(W, H * a); w = f; h = f / a; }
    const m = { x: val(c, 'x', r) * W, y: val(c, 'y', r) * H + (c.dy || 0), w: w * e, h: h * e, r: val(c, 'rot', r) * Math.PI / 180, op: val(c, 'op', r), cv, texto: c.tipo === 'texto' };
    const ap = (v, s) => { m.x += v.dx * s; m.y += v.dy; m.w *= v.s; m.h *= v.s; m.r += v.r * s; m.op *= v.op; };
    if (c.ent?.tipo) ap(mover(c.ent.tipo, r / (c.ent.d || .5), W, H), 1);
    if (c.sai?.tipo) ap(mover(c.sai.tipo, (c.dur - r) / (c.sai.d || .5), W, H), -1);
    const t = r * Math.PI * 2;
    if (c.laco === 'pulsar') { const s = 1 + .05 * Math.sin(t); m.w *= s; m.h *= s; } if (c.laco === 'flutuar') m.y += Math.sin(t * .5) * H * .008; if (c.laco === 'balancar') m.r += Math.sin(t * .7) * .06; if (c.laco === 'tremer') { m.x += Math.sin(t * 9) * 6; m.y += Math.cos(t * 11) * 6; }
    return m;
  }
  camada(P, c, r, q, g, pi) {
    if (!q && ['video', 'imagem', 'rosto'].includes(c.tipo)) return; const b = this.caixa(P, c, r, q);
    const o = { x: b.x, y: b.y, w: b.w, h: b.h, r: b.r, op: b.op, fusao: c.fusao, cantos: c.cantos || 0, borda: c.borda || 0, corB: c.corB };
    if (c.masc) o.masc = { tipo: c.masc, x: val(c, 'mx', r), y: val(c, 'my', r), w: val(c, 'mw', r), h: val(c, 'mh', r), raio: val(c, 'mraio', r), suave: val(c, 'msuave', r), inv: c.minv };
    if (c.tipo === 'rosto') { o.t = this.textura(pi, q.src, q.ver, P.formato !== 'cheio'); o.noite = P.cor; o.grades = [P.corr, g.cor]; o.tw = q.w; o.th = q.h; const u = this.cobre(q.w, q.h, b.w, b.h, val(c, 'z', r), val(c, 'fx', r), val(c, 'fy', r)); o.uv = c.espelho ? [u[0] + u[2], u[1], -u[2], u[3]] : u; }
    else if (c.tipo === 'texto') o.t = this.textura('t' + c.id, b.cv.c, b.cv.ver);
    else if (c.tipo === 'forma') { o.cor = c.corF || '#ffe03c'; o.vazado = c.vazado; if (c.forma === 'elipse') o.cantos = 1, o.masc ||= { tipo: 'elipse', x: .5, y: .5, w: 1, h: 1, raio: 0, suave: 0 }; else o.cantos = val(c, 'raio', r); }
    else { o.t = this.textura((c.tipo === 'imagem' ? 'i' + c.midia : 'c' + c.id), q.src, q.ver, c.tipo === 'imagem'); this.tex.get((c.tipo === 'imagem' ? 'i' + c.midia : 'c' + c.id)).prop = q.w / q.h; o.grades = [c.cor]; o.chave = c.chave; o.tw = q.w; o.th = q.h; if (c.espelho) o.uv = [1, 0, -1, 1]; }
    this.quad(o);
  }

  /** quadros: Map papel → {src,w,h,ver}; imagens: nome → {src,w,h,ver} */
  desenhar(P, t, quadros, imagens) {
    const gl = this.gl; [this.W, this.H] = tamanho(P); this.k = this.tela.width / this.W; const W = this.W, H = this.H;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.tela.width, this.tela.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
    if (!P.video) return;
    const [i, s, r] = onde(P, t), g = P.segs[i], tr = i && g.tr?.tipo && r < g.tr.d ? g.tr : null, pi = 'p' + i % 2;
    if (!tr) this.principal(P, g, r, quadros.get(pi), pi);
    else {
      const a = P.segs[i - 1], pa = 'p' + (i - 1) % 2, x = r / tr.d, f = curva('suave', x), nt = { dx: 0, dy: 0, s: 1, r: 0, op: 1 }, ra = durSeg(a) + r;
      const A = o => this.principal(P, a, ra, quadros.get(pa), pa, { ...nt, ...o }), B = o => this.principal(P, g, r, quadros.get(pi), pi, { ...nt, ...o }), veu = (cor, op) => this.quad({ cor, x: W / 2, y: H / 2, w: W, h: H, op });
      if (tr.tipo === 'fundir') { A({}); B({ op: f }); }
      if (tr.tipo === 'escurecer') { x < .5 ? A({}) : B({}); veu('#000000', 1 - Math.abs(x * 2 - 1)); }
      if (tr.tipo === 'clarao') { x < .3 ? A({}) : B({}); veu('#ffffff', x < .3 ? x / .3 : 1 - (x - .3) / .7); }
      if (tr.tipo === 'esquerda') { A({ dx: -f * W }); B({ dx: (1 - f) * W }); }
      if (tr.tipo === 'cima') { A({ dy: -f * H }); B({ dy: (1 - f) * H }); }
      if (tr.tipo === 'aproximar') { A({ s: 1 + f * .9 }); B({ s: 1 + (1 - f) * .35, op: f }); }
      if (tr.tipo === 'girar') { B({}); A({ s: 1 - f * .9, r: f * 2.2, op: 1 - f }); }
    }
    for (const c of ordenadas(P)) if (!c.oculta && t >= c.ini && t < c.ini + c.dur) this.camada(P, c, t - c.ini, c.tipo === 'imagem' ? imagens.get(c.midia) : quadros.get(c.tipo === 'rosto' ? pi : 'c' + c.id), g, pi);
    const limpa = (P.camadas || []).some(c => c.limpa && !c.oculta && t >= c.ini && t < c.ini + c.dur); // a cena tem o próprio título
    const m = !limpa && this.marca(P); if (m) this.quad({ t: this.textura('mrc', m.c, m.ver), x: W / 2, y: H * .388, w: m.w, h: m.h });
    const T = !limpa && this.titulo(P); if (T) this.quad({ t: this.textura('tit', T.c, T.ver), x: W / 2, y: H * .1276 + T.h / 2, w: T.w, h: T.h });
    const l = this.legenda(P, i, s); if (l) this.quad({ t: this.textura('leg', l.e.c, l.e.ver), x: W / 2, y: Math.min(H * l.y, H - 20) - l.h / 2 + 20, w: l.w * l.s, h: l.h * l.s });
  }
  pixels() { const gl = this.gl, w = this.tela.width, h = this.tela.height, d = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); return { d, w, h }; }
}
