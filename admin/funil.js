/* ============================================================
   Zync — Pipes (modelo Pipefy)
   Várias pipes (Comercial, Entrega, Empresa…), cada uma com fases,
   cards com responsável, prazo, etiquetas, checklist, comentários e
   vínculos; automações ao entrar numa fase; visões Kanban, Lista e
   Relatório; Início e Agenda juntando tudo.

   Dados: crm.json num repositório PRIVADO do GitHub, lido e gravado
   pela API com a chave de quem entrou. Este arquivo é público e não
   contém nenhum dado de cliente.
   ============================================================ */
(function(){
  'use strict';

  /* ================= utilidades ================= */
  var $ = function(s, r){ return (r || document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s){
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  function isoLocal(d){ return new Date(d.getTime() - d.getTimezoneOffset()*6e4).toISOString().slice(0,10); }
  function hoje(){ return isoLocal(new Date()); }
  function maisDias(n, base){ var d = base ? new Date(base + 'T12:00:00') : new Date(); d.setDate(d.getDate()+n); return isoLocal(d); }
  function dias(de, ate){ if(!de) return null; return Math.round((new Date((ate||hoje()) + 'T12:00:00') - new Date(String(de).slice(0,10) + 'T12:00:00')) / 864e5); }
  function dm(iso){ if(!iso) return ''; var p = String(iso).slice(0,10).split('-'); return p[2] + '/' + p[1]; }
  function diaSemana(iso){ return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', {weekday:'short', day:'numeric', month:'short'}); }
  function brl(v){ return 'R$ ' + Number(v||0).toLocaleString('pt-BR', {maximumFractionDigits:0}); }
  function seguro(u){ return /^https:\/\//i.test(u || '') ? u : ''; }
  function wa(w){ var d = String(w||'').replace(/\D/g,''); if(d.length < 10) return ''; if(d.indexOf('55') !== 0) d = '55' + d; return 'https://wa.me/' + d; }
  function ig(i){ var h = String(i||'').trim().replace(/^@/,'').split(/[\s,]/)[0]; return /^[\w.]+$/.test(h) ? 'https://www.instagram.com/' + h + '/' : ''; }
  function slug(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,30) || 'fase'; }
  function agora(){ return new Date().toISOString(); }
  function uid(p){ return p + '-' + (crypto.randomUUID ? crypto.randomUUID().slice(0, 13) : Date.now().toString(36) + Math.random().toString(36).slice(2, 7)); }
  function toast(t, erro){ var e = $('#toast'); e.textContent = t; e.className = 'toast' + (erro ? ' erro' : ''); e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function(){ e.hidden = true; }, 3400); }
  function ls(k, v){ try{ if(v === undefined) return localStorage.getItem(k); if(v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }catch(_){ return null; } }

  var CORES = [
    ['#10c98d','Esmeralda'], ['#34d399','Verde'], ['#5eead4','Água'], ['#7dc4fc','Azul'],
    ['#c4a5ff','Lilás'], ['#f0a3d0','Rosa'], ['#fb8a8a','Vermelho'], ['#fdba74','Laranja'],
    ['#e8c264','Amarelo'], ['#c9a36a','Areia'], ['#9a9ab8','Cinza']
  ];
  var PRIORIDADES = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

  /* ================= estrutura padrão (sem dado de cliente) ================= */
  function pipesPadrao(){
    return [
      { id:'comercial', nome:'Comercial', tipo:'leads', cor:'#10c98d', desc:'Do site pronto ao contrato fechado.', fases:[
        {k:'site_pronto', n:'Site pronto', d:'ninguém chamou ainda', c:'#c9a36a'},
        {k:'contatado', n:'Contatado', d:'esperando resposta', c:'#e8c264'},
        {k:'conversa', n:'Em conversa', d:'respondeu, está avaliando', c:'#7dc4fc'},
        {k:'proposta', n:'Proposta', d:'valores apresentados', c:'#10c98d', tarefas:['Mandar a proposta em PDF','Combinar data de retorno']},
        {k:'cliente', n:'Cliente', d:'pagando', c:'#34d399', final:true, auto:'entrega:onboarding'},
        {k:'followup', n:'Follow-up depois', d:'retomar mais pra frente', c:'#c4a5ff'},
        {k:'perdido', n:'Não fechou', d:'', c:'#fb8a8a', arq:true},
        {k:'encerrado', n:'Encerrado', d:'foi cliente, saiu', c:'#9a9ab8', arq:true},
        {k:'presente', n:'Presente', d:'não cobrar', c:'#e8c264', arq:true}
      ]},
      { id:'entrega', nome:'Entrega', tipo:'cards', cor:'#7dc4fc', desc:'O projeto de cada cliente, do onboarding ao acompanhamento mensal.', fases: modelos().projeto.fases },
      { id:'empresa', nome:'Zync · Empresa', tipo:'cards', cor:'#c4a5ff', desc:'O que a Zync precisa fazer como empresa: jurídico, contas, marca, processos.', fases: modelos().tarefas.fases }
    ];
  }
  function modelos(){
    return {
      tarefas: { n:'Tarefas', d:'Ideias → A fazer → Fazendo → Esperando → Feito', fases:[
        {k:'ideias', n:'Ideias', d:'um dia, talvez', c:'#9a9ab8'},
        {k:'fazer', n:'A fazer', d:'decidido, falta começar', c:'#c9a36a'},
        {k:'fazendo', n:'Fazendo', d:'em andamento', c:'#7dc4fc'},
        {k:'esperando', n:'Esperando alguém', d:'depende de terceiro', c:'#e8c264'},
        {k:'feito', n:'Feito', d:'', c:'#10c98d', final:true}
      ]},
      projeto: { n:'Projeto de cliente', d:'Onboarding → Produção → Revisão → No ar → Acompanhamento', fases:[
        {k:'onboarding', n:'Onboarding', d:'contrato, acessos, briefing', c:'#c9a36a', tarefas:['Contrato assinado','Pagamento da implantação','Acessos (Instagram, domínio, Google)','Fotos reais e logo','Reunião de briefing']},
        {k:'producao', n:'Produção', d:'construindo', c:'#7dc4fc'},
        {k:'revisao', n:'Revisão do cliente', d:'esperando aprovação', c:'#e8c264', tarefas:['Enviar o link para revisão','Aplicar os ajustes pedidos']},
        {k:'no_ar', n:'No ar', d:'publicado', c:'#10c98d', tarefas:['Domínio apontado e HTTPS','Google Meu Negócio com o link','Treinar o cliente no painel']},
        {k:'mensal', n:'Acompanhamento', d:'mensalidade ativa', c:'#34d399', final:true},
        {k:'encerrado', n:'Encerrado', d:'', c:'#9a9ab8', arq:true}
      ]},
      financeiro: { n:'Financeiro', d:'Contas a pagar e a receber até o pagamento', fases:[
        {k:'receber', n:'A receber', d:'cobrança emitida', c:'#7dc4fc'},
        {k:'pagar', n:'A pagar', d:'conta chegou', c:'#fdba74'},
        {k:'agendado', n:'Agendado', d:'', c:'#e8c264'},
        {k:'pago', n:'Pago / recebido', d:'', c:'#10c98d', final:true}
      ]},
      contratacao: { n:'Contratação', d:'Candidatos → Entrevista → Proposta → Contratado', fases:[
        {k:'candidatos', n:'Candidatos', d:'', c:'#9a9ab8'},
        {k:'entrevista', n:'Entrevista', d:'', c:'#7dc4fc'},
        {k:'proposta', n:'Proposta', d:'', c:'#e8c264'},
        {k:'contratado', n:'Contratado', d:'', c:'#10c98d', final:true, tarefas:['Contrato','Acessos (e-mail, Slack, GitHub)','Apresentação da Zync']},
        {k:'nao_seguiu', n:'Não seguiu', d:'', c:'#fb8a8a', arq:true}
      ]},
      conteudo: { n:'Conteúdo', d:'Ideia → Roteiro → Gravação → Edição → Publicado', fases:[
        {k:'ideia', n:'Ideia', d:'', c:'#9a9ab8'},
        {k:'roteiro', n:'Roteiro', d:'', c:'#c9a36a'},
        {k:'gravacao', n:'Gravação', d:'', c:'#fdba74'},
        {k:'edicao', n:'Edição', d:'', c:'#7dc4fc', tarefas:['Cortar silêncios','Legenda','Versão 9:16','Capa']},
        {k:'publicado', n:'Publicado', d:'', c:'#10c98d', final:true}
      ]},
      branco: { n:'Em branco', d:'A fazer → Feito, você monta o resto', fases:[
        {k:'fazer', n:'A fazer', d:'', c:'#c9a36a'},
        {k:'feito', n:'Feito', d:'', c:'#10c98d', final:true}
      ]}
    };
  }
  function pessoasPadrao(){ return [{id:'natham', n:'Natham', c:'#10c98d'}, {id:'gabriel', n:'Gabriel', c:'#7dc4fc'}]; }
  function etiquetasPadrao(){
    return [
      {id:'urgente', n:'Urgente', c:'#fb8a8a'}, {id:'site', n:'Site', c:'#7dc4fc'},
      {id:'trafego', n:'Tráfego', c:'#fdba74'}, {id:'admin', n:'Jurídico / admin', c:'#c4a5ff'},
      {id:'financeiro', n:'Financeiro', c:'#34d399'}, {id:'conteudo', n:'Conteúdo', c:'#f0a3d0'},
      {id:'indicacao', n:'Indicação', c:'#e8c264'}
    ];
  }

  /* ================= dados (GitHub) ================= */
  var GH = { repo: 'nathamgil/zync-crm', path: 'crm.json', branch: 'main' };
  var CHAVE = 'zync_crm_token';
  var db = null, sha = null, token = null;
  var pendentes = [], enviando = false, timerEnvio = null;

  function lerToken(){ try{ return localStorage.getItem(CHAVE) || sessionStorage.getItem(CHAVE); }catch(_){ return null; } }
  function guardaToken(t, lembrar){ try{ (lembrar ? localStorage : sessionStorage).setItem(CHAVE, t); }catch(_){} }
  function apagaToken(){ try{ localStorage.removeItem(CHAVE); sessionStorage.removeItem(CHAVE); }catch(_){} }

  function api(metodo, corpo){
    return fetch('https://api.github.com/repos/' + GH.repo + '/contents/' + GH.path + (metodo === 'GET' ? '?ref=' + GH.branch + '&t=' + Date.now() : ''), {
      method: metodo, cache: 'no-store',
      headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: corpo ? JSON.stringify(corpo) : undefined
    });
  }
  function de64(b){ var bin = atob(b.replace(/\s/g,'')), u = new Uint8Array(bin.length); for(var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }
  function para64(s){ var u = new TextEncoder().encode(s), bin = ''; for(var i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(bin); }

  /* garante a estrutura nova sem perder nada do arquivo antigo */
  function normaliza(d){
    d.clientes = d.clientes || []; d.timeline = d.timeline || [];
    d.cards = d.cards || [];
    d.pipes = d.pipes && d.pipes.length ? d.pipes : pipesPadrao();
    d.pessoas = d.pessoas && d.pessoas.length ? d.pessoas : pessoasPadrao();
    d.etiquetas = d.etiquetas || etiquetasPadrao();
    if((d.versao||1) < 2) d.versao = 2;
    return d;
  }
  function lerArquivo(){
    return api('GET').then(function(r){
      if(r.status === 401) throw { login: true, msg: 'Chave inválida ou vencida.' };
      if(r.status === 404 || r.status === 403) throw { login: true, msg: 'Essa chave não tem acesso ao repositório de dados.' };
      if(!r.ok) throw { msg: 'GitHub respondeu ' + r.status + '.' };
      return r.json();
    }).then(function(j){ sha = j.sha; db = normaliza(JSON.parse(de64(j.content))); });
  }
  function marcaSync(t){ var e = $('#sync'); if(e) e.textContent = t; }

  /* aplica já na tela e agenda o envio; fn precisa ser repetível (reaplicada em conflito) */
  function muda(fn, msg, semPintar){
    fn(db);
    pendentes.push({ fn: fn, msg: msg });
    marcaSync('salvando…');
    clearTimeout(timerEnvio); timerEnvio = setTimeout(envia, 700);
    if(!semPintar) pinta();
  }
  function envia(tentativa){
    if(enviando || !pendentes.length) return;
    enviando = true;
    var lote = pendentes.slice();
    var msg = lote.length === 1 ? lote[0].msg : lote.length + ' mudanças: ' + lote.map(function(p){ return p.msg; }).slice(0,3).join('; ');
    api('PUT', { message: msg.slice(0, 200), content: para64(JSON.stringify(db, null, 1)), sha: sha, branch: GH.branch }).then(function(r){
      if(r.ok) return r.json().then(function(j){
        sha = j.content.sha; pendentes = pendentes.slice(lote.length); enviando = false;
        marcaSync('salvo ' + new Date().toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'}));
        if(pendentes.length) envia();
      });
      if((r.status === 409 || r.status === 422) && (tentativa||0) < 3){
        return lerArquivo().then(function(){
          pendentes.forEach(function(p){ p.fn(db); }); pinta();
          enviando = false; envia((tentativa||0) + 1);
        });
      }
      enviando = false;
      if(r.status === 401 || r.status === 403){ toast('A chave não pode gravar. Crie com permissão de escrita.', true); marcaSync('NÃO salvo'); return; }
      toast('Não salvou (GitHub ' + r.status + '). Tentando de novo em 10 s.', true); marcaSync('NÃO salvo — tentando de novo');
      setTimeout(envia, 10000);
    }).catch(function(){ enviando = false; marcaSync('sem internet — tentando de novo'); setTimeout(envia, 10000); });
  }
  window.addEventListener('beforeunload', function(e){ if(pendentes.length){ e.preventDefault(); e.returnValue = ''; } });

  function carregar(){
    token = lerToken();
    if(!token){ mostraLogin(); return Promise.resolve(); }
    marcaSync('carregando…');
    return lerArquivo().then(function(){
      escondeLogin(); pinta();
      marcaSync('atualizado ' + new Date().toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'}));
    }).catch(function(e){
      if(e && e.login){ apagaToken(); mostraLogin(e.msg); return; }
      toast('Não consegui ler os dados: ' + (e && e.msg || 'sem internet'), true); marcaSync('erro ao carregar');
    });
  }

  /* ================= acesso aos itens =================
     Lead (db.clientes) e card (db.cards) são o mesmo conceito com nomes de campo
     herdados: lead usa etapa/empresa/proximo_contato; card usa fase/titulo/prazo. */
  function P(id){ return db.pipes.filter(function(p){ return p.id === id; })[0]; }
  function pipeDe(it){ return it.pipe || 'comercial'; }
  function ehLead(it){ return !it.pipe; }
  function faseDe(it){ return ehLead(it) ? it.etapa : it.fase; }
  function campoFase(it){ return ehLead(it) ? 'etapa' : 'fase'; }
  function campoPrazo(it){ return ehLead(it) ? 'proximo_contato' : 'prazo'; }
  function titulo(it){ return (ehLead(it) ? it.empresa : it.titulo) || '(sem título)'; }
  function prazoDe(it){ return it[campoPrazo(it)] || null; }
  function F(pipe, k){ return (pipe.fases || []).filter(function(f){ return f.k === k; })[0] || { k:k, n:k || '—', c:'#9a9ab8' }; }
  function faseObj(it){ var p = P(pipeDe(it)); return p ? F(p, faseDe(it)) : { n:'—', c:'#9a9ab8' }; }
  function itens(pid){
    var p = P(pid); if(!p) return [];
    return p.tipo === 'leads' ? db.clientes : db.cards.filter(function(c){ return c.pipe === pid; });
  }
  function todos(){ return db.clientes.concat(db.cards); }
  function acha(id, d){ d = d || db; return d.clientes.filter(function(x){ return x.id === id; })[0] || d.cards.filter(function(x){ return x.id === id; })[0]; }
  function aberto(it){ var f = faseObj(it); return !f.final && !f.arq; }
  function pessoa(id){ return db.pessoas.filter(function(p){ return p.id === id; })[0]; }
  function etiqueta(id){ return db.etiquetas.filter(function(p){ return p.id === id; })[0]; }
  function iniciais(n){ return String(n||'?').trim().split(/\s+/).map(function(x){ return x[0]; }).slice(0,2).join('').toUpperCase(); }
  function avatar(id, grande){
    var p = pessoa(id);
    if(!p) return '<span class="av vazio" title="Sem responsável">?</span>';
    return '<span class="av" style="--c:' + esc(p.c) + '" title="' + esc(p.n) + '">' + esc(iniciais(p.n)) + '</span>';
  }
  function desde(it){
    if(it.fase_desde) return it.fase_desde;
    var ult = db.timeline.filter(function(t){ return t.cliente_id === it.id && t.tipo === 'etapa'; }).map(function(t){ return t.data; }).sort().pop();
    return ult || it.site_criado_em || (it.criado_em || '').slice(0,10) || null;
  }
  function urg(it){
    var p = prazoDe(it), h = hoje();
    if(!aberto(it)) return { k:'', t: p ? dm(p) : '', o:'9' };
    if(p){
      if(p < h) return { k:'tarde', t:'atrasado ' + dm(p), o:'0' + p };
      if(p === h) return { k:'hoje', t:'hoje', o:'1' };
      if(p <= maisDias(7)) return { k:'semana', t:diaSemana(p), o:'2' + p };
      return { k:'', t:dm(p), o:'5' + p };
    }
    if(ehLead(it) && (it.etapa === 'conversa' || it.etapa === 'proposta')) return { k:'neg', t:'negociando · sem data', o:'3' };
    return { k:'', t:'', o:'6' };
  }
  function chk(it){ var c = it.checklist || []; return { tot:c.length, ok:c.filter(function(x){ return x.ok; }).length }; }

  /* ================= escrita ================= */
  function altera(id, dados, msg, semPintar){
    var it = acha(id); if(!it) return;
    muda(function(d){ var x = acha(id, d); if(x){ Object.assign(x, dados); x.atualizado_em = agora(); } }, msg || ('Atualiza ' + titulo(it)), semPintar);
  }
  function registra(id, tipo, texto, data){
    var row = { id: uid('t'), cliente_id: id, tipo: tipo, texto: texto, data: data || hoje(), criado_em: agora(), autor: st.eu };
    var it = acha(id);
    muda(function(d){ if(!d.timeline.some(function(t){ return t.id === row.id; })) d.timeline.push(row); }, tipo + ': ' + (it ? titulo(it) : id), true);
    return row;
  }
  function novoItem(pid, fase, nome, extra){
    var p = P(pid), row;
    if(p.tipo === 'leads'){
      row = Object.assign({ id: uid('c'), empresa: nome, etapa: fase, links: [], ordem: 0, criado_em: agora(), site_criado_em: hoje(), fase_desde: hoje(),
        slug: slug(nome).replace(/_/g,'-') + '-' + Date.now().toString(36).slice(-4) }, extra || {});
    } else {
      row = Object.assign({ id: uid('k'), pipe: pid, fase: fase, titulo: nome, ordem: 0, criado_em: agora(), fase_desde: hoje(), checklist: [], etiquetas: [], resp: st.eu }, extra || {});
    }
    var f = F(p, fase);
    if(f.tarefas && f.tarefas.length) row.checklist = (row.checklist || []).concat(f.tarefas.map(function(t){ return { id: uid('i'), t: t, ok: false }; }));
    muda(function(d){
      if(acha(row.id, d)) return;
      (p.tipo === 'leads' ? d.clientes : d.cards).push(JSON.parse(JSON.stringify(row)));
    }, 'Novo em ' + p.nome + ': ' + nome);
    registra(row.id, 'criado', 'Criado em ' + f.n + '.');
    return row;
  }

  /* move de fase e roda as automações da fase de destino */
  function mover(id, fase, ordem){
    var it = acha(id); if(!it) return;
    var p = P(pipeDe(it)), antes = faseDe(it), dados = {};
    if(ordem !== undefined) dados.ordem = ordem;
    if(antes === fase){ if(ordem !== undefined) altera(id, dados, 'Reordena ' + titulo(it)); return; }
    dados[campoFase(it)] = fase; dados.fase_desde = hoje();
    var destino = F(p, fase);
    var novos = (destino.tarefas || []).filter(function(t){ return !(it.checklist || []).some(function(c){ return c.t === t; }); })
      .map(function(t){ return { id: uid('i'), t: t, ok: false }; });
    muda(function(d){
      var x = acha(id, d); if(!x) return;
      Object.assign(x, dados); x.atualizado_em = agora();
      if(novos.length){ x.checklist = x.checklist || []; novos.forEach(function(n){ if(!x.checklist.some(function(c){ return c.id === n.id; })) x.checklist.push(n); }); }
    }, titulo(it) + ': ' + F(p, antes).n + ' → ' + destino.n, true);
    registra(id, 'etapa', F(p, antes).n + ' → ' + destino.n);
    var avisos = [titulo(it) + ' foi para ' + destino.n + '.'];
    if(novos.length) avisos.push(novos.length + ' itens de checklist da fase.');
    if(destino.auto){
      var alvo = destino.auto.split(':'), pa = P(alvo[0]);
      if(pa && !(it.vinculos || []).some(function(v){ var o = acha(v); return o && pipeDe(o) === pa.id; })){
        var novo = novoItem(pa.id, alvo[1] || pa.fases[0].k, titulo(it), { vinculos: [id], resp: it.resp || st.eu, etiquetas: (it.etiquetas || []).slice() });
        liga(id, novo.id);
        avisos.push('Card criado em ' + pa.nome + '.');
      }
    }
    pinta();
    toast(avisos.join(' '));
  }
  function liga(a, b){
    muda(function(d){
      [[a,b],[b,a]].forEach(function(par){ var x = acha(par[0], d); if(x){ x.vinculos = x.vinculos || []; if(x.vinculos.indexOf(par[1]) < 0) x.vinculos.push(par[1]); } });
    }, 'Liga cards', true);
  }
  function concluir(id){
    var it = acha(id), p = P(pipeDe(it));
    var fim = p.fases.filter(function(f){ return f.final; })[0];
    if(!fim){ toast('Esta pipe não tem fase de conclusão. Marque uma em ⚙ Configurar pipe.', true); return; }
    mover(id, fim.k);
  }

  /* ================= estado da tela ================= */
  var st = {
    rota: 'inicio', aberto: null,
    eu: ls('zf_eu') || 'natham',
    modo: {}, ord: {},
    f: { q:'', resp:'', etq:'', prazo:'', arq: ls('zf_arq') === '1', meus: ls('zf_meus') === '1' }
  };
  try{ st.modo = JSON.parse(ls('zf_modo') || '{}'); }catch(_){}

  function rotaAtual(){
    var h = location.hash.replace(/^#/, '');
    if(h.indexOf('p/') === 0) return h;
    if(h === 'agenda') return 'agenda';
    if(h === 'pipeline') return 'p/comercial';
    return 'inicio';
  }
  function ir(r){ if(location.hash !== '#' + r) location.hash = r; else { st.rota = r; pinta(); } }
  window.addEventListener('hashchange', function(){ st.rota = rotaAtual(); fechaModal(); pinta(); window.scrollTo(0,0); });

  /* ================= pintura ================= */
  function pinta(){
    if(!db) return;
    st.rota = rotaAtual();
    pintaNav();
    var cli = db.clientes.filter(function(l){ return l.etapa === 'cliente'; });
    var mrr = cli.reduce(function(s,l){ return s + (Number(l.valor_mensal)||0); }, 0);
    $('#quem').textContent = (pessoa(st.eu) ? pessoa(st.eu).n + ' · ' : '') + cli.length + (cli.length === 1 ? ' cliente' : ' clientes') + (mrr ? ' · ' + brl(mrr) + '/mês' : '');
    if(st.rota === 'inicio') pintaInicio();
    else if(st.rota === 'agenda') pintaAgenda();
    else {
      var p = P(st.rota.slice(2));
      if(!p){ ir('inicio'); return; }
      pintaPipe(p);
    }
  }

  function pintaNav(){
    var r = st.rota;
    var h = '<a href="#inicio" class="' + (r === 'inicio' ? 'on' : '') + '">Início</a>';
    db.pipes.forEach(function(p){
      var n = itens(p.id).filter(aberto).length;
      h += '<a href="#p/' + esc(p.id) + '" class="' + (r === 'p/' + p.id ? 'on' : '') + '"><span class="bola" style="background:' + esc(p.cor) + '"></span>' + esc(p.nome) + ' <span class="n nums">' + n + '</span></a>';
    });
    h += '<a href="#agenda" class="' + (r === 'agenda' ? 'on' : '') + '">Agenda</a>';
    h += '<a href="#" class="mais" data-nova-pipe>+ Pipe</a>';
    $('#nav').innerHTML = h;
  }

  function k(rot, v, sub, cls, acao){
    return '<' + (acao ? 'button ' + acao : 'div') + ' class="kpi' + (cls ? ' ' + cls : '') + '"><div class="k">' + rot + '</div><div class="v nums">' + v + '</div>' + (sub ? '<div class="s">' + sub + '</div>' : '') + '</' + (acao ? 'button' : 'div') + '>';
  }
  function chipPipe(it){ var p = P(pipeDe(it)); return p ? '<span class="chip-pipe" style="--c:' + esc(p.cor) + '">' + esc(p.nome) + '</span>' : ''; }

  /* ---------- Início ---------- */
  function pintaInicio(){
    var h = hoje(), semana = maisDias(7), atras7 = maisDias(-7);
    var abertos = todos().filter(aberto);
    var meus = st.f.meus ? abertos.filter(function(i){ return i.resp === st.eu; }) : abertos;
    var tarde = meus.filter(function(i){ var p = prazoDe(i); return p && p < h; });
    var deHoje = meus.filter(function(i){ return prazoDe(i) === h; });
    var prox = meus.filter(function(i){ var p = prazoDe(i); return p && p > h && p <= semana; });
    var neg = db.clientes.filter(function(l){ return l.etapa === 'conversa' || l.etapa === 'proposta'; });
    var potImpl = neg.reduce(function(s,l){ return s + (Number(l.valor_implantacao)||0); }, 0);
    var potMes = neg.reduce(function(s,l){ return s + (Number(l.valor_mensal)||0); }, 0);
    var cli = db.clientes.filter(function(l){ return l.etapa === 'cliente'; });
    var mrr = cli.reduce(function(s,l){ return s + (Number(l.valor_mensal)||0); }, 0);
    var feitos = db.cards.filter(function(c){ var f = faseObj(c); return f.final && (c.fase_desde || '') >= atras7; }).length;
    var contatos = db.timeline.filter(function(t){ return t.tipo === 'contato' && t.data >= atras7; }).length;
    var semContato = db.clientes.filter(function(l){ return l.etapa === 'site_pronto'; }).length;

    var html = '<div class="titulo"><div><h1>Bom ' + (new Date().getHours() < 12 ? 'dia' : new Date().getHours() < 18 ? 'tarde' : 'noite') + (pessoa(st.eu) ? ', ' + esc(pessoa(st.eu).n) : '') + '</h1>' +
      '<p>' + new Date().toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long'}) + ' · ' + abertos.length + ' cards abertos em ' + db.pipes.length + ' pipes</p></div>' +
      '<div class="dir"><label class="chk"><input type="checkbox" id="f-meus"' + (st.f.meus ? ' checked' : '') + '> Só os meus</label><button class="btn pri" data-novo>+ Novo card</button></div></div>';

    html += '<div class="kpis">' +
      k('Atrasados', tarde.length, 'prazo vencido', tarde.length ? 'alerta' : '', 'data-ir="agenda"') +
      k('Para hoje', deHoje.length, 'prazo hoje', '', 'data-ir="agenda"') +
      k('Próximos 7 dias', prox.length, 'com prazo marcado', '', 'data-ir="agenda"') +
      k('Negociando', neg.length, (potImpl ? brl(potImpl) + ' impl.' : '') + (potMes ? ' · ' + brl(potMes) + '/mês' : ''), '', 'data-ir="p/comercial"') +
      k('Clientes', cli.length, mrr ? brl(mrr) + '/mês' : 'sem mensalidade cadastrada', '', 'data-ir="p/comercial"') +
      k('Semana', feitos + ' feitos', contatos + ' contatos · ' + semContato + ' sites sem contato') +
      '</div>';

    /* fila: o que fazer agora */
    function linha(i){
      var u = urg(i), w = ehLead(i) ? wa(i.whatsapp) : '', g = ehLead(i) ? ig(i.instagram) : '';
      var sub = ehLead(i) ? (i.proximo_passo || [i.segmento, i.cidade].filter(Boolean).join(' · ')) : (faseObj(i).n + (chk(i).tot ? ' · checklist ' + chk(i).ok + '/' + chk(i).tot : ''));
      return '<li><div><div class="nm">' + chipPipe(i) + '<span>' + esc(titulo(i)) + '</span>' + (u.t ? '<span class="tag ' + u.k + '">' + esc(u.t) + '</span>' : '') + '</div>' +
        '<div class="ps">' + esc(sub) + '</div></div><div class="ac">' +
        (w ? '<a class="btn mini" href="' + esc(w) + '" target="_blank" rel="noopener">WhatsApp</a>' : g ? '<a class="btn mini" href="' + esc(g) + '" target="_blank" rel="noopener">Direct</a>' : '') +
        (!ehLead(i) ? '<button class="btn mini ok" data-concluir="' + esc(i.id) + '">✓ Concluir</button>' : '') +
        '<button class="btn mini" data-abre="' + esc(i.id) + '">Abrir</button></div></li>';
    }
    var ordena = function(a,b){ return urg(a).o.localeCompare(urg(b).o) || titulo(a).localeCompare(titulo(b)); };
    var negSem = st.f.meus ? [] : neg.filter(function(l){ return !l.proximo_contato; });
    var fila = '';
    if(tarde.length) fila += '<div class="grupo tarde">Atrasados · ' + tarde.length + '</div><ul class="fila">' + tarde.sort(ordena).map(linha).join('') + '</ul>';
    if(deHoje.length) fila += '<div class="grupo hoje">Hoje · ' + deHoje.length + '</div><ul class="fila">' + deHoje.sort(ordena).map(linha).join('') + '</ul>';
    if(prox.length) fila += '<div class="grupo">Próximos 7 dias · ' + prox.length + '</div><ul class="fila">' + prox.sort(ordena).map(linha).join('') + '</ul>';
    if(negSem.length) fila += '<div class="grupo">Negociando sem data marcada · ' + negSem.length + '</div><ul class="fila">' + negSem.map(linha).join('') + '</ul>';
    if(!fila) fila = '<p class="vazia">Nada vencendo. Marque prazos nos cards para eles aparecerem aqui.</p>';

    /* resumo das pipes */
    var resumo = db.pipes.map(function(p){
      var its = itens(p.id), fs = p.fases.filter(function(f){ return !f.arq; }), tot = its.filter(function(i){ return !F(p, faseDe(i)).arq; }).length || 1;
      var cont = fs.map(function(f){ return { f:f, n: its.filter(function(i){ return faseDe(i) === f.k; }).length }; });
      return '<button class="rp" data-ir="p/' + esc(p.id) + '"><div class="l1"><span class="bola" style="width:11px;height:11px;border-radius:50%;background:' + esc(p.cor) + '"></span>' + esc(p.nome) +
        '<span class="n">' + its.filter(aberto).length + ' abertos</span></div>' +
        '<div class="empilhada">' + cont.map(function(c){ return c.n ? '<span style="width:' + (c.n/tot*100) + '%;background:' + esc(c.f.c) + '" title="' + esc(c.f.n) + ': ' + c.n + '"></span>' : ''; }).join('') + '</div>' +
        '<div class="legenda">' + cont.map(function(c){ return '<span><i style="background:' + esc(c.f.c) + '"></i>' + esc(c.f.n) + ' <b>' + c.n + '</b></span>'; }).join('') + '</div></button>';
    }).join('');

    html += '<div class="duas"><div class="bloco"><div class="cab-b"><h3>O que fazer agora</h3></div>' + fila + '</div>' +
      '<div class="pilha"><div class="bloco"><div class="cab-b"><h3>Pipes</h3></div><div class="resumo" style="grid-template-columns:1fr">' + resumo + '</div></div>' +
      '<div class="bloco"><div class="cab-b"><h3>Últimos movimentos</h3></div>' + movimentos(null, 10) + '</div></div></div>';
    $('#view').innerHTML = html;
  }

  function movimentos(pid, n){
    var lista = db.timeline.slice().sort(function(a,b){ return (b.criado_em||b.data||'').localeCompare(a.criado_em||a.data||''); })
      .filter(function(t){ var it = acha(t.cliente_id); return it && (!pid || pipeDe(it) === pid); }).slice(0, n);
    if(!lista.length) return '<p class="vazia">Nada registrado ainda.</p>';
    var nomes = { etapa:'moveu', contato:'contato', comentario:'comentou', criado:'criou', checklist:'checklist' };
    return '<ul class="hist">' + lista.map(function(t){
      var it = acha(t.cliente_id), pe = pessoa(t.autor);
      return '<li><span class="d">' + dm(t.data) + '</span><span class="t"><b>' + esc(nomes[t.tipo] || t.tipo) + '</b><button class="lk" data-abre="' + esc(it.id) + '">' + esc(titulo(it)) + '</button> — ' + esc(String(t.texto).slice(0, 140)) +
        (pe ? '<span class="quem">' + esc(pe.n) + '</span>' : '') + '</span></li>';
    }).join('') + '</ul>';
  }

  /* ---------- Pipe ---------- */
  function filtra(p, lista){
    var q = st.f.q.trim().toLowerCase();
    return lista.filter(function(i){
      if(st.f.resp && (st.f.resp === '_sem' ? i.resp : i.resp !== st.f.resp)) return false;
      if(st.f.etq && (i.etiquetas || []).indexOf(st.f.etq) < 0) return false;
      if(st.f.prazo){
        var pz = prazoDe(i), h = hoje();
        if(st.f.prazo === 'tarde' && !(pz && pz < h && aberto(i))) return false;
        if(st.f.prazo === 'hoje' && pz !== h) return false;
        if(st.f.prazo === 'semana' && !(pz && pz >= h && pz <= maisDias(7))) return false;
        if(st.f.prazo === 'sem' && pz) return false;
      }
      if(!q) return true;
      return [titulo(i), i.segmento, i.cidade, i.instagram, i.review, i.notas, i.proximo_passo, i.descricao,
        (i.checklist || []).map(function(c){ return c.t; }).join(' ')].join(' ').toLowerCase().indexOf(q) > -1;
    });
  }
  function ordenaCol(a,b){ return (a.ordem||0) - (b.ordem||0) || urg(a).o.localeCompare(urg(b).o) || titulo(a).localeCompare(titulo(b)); }

  function pintaPipe(p){
    var modo = st.modo[p.id] || 'kanban';
    var foco = document.activeElement && document.activeElement.id;
    var fs = p.fases.filter(function(f){ return st.f.arq || !f.arq; });
    var opt = function(v, t, atual){ return '<option value="' + esc(v) + '"' + (v === atual ? ' selected' : '') + '>' + esc(t) + '</option>'; };
    var html = '<div class="titulo"><div><h1><span class="bola" style="background:' + esc(p.cor) + '"></span>' + esc(p.nome) + '</h1>' + (p.desc ? '<p>' + esc(p.desc) + '</p>' : '') + '</div>' +
      '<div class="dir"><div class="modos" role="tablist">' +
        ['kanban','lista','relatorio'].map(function(m){ return '<button data-modo="' + m + '" class="' + (m === modo ? 'on' : '') + '" role="tab" aria-selected="' + (m === modo) + '">' + {kanban:'Kanban', lista:'Lista', relatorio:'Relatório'}[m] + '</button>'; }).join('') +
      '</div><button class="btn" data-config-pipe="' + esc(p.id) + '">⚙ Configurar pipe</button><button class="btn pri" data-novo="' + esc(p.id) + '">+ Novo ' + (p.tipo === 'leads' ? 'lead' : 'card') + '</button></div></div>';

    if(modo !== 'relatorio'){
      html += '<div class="ferr">' +
        '<input class="busca" id="busca" type="search" placeholder="Buscar…" aria-label="Buscar" value="' + esc(st.f.q) + '">' +
        '<select id="f-resp" aria-label="Responsável" class="' + (st.f.resp ? 'sel-on' : '') + '">' + opt('', 'Todos os responsáveis', st.f.resp) + db.pessoas.map(function(x){ return opt(x.id, x.n, st.f.resp); }).join('') + opt('_sem', 'Sem responsável', st.f.resp) + '</select>' +
        '<select id="f-etq" aria-label="Etiqueta" class="' + (st.f.etq ? 'sel-on' : '') + '">' + opt('', 'Todas as etiquetas', st.f.etq) + db.etiquetas.map(function(x){ return opt(x.id, x.n, st.f.etq); }).join('') + '</select>' +
        '<select id="f-prazo" aria-label="Prazo" class="' + (st.f.prazo ? 'sel-on' : '') + '">' + opt('', 'Qualquer prazo', st.f.prazo) + opt('tarde','Atrasados',st.f.prazo) + opt('hoje','Vence hoje',st.f.prazo) + opt('semana','Próximos 7 dias',st.f.prazo) + opt('sem','Sem prazo',st.f.prazo) + '</select>' +
        (p.fases.some(function(f){ return f.arq; }) ? '<label class="chk"><input type="checkbox" id="f-arq"' + (st.f.arq ? ' checked' : '') + '> Fases arquivadas</label>' : '') +
        ((st.f.q || st.f.resp || st.f.etq || st.f.prazo) ? '<button class="btn mini" id="f-limpa">Limpar filtros</button>' : '') +
      '</div>';
    }

    if(modo === 'kanban'){
      html += '<div class="atalhos" aria-label="Ir para a fase">' + fs.map(function(f){ return '<button data-pula="' + esc(f.k) + '"><i style="background:' + esc(f.c) + '"></i>' + esc(f.n) + '</button>'; }).join('') + '</div>';
      html += '<div class="board" id="board">' + fs.map(function(f){
        var its = filtra(p, itens(p.id).filter(function(i){ return faseDe(i) === f.k; })).sort(ordenaCol);
        var soma = p.tipo === 'leads' ? its.reduce(function(s,l){ return s + (Number(l.valor_mensal)||0); }, 0) : its.reduce(function(s,c){ return s + (Number(c.valor)||0); }, 0);
        return '<div class="col" data-fase="' + esc(f.k) + '" data-pipe="' + esc(p.id) + '">' +
          '<div class="col-cab" style="--c:' + esc(f.c) + '"><div class="l1"><b>' + esc(f.n) + '</b>' + (f.final ? '<span class="fim">conclusão</span>' : '') + '<span class="n nums">' + its.length + '</span></div>' +
          (f.d ? '<small>' + esc(f.d) + '</small>' : '') + (soma ? '<span class="soma">' + brl(soma) + (p.tipo === 'leads' ? '/mês' : '') + '</span>' : '') + '</div>' +
          '<div class="cards">' + (its.length ? its.map(cardHtml).join('') : '<div class="vazia">Arraste um card para cá</div>') + '</div>' +
          '<form class="qa" data-qa="' + esc(f.k) + '"><input placeholder="+ ' + (p.tipo === 'leads' ? 'Novo lead' : 'Novo card') + ' aqui" aria-label="Novo card em ' + esc(f.n) + '"></form></div>';
      }).join('') + '</div>';
    } else if(modo === 'lista'){
      html += listaHtml(p, fs);
    } else {
      html += relatorioHtml(p);
    }
    var sl = $('#board') ? $('#board').scrollLeft : 0;
    $('#view').innerHTML = html;
    if($('#board')) $('#board').scrollLeft = sl;
    if(foco && $('#' + foco)){ var el = $('#' + foco); el.focus(); if(el.setSelectionRange && el.type === 'search'){ var n = el.value.length; el.setSelectionRange(n, n); } }
  }

  function cardHtml(i){
    var u = urg(i), c = chk(i), dz = dias(desde(i));
    var etqs = (i.etiquetas || []).map(etiqueta).filter(Boolean);
    var sub = ehLead(i) ? [i.segmento, i.cidade].filter(Boolean).join(' · ') : '';
    var valor = ehLead(i) ? ((i.valor_implantacao ? brl(i.valor_implantacao) : '') + (i.valor_mensal ? (i.valor_implantacao ? ' + ' : '') + brl(i.valor_mensal) + '/m' : '')) : (i.valor ? brl(i.valor) : '');
    var vinc = (i.vinculos || []).length;
    var coments = db.timeline.filter(function(t){ return t.cliente_id === i.id && (t.tipo === 'comentario' || t.tipo === 'contato'); }).length;
    return '<button class="card' + (i.prioridade === 'alta' ? ' prio-alta' : '') + '" draggable="true" data-id="' + esc(i.id) + '">' +
      (etqs.length ? '<span class="etqs">' + etqs.map(function(e){ return '<span class="etq" style="--c:' + esc(e.c) + '">' + esc(e.n) + '</span>'; }).join('') + '</span>' : '') +
      '<span class="nm">' + esc(titulo(i)) + '</span>' +
      (sub ? '<span class="sb">' + esc(sub) + '</span>' : '') +
      (ehLead(i) && i.proximo_passo ? '<span class="ps">→ ' + esc(i.proximo_passo) + '</span>' : '') +
      (c.tot ? '<span class="prog' + (c.ok === c.tot ? ' ok' : '') + '"><span class="tr"><span style="width:' + Math.round(c.ok/c.tot*100) + '%"></span></span>' + c.ok + '/' + c.tot + '</span>' : '') +
      '<span class="rodape">' +
        (u.t ? '<span class="tag ' + u.k + '">' + esc(u.t) + '</span>' : '') +
        (valor ? '<span class="tag val">' + valor + '</span>' : '') +
        (i.prioridade === 'alta' ? '<span class="tag tarde">alta</span>' : '') +
        (aberto(i) && dz !== null && dz >= 14 ? '<span class="tag velho" title="Dias nesta fase">⏱ ' + dz + 'd parado</span>' : '') +
        (coments ? '<span class="tag" title="Comentários e contatos">💬 ' + coments + '</span>' : '') +
        (vinc ? '<span class="tag" title="Cards ligados">🔗 ' + vinc + '</span>' : '') +
        avatar(i.resp) +
      '</span></button>';
  }

  function listaHtml(p, fs){
    var o = st.ord[p.id] || { c:'fase', d:1 };
    var ordemFase = {}; p.fases.forEach(function(f, n){ ordemFase[f.k] = n; });
    var its = filtra(p, itens(p.id).filter(function(i){ return st.f.arq || !F(p, faseDe(i)).arq; }));
    var val = function(i){
      switch(o.c){
        case 'titulo': return titulo(i).toLowerCase();
        case 'fase': return ('00' + ordemFase[faseDe(i)]).slice(-3) + urg(i).o;
        case 'resp': return pessoa(i.resp) ? pessoa(i.resp).n : 'zzz';
        case 'prazo': return prazoDe(i) || '9999';
        case 'chk': var c = chk(i); return c.tot ? c.ok / c.tot : -1;
        case 'dias': return dias(desde(i)) || 0;
        case 'valor': return ehLead(i) ? (Number(i.valor_mensal)||0) * 12 + (Number(i.valor_implantacao)||0) : Number(i.valor)||0;
      }
    };
    its.sort(function(a,b){ var x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * o.d; });
    var th = function(c, t){ return '<th><button data-ord="' + c + '">' + t + (o.c === c ? (o.d > 0 ? ' ▲' : ' ▼') : '') + '</button></th>'; };
    return '<div class="tabela-wrap"><table class="tab"><thead><tr>' + th('titulo','Card') + th('fase','Fase') + th('resp','Responsável') + th('prazo', p.tipo === 'leads' ? 'Próx. contato' : 'Prazo') +
      th('chk','Checklist') + '<th>Etiquetas</th>' + th('dias','Dias na fase') + th('valor','Valor') + '</tr></thead><tbody>' +
      (its.length ? its.map(function(i){
        var u = urg(i), c = chk(i), f = F(p, faseDe(i)), etqs = (i.etiquetas || []).map(etiqueta).filter(Boolean);
        var valor = ehLead(i) ? ((i.valor_implantacao ? brl(i.valor_implantacao) : '') + (i.valor_mensal ? (i.valor_implantacao ? ' + ' : '') + brl(i.valor_mensal) + '/m' : '')) : (i.valor ? brl(i.valor) : '');
        return '<tr><td><button class="tt" data-abre="' + esc(i.id) + '">' + esc(titulo(i)) + '</button>' + (ehLead(i) && i.segmento ? '<div style="font-size:12.5px;color:var(--muted)">' + esc(i.segmento) + '</div>' : '') + '</td>' +
          '<td><select data-lista-fase="' + esc(i.id) + '" aria-label="Fase" style="border-left:5px solid ' + esc(f.c) + '">' + p.fases.map(function(x){ return '<option value="' + esc(x.k) + '"' + (x.k === f.k ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('') + '</select></td>' +
          '<td><span class="pill">' + avatar(i.resp) + esc(pessoa(i.resp) ? pessoa(i.resp).n : '—') + '</span></td>' +
          '<td>' + (u.t ? '<span class="tag ' + u.k + '">' + esc(u.t) + '</span>' : '<span style="color:var(--dim)">—</span>') + '</td>' +
          '<td>' + (c.tot ? '<span class="prog' + (c.ok === c.tot ? ' ok' : '') + '" style="min-width:110px"><span class="tr"><span style="width:' + Math.round(c.ok/c.tot*100) + '%"></span></span>' + c.ok + '/' + c.tot + '</span>' : '<span style="color:var(--dim)">—</span>') + '</td>' +
          '<td><span class="etqs" style="display:flex;gap:4px;flex-wrap:wrap">' + etqs.map(function(e){ return '<span class="etq" style="--c:' + esc(e.c) + '">' + esc(e.n) + '</span>'; }).join('') + '</span></td>' +
          '<td class="nums">' + (dias(desde(i)) !== null ? dias(desde(i)) + 'd' : '—') + '</td>' +
          '<td class="nums" style="white-space:nowrap">' + (valor || '<span style="color:var(--dim)">—</span>') + '</td></tr>';
      }).join('') : '<tr><td colspan="8" style="color:var(--dim);padding:20px">Nenhum card com esses filtros.</td></tr>') +
      '</tbody></table></div>';
  }

  function relatorioHtml(p){
    var its = itens(p.id), h = hoje();
    var abertos = its.filter(aberto);
    var tarde = abertos.filter(function(i){ var z = prazoDe(i); return z && z < h; });
    var parados = abertos.filter(function(i){ return (dias(desde(i)) || 0) >= 14; });
    var media = abertos.length ? Math.round(abertos.reduce(function(s,i){ return s + (dias(desde(i)) || 0); }, 0) / abertos.length) : 0;
    var ids = {}; its.forEach(function(i){ ids[i.id] = 1; });
    var tl = db.timeline.filter(function(t){ return ids[t.cliente_id]; });
    var conc30 = its.filter(function(i){ return F(p, faseDe(i)).final && (i.fase_desde || '') >= maisDias(-30); }).length;

    var html = '<div class="kpis">' + k('Abertos', abertos.length, its.length + ' no total') + k('Atrasados', tarde.length, 'prazo vencido', tarde.length ? 'alerta' : '') +
      k('Parados', parados.length, '14+ dias na mesma fase', parados.length ? 'alerta' : '') + k('Média na fase', media + 'd', 'dos abertos') +
      k('Concluídos', conc30, 'nos últimos 30 dias') + k('Movimentos', tl.filter(function(t){ return t.data >= maisDias(-30); }).length, 'nos últimos 30 dias') + '</div>';

    var max = 1, linhas = p.fases.map(function(f){
      var na = its.filter(function(i){ return faseDe(i) === f.k; });
      var md = na.length ? Math.round(na.reduce(function(s,i){ return s + (dias(desde(i)) || 0); }, 0) / na.length) : 0;
      max = Math.max(max, na.length); return { f:f, n:na.length, md:md, atr: na.filter(function(i){ var z = prazoDe(i); return z && z < h && aberto(i); }).length };
    });
    html += '<div class="duas"><div class="bloco"><div class="cab-b"><h3>Cards por fase</h3></div><div class="rel-barras">' + linhas.map(function(l){
      return '<div class="rb"><span class="nome">' + esc(l.f.n) + '</span><span class="tr"><span style="width:' + (l.n/max*100) + '%;background:' + esc(l.f.c) + '"></span></span><span class="n">' + l.n + (l.n ? ' · ' + l.md + 'd' : '') + '</span></div>';
    }).join('') + '</div><p style="font-size:13px;margin-top:10px">Número ao lado: quantos cards e a média de dias que estão parados nessa fase.</p></div>';

    /* movimento por semana (últimas 8) */
    var sem = [];
    for(var s = 7; s >= 0; s--){
      var ini = maisDias(-7*s - 6), fim = maisDias(-7*s);
      sem.push({ ini:ini, n: tl.filter(function(t){ return t.data >= ini && t.data <= fim; }).length });
    }
    var mx = Math.max.apply(null, sem.map(function(x){ return x.n; }).concat([1]));
    html += '<div class="pilha"><div class="bloco"><div class="cab-b"><h3>Movimento por semana</h3></div><div class="semanas">' + sem.map(function(x){
      return '<div class="s"><b>' + x.n + '</b><span style="height:' + Math.max(2, x.n/mx*100) + '%"></span><small>' + dm(x.ini) + '</small></div>';
    }).join('') + '</div></div>';

    if(p.tipo === 'leads'){
      var ordem = ['site_pronto','contatado','conversa','proposta','cliente'];
      var alcance = ordem.map(function(kk, n){ var pos = ordem.slice(n); return { f:F(p, kk), n: its.filter(function(i){ return pos.indexOf(i.etapa) > -1 || (n <= 2 && i.etapa === 'followup') || (n <= 1 && (i.etapa === 'perdido' || i.etapa === 'encerrado')); }).length }; });
      var base = alcance[0].n || 1;
      html += '<div class="bloco"><div class="cab-b"><h3>Funil de conversão</h3></div><div class="rel-barras">' + alcance.map(function(a){
        return '<div class="rb"><span class="nome">' + esc(a.f.n) + '</span><span class="tr"><span style="width:' + (a.n/base*100) + '%;background:' + esc(a.f.c) + '"></span></span><span class="n">' + a.n + ' · ' + Math.round(a.n/base*100) + '%</span></div>';
      }).join('') + '</div><p style="font-size:13px;margin-top:10px">Quantos leads chegaram pelo menos até cada etapa (estimado pela etapa atual).</p></div>';
    }
    html += '</div></div>';
    html += '<div class="bloco"><div class="cab-b"><h3>Últimos movimentos nesta pipe</h3></div>' + movimentos(p.id, 15) + '</div>';
    return html;
  }

  /* ---------- Agenda ---------- */
  function pintaAgenda(){
    var h = hoje(), lim = maisDias(30);
    var lista = todos().filter(function(i){ var z = prazoDe(i); return z && aberto(i) && z <= lim && (!st.f.meus || i.resp === st.eu); });
    var porDia = {};
    lista.forEach(function(i){ var z = prazoDe(i); var key = z < h ? 'atrasado' : z; (porDia[key] = porDia[key] || []).push(i); });
    var chaves = Object.keys(porDia).sort(function(a,b){ return a === 'atrasado' ? -1 : b === 'atrasado' ? 1 : a.localeCompare(b); });
    var html = '<div class="titulo"><div><h1>Agenda</h1><p>Tudo que tem prazo nos próximos 30 dias, em todas as pipes.</p></div><div class="dir"><label class="chk"><input type="checkbox" id="f-meus"' + (st.f.meus ? ' checked' : '') + '> Só os meus</label></div></div>';
    html += chaves.length ? '<div class="agenda">' + chaves.map(function(kk){
      var its = porDia[kk].sort(function(a,b){ return (prazoDe(a)||'').localeCompare(prazoDe(b)||''); });
      var tit = kk === 'atrasado' ? 'Atrasados' : kk === h ? 'Hoje' : kk === maisDias(1) ? 'Amanhã' : diaSemana(kk);
      return '<div class="dia' + (kk === 'atrasado' ? ' tarde' : '') + '"><h3>' + esc(tit) + ' <small>' + its.length + '</small></h3><ul class="fila">' + its.map(function(i){
        return '<li><div><div class="nm">' + chipPipe(i) + '<span>' + esc(titulo(i)) + '</span>' + (kk === 'atrasado' ? '<span class="tag tarde">' + dm(prazoDe(i)) + '</span>' : '') + '</div><div class="ps">' + esc(faseObj(i).n) + (pessoa(i.resp) ? ' · ' + esc(pessoa(i.resp).n) : '') + '</div></div>' +
          '<div class="ac"><button class="btn mini" data-abre="' + esc(i.id) + '">Abrir</button></div></li>';
      }).join('') + '</ul></div>';
    }).join('') + '</div>' : '<p class="vazia">Nenhum prazo nos próximos 30 dias.</p>';
    $('#view').innerHTML = html;
  }

  /* ================= modal do card ================= */
  var CAMPOS_LEAD = [
    ['segmento','Nicho',''], ['cidade','Bairro / cidade',''],
    ['whatsapp','WhatsApp',''], ['instagram','Instagram',''],
    ['site_url','Link do site','url','largo'],
    ['valor_implantacao','Implantação (R$)','num'], ['valor_mensal','Mensalidade (R$)','num'],
    ['valor_texto','Proposta como foi falada','','largo'], ['proximo_passo','Próximo passo','','largo'],
    ['review','O que o site faz','area','largo'], ['falta','O que falta confirmar','area','largo']
  ];

  function abre(id){
    var it = acha(id); if(!it){ fechaModal(); return; }
    var corpoEsq = $('#modal .m-esq'), corpoDir = $('#modal .m-dir');
    var rolagem = st.aberto === id && corpoEsq ? [corpoEsq.scrollTop, corpoDir.scrollTop] : null;
    st.aberto = id;
    var p = P(pipeDe(it)), f = faseObj(it), lead = ehLead(it), c = chk(it);
    var idxAtual = p.fases.indexOf(f);
    var visiveis = p.fases.filter(function(x){ return !x.arq || x.k === f.k; });
    var arquivadas = p.fases.filter(function(x){ return x.arq && x.k !== f.k; });

    var links = '';
    if(lead){
      if(seguro(it.site_url)) links += '<a class="btn pri mini" href="' + esc(it.site_url) + '" target="_blank" rel="noopener">Abrir site ↗</a>';
      (it.links || []).forEach(function(x){ if(seguro(x.url)) links += '<a class="btn mini" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.rotulo) + ' ↗</a>'; });
      if(wa(it.whatsapp)) links += '<a class="btn mini" href="' + esc(wa(it.whatsapp)) + '" target="_blank" rel="noopener">WhatsApp ↗</a>';
      if(ig(it.instagram)) links += '<a class="btn mini" href="' + esc(ig(it.instagram)) + '" target="_blank" rel="noopener">Instagram ↗</a>';
    } else {
      (it.links || []).forEach(function(x){ if(seguro(x.url)) links += '<a class="btn mini" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.rotulo) + ' ↗</a>'; });
    }

    var opt = function(v, t, atual){ return '<option value="' + esc(v) + '"' + (v === (atual || '') ? ' selected' : '') + '>' + esc(t) + '</option>'; };
    var props = '<div class="props">' +
      '<div class="campo"><label for="m-resp">Responsável</label><select id="m-resp" data-campo="resp">' + opt('', '— ninguém —', it.resp) + db.pessoas.map(function(x){ return opt(x.id, x.n, it.resp); }).join('') + '</select></div>' +
      '<div class="campo"><label for="m-prazo">' + (lead ? 'Próximo contato' : 'Prazo') + '</label><input id="m-prazo" type="date" data-campo="' + campoPrazo(it) + '" value="' + esc(prazoDe(it) || '') + '"></div>' +
      '<div class="campo"><label for="m-prio">Prioridade</label><select id="m-prio" data-campo="prioridade">' + opt('', 'Normal', it.prioridade) + Object.keys(PRIORIDADES).map(function(x){ return opt(x, PRIORIDADES[x], it.prioridade); }).join('') + '</select></div>' +
      '</div>';
    var etqs = '<div><span class="rotulo">Etiquetas</span><div class="etq-sel">' + db.etiquetas.map(function(e){
      var on = (it.etiquetas || []).indexOf(e.id) > -1;
      return '<button class="etq' + (on ? ' on' : '') + '" style="--c:' + esc(e.c) + '" data-etq="' + esc(e.id) + '" aria-pressed="' + on + '">' + (on ? '✓ ' : '') + esc(e.n) + '</button>';
    }).join('') + '</div></div>';

    var checklist = '<div class="secao"><div class="cab-s"><h4>Checklist</h4><div class="dir">' + (c.tot ? '<span class="prog' + (c.ok === c.tot ? ' ok' : '') + '" style="min-width:130px"><span class="tr"><span style="width:' + Math.round(c.ok/c.tot*100) + '%"></span></span>' + c.ok + '/' + c.tot + '</span>' : '') + '</div></div>' +
      '<ul class="chkl">' + (it.checklist || []).map(function(x){
        return '<li class="' + (x.ok ? 'ok' : '') + '"><input type="checkbox" data-chk="' + esc(x.id) + '"' + (x.ok ? ' checked' : '') + ' aria-label="' + esc(x.t) + '"><span>' + esc(x.t) + '</span><button class="x" data-chk-x="' + esc(x.id) + '" aria-label="Apagar item">×</button></li>';
      }).join('') + '</ul>' +
      '<form class="add-linha" id="m-chk-add"><input placeholder="Adicionar item…" aria-label="Novo item do checklist"><button class="btn mini">Adicionar</button></form></div>';

    var desc = lead ?
      '<div class="campo"><label for="m-notas">Notas</label><textarea id="m-notas" data-campo="notas">' + esc(it.notas || '') + '</textarea></div>' :
      '<div class="campo"><label for="m-desc">Descrição</label><textarea id="m-desc" data-campo="descricao" placeholder="O que é, o que precisa, links…">' + esc(it.descricao || '') + '</textarea></div>';

    var campos = '';
    if(lead){
      var seq = 0;
      campos = '<details class="secao"' + (ls('zf_ficha') === '1' ? ' open' : '') + ' id="m-ficha"><summary>Ficha do lead</summary><div class="campos">' + CAMPOS_LEAD.map(function(cp){
        var fid = 'mf' + (++seq), v = it[cp[0]];
        var ctrl = cp[2] === 'area' ? '<textarea id="' + fid + '" data-campo="' + cp[0] + '">' + esc(v || '') + '</textarea>'
          : '<input id="' + fid + '" data-campo="' + cp[0] + '" type="' + (cp[2] === 'num' ? 'number' : cp[2] === 'url' ? 'url' : 'text') + '"' + (cp[2] === 'num' ? ' step="0.01" min="0"' : '') + ' value="' + esc(v === null || v === undefined ? '' : v) + '">';
        return '<div class="campo' + (cp[3] ? ' largo' : '') + '"><label for="' + fid + '">' + esc(cp[1]) + '</label>' + ctrl + '</div>';
      }).join('') + '</div></details>';
    } else {
      var lk = (it.links || [])[0] || {};
      campos = '<div class="campos"><div class="campo"><label for="m-valor">Valor (R$)</label><input id="m-valor" type="number" step="0.01" min="0" data-campo="valor" value="' + esc(it.valor || '') + '"></div>' +
        '<div class="campo"><label for="m-link">Link principal</label><input id="m-link" type="url" placeholder="https://…" data-link value="' + esc(lk.url || '') + '"></div></div>';
    }

    var vinc = (it.vinculos || []).map(function(v){ return acha(v); }).filter(Boolean);
    var outras = db.pipes.filter(function(x){ return x.id !== p.id; });
    var vinculos = '<div class="secao"><div class="cab-s"><h4>Cards ligados</h4></div><div class="vinc">' +
      (vinc.length ? vinc.map(function(v){ return '<button class="v" data-abre="' + esc(v.id) + '">' + chipPipe(v) + esc(titulo(v)) + '<small>' + esc(faseObj(v).n) + '</small></button>'; }).join('') : '<span style="color:var(--dim);font-size:14px">Nenhum. Ex.: o lead que virou projeto na Entrega.</span>') +
      '</div>' + (outras.length ? '<div class="add-linha"><select id="m-vinc-pipe" aria-label="Pipe do novo card ligado" style="flex:1;background:var(--bg);border:1.5px solid var(--border);border-radius:var(--r-sm);color:var(--text);padding:7px 10px">' + outras.map(function(x){ return '<option value="' + esc(x.id) + '">' + esc(x.nome) + '</option>'; }).join('') + '</select><button class="btn mini" id="m-vinc-novo">+ Criar card ligado</button></div>' : '') + '</div>';

    var hist = db.timeline.filter(function(t){ return t.cliente_id === id; }).sort(function(a,b){ return (b.criado_em||b.data||'').localeCompare(a.criado_em||a.data||''); });
    var feed = '<ul class="feed">' + (hist.length ? hist.map(function(t){
      var pe = pessoa(t.autor), sis = t.tipo !== 'comentario' && t.tipo !== 'contato';
      var ic = { etapa:'⇄', criado:'＋', checklist:'✓' }[t.tipo] || '•';
      return '<li class="' + (sis ? 'sis' : 'coment') + '">' + (sis ? '<span class="ico">' + ic + '</span>' : avatar(t.autor)) +
        '<div><div class="meta">' + (pe ? '<b>' + esc(pe.n) + '</b> · ' : '') + esc(t.tipo === 'contato' ? 'contato' : t.tipo === 'comentario' ? 'comentou' : t.tipo) + ' · ' + dm(t.data) +
        (t.criado_em && t.criado_em.length > 12 ? ' ' + new Date(t.criado_em).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'}) : '') + '</div><div class="txt">' + esc(t.texto) + '</div></div></li>';
    }).join('') : '<li class="sis"><span class="ico">•</span><div class="txt">Sem atividade ainda.</div></li>') + '</ul>';

    var dz = dias(desde(it));
    $('#modal').className = 'modal';
    $('#modal').innerHTML =
      '<div class="m-cab"><div class="l1">' + chipPipe(it) + '<span>' + esc(f.n) + (dz !== null ? ' há ' + dz + (dz === 1 ? ' dia' : ' dias') : '') + '</span>' +
        (lead && it.ultimo_contato ? '<span>· último contato ' + dm(it.ultimo_contato) + '</span>' : '') +
        '<button class="fechar" id="m-fechar" aria-label="Fechar">×</button></div>' +
        '<input class="tit" id="m-titulo" data-campo="' + (lead ? 'empresa' : 'titulo') + '" value="' + esc(titulo(it)) + '" aria-label="Título">' +
        '<div class="fases" role="group" aria-label="Mover para a fase">' + visiveis.map(function(x){
          var n = p.fases.indexOf(x);
          return '<button data-mover="' + esc(x.k) + '" style="--c:' + esc(x.c) + '" class="' + (x.k === f.k ? 'on' : n < idxAtual && !f.arq ? 'passou' : '') + '"' + (x.k === f.k ? ' aria-current="step"' : '') + '>' + esc(x.n) + '</button>';
        }).join('') + (arquivadas.length ? '<select id="m-arq" aria-label="Arquivar em"><option value="">Arquivar como…</option>' + arquivadas.map(function(x){ return '<option value="' + esc(x.k) + '">' + esc(x.n) + '</option>'; }).join('') + '</select>' : '') + '</div></div>' +
      '<div class="m-corpo"><div class="m-esq">' +
        (links ? '<div class="links">' + links + '</div>' : '') + props + etqs + desc + checklist + campos + vinculos +
        '<div class="rodape-m">' + (!lead ? '<button class="btn mini" id="m-dup">Duplicar</button><button class="btn mini perigo" id="m-apaga">Excluir card</button>' : '') + '</div>' +
      '</div><div class="m-dir"><div class="coment"><span class="rotulo">Atividade</span><textarea id="m-coment" placeholder="' + (lead ? 'Escreva um comentário ou o que foi falado no contato…' : 'Escreva um comentário…') + '"></textarea>' +
        '<div class="linha"><button class="btn pri mini" id="m-comentar">Comentar</button>' + (lead ? '<button class="btn ok mini" id="m-contatei">✓ Contatei hoje</button>' : (aberto(it) ? '<button class="btn ok mini" data-concluir="' + esc(id) + '">✓ Concluir</button>' : '')) + '</div></div>' +
        feed + '</div></div>';
    $('#modal').hidden = false; $('#veu').hidden = false;
    document.body.style.overflow = 'hidden';
    if(rolagem){ $('#modal .m-esq').scrollTop = rolagem[0]; $('#modal .m-dir').scrollTop = rolagem[1]; }
    else $('#m-fechar').focus();
  }

  function abreSimples(html, largo){
    st.aberto = '__cfg';
    $('#modal').className = 'modal' + (largo ? '' : ' estreito');
    $('#modal').innerHTML = html;
    $('#modal').hidden = false; $('#veu').hidden = false; document.body.style.overflow = 'hidden';
    var f = $('#modal input, #modal select'); if(f) f.focus();
  }
  function fechaModal(){
    if(!st.aberto) return;
    var at = document.activeElement;
    if(at && at.dataset && at.dataset.campo) at.blur();
    st.aberto = null; $('#modal').hidden = true; $('#veu').hidden = true; $('#modal').innerHTML = ''; document.body.style.overflow = '';
  }

  /* campos do card: salva sozinho ao sair do campo */
  document.addEventListener('change', function(e){
    var el = e.target;
    if(st.aberto && st.aberto !== '__cfg' && el.closest('#modal')){
      var id = st.aberto, it = acha(id);
      if(el.dataset.campo){
        var v = String(el.value || '').trim(), dados = {};
        if(el.dataset.campo === 'empresa' || el.dataset.campo === 'titulo'){ if(!v){ el.value = titulo(it); return; } }
        dados[el.dataset.campo] = v === '' ? null : (el.type === 'number' ? Number(v) : v);
        altera(id, dados, 'Atualiza ' + titulo(it));
        marcaSync('salvando…');
        return;
      }
      if(el.hasAttribute('data-link')){
        var u = el.value.trim();
        altera(id, { links: u ? [{ rotulo: 'Link', url: u }] : [] }); abre(id); return;
      }
      if(el.dataset.chk){
        var ok = el.checked, cid = el.dataset.chk, item = (it.checklist || []).filter(function(c){ return c.id === cid; })[0];
        muda(function(d){ var x = acha(id, d); (x.checklist || []).forEach(function(c){ if(c.id === cid) c.ok = ok; }); }, 'Checklist: ' + titulo(it), true);
        if(ok && item) registra(id, 'checklist', item.t);
        var c = chk(acha(id));
        pinta(); abre(id);
        if(ok && c.tot && c.ok === c.tot) toast('Checklist completo. Arraste para a próxima fase quando quiser.');
        return;
      }
      if(el.id === 'm-arq' && el.value){ mover(id, el.value); abre(id); return; }
    }
    if(el.dataset.listaFase){ mover(el.dataset.listaFase, el.value); return; }
    if(el.id === 'f-resp'){ st.f.resp = el.value; pinta(); }
    if(el.id === 'f-etq'){ st.f.etq = el.value; pinta(); }
    if(el.id === 'f-prazo'){ st.f.prazo = el.value; pinta(); }
    if(el.id === 'f-arq'){ st.f.arq = el.checked; ls('zf_arq', el.checked ? '1' : null); pinta(); }
    if(el.id === 'f-meus'){ st.f.meus = el.checked; ls('zf_meus', el.checked ? '1' : null); pinta(); }
  });
  document.addEventListener('toggle', function(e){ if(e.target.id === 'm-ficha') ls('zf_ficha', e.target.open ? '1' : null); }, true);
  document.addEventListener('input', function(e){ if(e.target.id === 'busca'){ st.f.q = e.target.value; clearTimeout(pinta.t); pinta.t = setTimeout(pinta, 120); } });

  document.addEventListener('submit', function(e){
    var f = e.target;
    if(f.id === 'loginForm') return;
    e.preventDefault();
    if(f.dataset.qa){
      var inp = f.querySelector('input'), nome = inp.value.trim(); if(!nome) return;
      var pid = st.rota.slice(2);
      novoItem(pid, f.dataset.qa, nome);
      toast('Criado em ' + F(P(pid), f.dataset.qa).n + '. Clique no card para detalhar.');
      var de = $('form[data-qa="' + f.dataset.qa + '"] input'); if(de) de.focus();
      return;
    }
    if(f.id === 'm-chk-add'){
      var t = f.querySelector('input').value.trim(); if(!t) return;
      var id = st.aberto, novo = { id: uid('i'), t: t, ok: false };
      muda(function(d){ var x = acha(id, d); x.checklist = x.checklist || []; if(!x.checklist.some(function(c){ return c.id === novo.id; })) x.checklist.push(novo); }, 'Checklist: ' + titulo(acha(id)));
      abre(id); $('#m-chk-add input').focus();
      return;
    }
    if(f.id === 'f-pipe-nova'){ criaPipe(f); return; }
    if(f.id === 'f-pipe-cfg'){ salvaPipe(f); return; }
    if(f.id === 'f-ajustes'){ salvaAjustes(f); return; }
  });

  /* ================= cliques ================= */
  document.addEventListener('click', function(e){
    var t = e.target, a;
    if((a = t.closest('#m-fechar, [data-fechar]'))){ fechaModal(); return; }
    if((a = t.closest('.card'))){ abre(a.dataset.id); return; }
    if((a = t.closest('[data-abre]'))){ abre(a.dataset.abre); return; }
    if((a = t.closest('[data-ir]'))){ e.preventDefault(); ir(a.dataset.ir); return; }
    if((a = t.closest('[data-concluir]'))){ var cid = a.dataset.concluir; concluir(cid); if(st.aberto === cid) abre(cid); return; }
    if((a = t.closest('[data-modo]'))){ st.modo[st.rota.slice(2)] = a.dataset.modo; ls('zf_modo', JSON.stringify(st.modo)); pinta(); return; }
    if((a = t.closest('[data-ord]'))){ var pid = st.rota.slice(2), o = st.ord[pid] || { c:'fase', d:1 }; st.ord[pid] = { c: a.dataset.ord, d: o.c === a.dataset.ord ? -o.d : 1 }; pinta(); return; }
    if((a = t.closest('[data-pula]'))){ var col = $('.col[data-fase="' + a.dataset.pula + '"]'); if(col) col.scrollIntoView({ behavior:'smooth', inline:'start', block:'nearest' }); return; }
    if(t.closest('#f-limpa')){ st.f.q = ''; st.f.resp = ''; st.f.etq = ''; st.f.prazo = ''; pinta(); return; }
    if((a = t.closest('[data-novo]'))){ novoRapido(a.dataset.novo); return; }
    if(t.closest('[data-nova-pipe]')){ e.preventDefault(); telaNovaPipe(); return; }
    if((a = t.closest('[data-config-pipe]'))){ telaConfigPipe(a.dataset.configPipe); return; }
    if(t.closest('#ajustes')){ telaAjustes(); return; }

    if(st.aberto && st.aberto !== '__cfg' && t.closest('#modal')){
      var id = st.aberto, it = acha(id);
      if((a = t.closest('[data-mover]'))){ mover(id, a.dataset.mover); abre(id); return; }
      if((a = t.closest('[data-etq]'))){
        var eid = a.dataset.etq, tem = (it.etiquetas || []).indexOf(eid) > -1;
        muda(function(d){ var x = acha(id, d); x.etiquetas = (x.etiquetas || []).filter(function(z){ return z !== eid; }); if(!tem) x.etiquetas.push(eid); }, 'Etiquetas: ' + titulo(it));
        abre(id); return;
      }
      if((a = t.closest('[data-chk-x]'))){
        var xid = a.dataset.chkX;
        muda(function(d){ var x = acha(id, d); x.checklist = (x.checklist || []).filter(function(c){ return c.id !== xid; }); }, 'Checklist: ' + titulo(it));
        abre(id); return;
      }
      if(t.closest('#m-comentar')){
        var txt = $('#m-coment').value.trim(); if(!txt) return;
        registra(id, 'comentario', txt); pinta(); abre(id); return;
      }
      if(t.closest('#m-contatei')){
        var pauta = $('#m-coment').value.trim(), dados = { ultimo_contato: hoje() };
        if(!it.proximo_contato || it.proximo_contato <= hoje()) dados.proximo_contato = maisDias(3);
        altera(id, dados, 'Contato: ' + titulo(it), true);
        registra(id, 'contato', pauta || 'Contato feito.');
        if(it.etapa === 'site_pronto') mover(id, 'contatado');
        pinta(); abre(id);
        toast('Contato registrado. Próximo contato em ' + dm(acha(id).proximo_contato) + ', ajuste se quiser.');
        return;
      }
      if(t.closest('#m-vinc-novo')){
        var alvo = P($('#m-vinc-pipe').value);
        var novo = novoItem(alvo.id, alvo.fases[0].k, titulo(it), { vinculos: [id], resp: it.resp || st.eu });
        liga(id, novo.id); pinta(); abre(novo.id); toast('Card ligado criado em ' + alvo.nome + '.'); return;
      }
      if(t.closest('#m-dup')){
        var copia = JSON.parse(JSON.stringify(it)); delete copia.id;
        var n = novoItem(it.pipe, it.fase, it.titulo + ' (cópia)', { descricao: copia.descricao, etiquetas: copia.etiquetas, checklist: (copia.checklist || []).map(function(c){ return { id: uid('i'), t: c.t, ok: false }; }), prazo: copia.prazo, resp: copia.resp, prioridade: copia.prioridade });
        abre(n.id); toast('Card duplicado.'); return;
      }
      if(t.closest('#m-apaga')){
        if(!confirm('Excluir "' + titulo(it) + '"? O histórico dele some junto. (Fica no histórico de commits do GitHub.)')) return;
        muda(function(d){
          d.cards = d.cards.filter(function(c){ return c.id !== id; });
          d.timeline = d.timeline.filter(function(x){ return x.cliente_id !== id; });
          d.clientes.concat(d.cards).forEach(function(x){ if(x.vinculos) x.vinculos = x.vinculos.filter(function(v){ return v !== id; }); });
        }, 'Exclui card: ' + titulo(it));
        fechaModal(); toast('Card excluído.'); return;
      }
    }
    /* configuração */
    if(st.aberto === '__cfg' && t.closest('#modal')){
      if((a = t.closest('[data-fase-mv]'))){ moveFaseEd(a); return; }
      if((a = t.closest('[data-fase-rm]'))){ a.closest('.fase-ed').remove(); return; }
      if(t.closest('#cfg-add-fase')){ $('#cfg-fases').insertAdjacentHTML('beforeend', faseEdHtml({ k:'', n:'', d:'', c:'#9a9ab8' }, P($('#f-pipe-cfg').dataset.pipe), true)); $('#cfg-fases .fase-ed:last-child input').focus(); return; }
      if(t.closest('#cfg-apaga-pipe')){ apagaPipe($('#f-pipe-cfg').dataset.pipe); return; }
      if(t.closest('#aj-add-pessoa')){ $('#aj-pessoas').insertAdjacentHTML('beforeend', pessoaEdHtml({ id:'', n:'', c:'#c9a36a' }, 'p')); return; }
      if(t.closest('#aj-add-etq')){ $('#aj-etqs').insertAdjacentHTML('beforeend', pessoaEdHtml({ id:'', n:'', c:'#7dc4fc' }, 'e')); return; }
      if((a = t.closest('[data-linha-rm]'))){ a.closest('.pessoa-ed').remove(); return; }
    }
  });
  $('#veu').addEventListener('click', fechaModal);
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && st.aberto){ fechaModal(); return; }
    var digitando = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
    if(digitando || st.aberto || e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.key === '/' && $('#busca')){ e.preventDefault(); $('#busca').focus(); }
    if(e.key === 'n' || e.key === 'N'){ e.preventDefault(); novoRapido(st.rota.indexOf('p/') === 0 ? st.rota.slice(2) : ''); }
  });

  function novoRapido(pid){
    if(pid && P(pid)){
      if((st.modo[pid] || 'kanban') !== 'kanban'){ st.modo[pid] = 'kanban'; pinta(); }
      var f = $('form[data-qa] input'); if(f){ f.scrollIntoView({ block:'nearest', inline:'start' }); f.focus(); }
      return;
    }
    abreSimples('<div class="m-cab"><div class="l1"><b style="font-size:18px;color:var(--text)">Novo card</b><button class="fechar" data-fechar aria-label="Fechar">×</button></div></div>' +
      '<form class="m-simples" id="f-novo"><div class="campo"><label for="nv-nome">Título</label><input id="nv-nome" required></div>' +
      '<div class="campo"><label for="nv-pipe">Pipe</label><select id="nv-pipe">' + db.pipes.map(function(p){ return '<option value="' + esc(p.id) + '">' + esc(p.nome) + ' → ' + esc(p.fases[0].n) + '</option>'; }).join('') + '</select></div>' +
      '<div><button class="btn pri">Criar e abrir</button></div></form>');
    $('#f-novo').onsubmit = function(e){
      e.preventDefault(); e.stopPropagation();
      var nome = $('#nv-nome').value.trim(), p = P($('#nv-pipe').value); if(!nome) return;
      st.aberto = null;
      var row = novoItem(p.id, p.fases[0].k, nome);
      abre(row.id);
    };
  }

  /* ================= pipes: criar e configurar ================= */
  function telaNovaPipe(){
    var m = modelos();
    abreSimples('<div class="m-cab"><div class="l1"><b style="font-size:18px;color:var(--text)">Nova pipe</b><button class="fechar" data-fechar aria-label="Fechar">×</button></div></div>' +
      '<form class="m-simples" id="f-pipe-nova"><div class="campos"><div class="campo"><label for="np-nome">Nome</label><input id="np-nome" required placeholder="Ex.: Financeiro, Conteúdo, Contratação"></div>' +
      '<div class="campo"><label for="np-cor">Cor</label><select id="np-cor">' + CORES.map(function(c, n){ return '<option value="' + c[0] + '"' + (n === 4 ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo largo"><label for="np-desc">Para que serve</label><input id="np-desc"></div></div>' +
      '<div><span class="rotulo">Começar de um modelo</span><div class="modelos">' + Object.keys(m).map(function(kk, n){
        return '<label><input type="radio" name="modelo" value="' + kk + '"' + (n === 0 ? ' checked' : '') + '><span><b>' + esc(m[kk].n) + '</b><small>' + esc(m[kk].d) + '</small></span></label>';
      }).join('') + '</div></div><div><button class="btn pri">Criar pipe</button> <span style="color:var(--muted);font-size:14px">Dá para mudar as fases depois em ⚙ Configurar pipe.</span></div></form>', true);
  }
  function criaPipe(f){
    var nome = $('#np-nome').value.trim(); if(!nome) return;
    var mod = modelos()[(f.querySelector('input[name=modelo]:checked') || {}).value || 'branco'];
    var id = slug(nome).replace(/_/g,'-'); while(P(id)) id += '-2';
    var pipe = { id: id, nome: nome, tipo:'cards', cor: $('#np-cor').value, desc: $('#np-desc').value.trim(), fases: JSON.parse(JSON.stringify(mod.fases)) };
    muda(function(d){ if(!d.pipes.some(function(x){ return x.id === id; })) d.pipes.push(JSON.parse(JSON.stringify(pipe))); }, 'Nova pipe: ' + nome, true);
    fechaModal(); ir('p/' + id); toast('Pipe ' + nome + ' criada.');
  }

  function faseEdHtml(f, p, nova){
    var usados = f.k ? itens(p.id).filter(function(i){ return faseDe(i) === f.k; }).length : 0;
    var autoOpts = '<option value="">— nada —</option>' + db.pipes.filter(function(x){ return x.id !== p.id; }).map(function(x){
      return x.fases.map(function(y){ var v = x.id + ':' + y.k; return '<option value="' + esc(v) + '"' + (f.auto === v ? ' selected' : '') + '>' + esc(x.nome + ' → ' + y.n) + '</option>'; }).join('');
    }).join('');
    return '<div class="fase-ed" style="--c:' + esc(f.c) + '" data-k="' + esc(f.k) + '">' +
      '<div class="l1"><div class="campo"><label>Nome da fase</label><input name="n" value="' + esc(f.n) + '" required></div>' +
      '<div class="campo"><label>Descrição curta</label><input name="d" value="' + esc(f.d || '') + '"></div>' +
      '<div class="campo"><label>Cor</label><select name="c">' + CORES.map(function(c){ return '<option value="' + c[0] + '"' + (c[0] === f.c ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + (CORES.some(function(c){ return c[0] === f.c; }) ? '' : '<option value="' + esc(f.c) + '" selected>Atual</option>') + '</select></div>' +
      '<div class="mv"><button type="button" data-fase-mv="-1" aria-label="Subir">↑</button><button type="button" data-fase-mv="1" aria-label="Descer">↓</button><button type="button" data-fase-rm' + (usados ? ' disabled title="Tem ' + usados + ' cards nesta fase"' : '') + ' aria-label="Remover fase">✕</button></div></div>' +
      '<div class="l2"><label class="chk"><input type="checkbox" name="final"' + (f.final ? ' checked' : '') + '> Fase de conclusão (conta como feito)</label>' +
      '<label class="chk"><input type="checkbox" name="arq"' + (f.arq ? ' checked' : '') + '> Arquivada (escondida do kanban)</label>' +
      (usados ? '<span style="font-size:13px;color:var(--dim)">' + usados + ' cards aqui</span>' : '') + '</div>' +
      '<div class="l3"><div class="campo"><label>Checklist ao entrar nesta fase (um item por linha)</label><textarea name="tarefas" rows="3">' + esc((f.tarefas || []).join('\n')) + '</textarea></div>' +
      '<div class="campo"><label>Ao entrar, criar card ligado em</label><select name="auto">' + autoOpts + '</select></div></div></div>';
  }
  function telaConfigPipe(pid){
    var p = P(pid); if(!p) return;
    var vazia = !itens(pid).length && p.tipo !== 'leads';
    abreSimples('<div class="m-cab"><div class="l1"><b style="font-size:18px;color:var(--text)">Configurar pipe</b><button class="fechar" data-fechar aria-label="Fechar">×</button></div></div>' +
      '<form class="m-simples" id="f-pipe-cfg" data-pipe="' + esc(pid) + '"><div class="campos"><div class="campo"><label for="cp-nome">Nome</label><input id="cp-nome" value="' + esc(p.nome) + '" required></div>' +
      '<div class="campo"><label for="cp-cor">Cor</label><select id="cp-cor">' + CORES.map(function(c){ return '<option value="' + c[0] + '"' + (c[0] === p.cor ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo largo"><label for="cp-desc">Para que serve</label><input id="cp-desc" value="' + esc(p.desc || '') + '"></div></div>' +
      '<div><span class="rotulo">Fases, na ordem do kanban</span><div id="cfg-fases" style="display:flex;flex-direction:column;gap:8px">' + p.fases.map(function(f){ return faseEdHtml(f, p); }).join('') + '</div>' +
      '<button type="button" class="btn mini" id="cfg-add-fase" style="margin-top:8px">+ Fase</button></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn pri">Salvar pipe</button>' +
      (p.tipo !== 'leads' ? '<button type="button" class="btn perigo" id="cfg-apaga-pipe"' + (vazia ? '' : ' disabled title="Só dá para excluir pipe vazia"') + '>Excluir pipe</button>' : '') + '</div></form>', true);
  }
  function moveFaseEd(btn){
    var el = btn.closest('.fase-ed'), d = Number(btn.dataset.faseMv);
    if(d < 0 && el.previousElementSibling) el.parentNode.insertBefore(el, el.previousElementSibling);
    if(d > 0 && el.nextElementSibling) el.parentNode.insertBefore(el.nextElementSibling, el);
  }
  function salvaPipe(f){
    var pid = f.dataset.pipe, p = P(pid), usadas = {};
    var fases = $$('.fase-ed', f).map(function(el){
      var g = function(n){ return el.querySelector('[name=' + n + ']'); };
      var nome = g('n').value.trim() || 'Fase', k = el.dataset.k;
      if(!k){ k = slug(nome); while(usadas[k] || p.fases.some(function(x){ return x.k === k; })) k += '_2'; }
      usadas[k] = 1;
      var o = { k:k, n:nome, d:g('d').value.trim(), c:g('c').value };
      if(g('final').checked) o.final = true;
      if(g('arq').checked) o.arq = true;
      var ts = g('tarefas').value.split('\n').map(function(x){ return x.trim(); }).filter(Boolean); if(ts.length) o.tarefas = ts;
      if(g('auto').value) o.auto = g('auto').value;
      return o;
    });
    if(!fases.length){ toast('A pipe precisa de pelo menos uma fase.', true); return; }
    var faltando = p.fases.filter(function(x){ return !usadas[x.k] && itens(pid).some(function(i){ return faseDe(i) === x.k; }); });
    if(faltando.length){ toast('A fase ' + faltando[0].n + ' tem cards. Mova-os antes de remover.', true); return; }
    var dados = { nome: $('#cp-nome').value.trim() || p.nome, cor: $('#cp-cor').value, desc: $('#cp-desc').value.trim(), fases: fases };
    muda(function(d){ d.pipes.forEach(function(x){ if(x.id === pid) Object.assign(x, JSON.parse(JSON.stringify(dados))); }); }, 'Configura pipe ' + dados.nome);
    fechaModal(); toast('Pipe salva.');
  }
  function apagaPipe(pid){
    var p = P(pid);
    if(!confirm('Excluir a pipe ' + p.nome + '?')) return;
    muda(function(d){ d.pipes = d.pipes.filter(function(x){ return x.id !== pid; }); }, 'Exclui pipe ' + p.nome, true);
    fechaModal(); ir('inicio');
  }

  /* ================= ajustes ================= */
  function pessoaEdHtml(x, tipo){
    return '<div class="pessoa-ed" data-tipo="' + tipo + '" data-id="' + esc(x.id) + '">' + (tipo === 'p' ? '<span class="av" style="--c:' + esc(x.c) + '">' + esc(iniciais(x.n || '?')) + '</span>' : '<span class="etq" style="--c:' + esc(x.c) + '">' + esc(x.n || 'nova') + '</span>') +
      '<input name="n" value="' + esc(x.n) + '" aria-label="Nome" style="background:var(--bg);border:1.5px solid var(--border);border-radius:var(--r-sm);padding:7px 10px;color:var(--text)">' +
      '<select name="c" aria-label="Cor" style="background:var(--bg);border:1.5px solid var(--border);border-radius:var(--r-sm);padding:7px;color:var(--text)">' + CORES.map(function(c){ return '<option value="' + c[0] + '"' + (c[0] === x.c ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn mini" data-linha-rm aria-label="Remover">✕</button></div>';
  }
  function telaAjustes(){
    if(!db) return;
    var tema = document.documentElement.dataset.tema === 'claro' ? 'claro' : 'escuro';
    abreSimples('<div class="m-cab"><div class="l1"><b style="font-size:18px;color:var(--text)">Ajustes</b><button class="fechar" data-fechar aria-label="Fechar">×</button></div></div>' +
      '<form class="m-simples" id="f-ajustes"><div class="campos"><div class="campo"><label for="aj-eu">Quem está usando este aparelho</label><select id="aj-eu">' + db.pessoas.map(function(x){ return '<option value="' + esc(x.id) + '"' + (x.id === st.eu ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo"><label for="aj-tema">Tema</label><select id="aj-tema"><option value="escuro"' + (tema === 'escuro' ? ' selected' : '') + '>Escuro (marca Zync)</option><option value="claro"' + (tema === 'claro' ? ' selected' : '') + '>Claro (leitura longa)</option></select></div></div>' +
      '<div class="secao"><div class="cab-s"><h4>Pessoas</h4><div class="dir"><button type="button" class="btn mini" id="aj-add-pessoa">+ Pessoa</button></div></div><div id="aj-pessoas" style="display:flex;flex-direction:column;gap:6px">' + db.pessoas.map(function(x){ return pessoaEdHtml(x, 'p'); }).join('') + '</div></div>' +
      '<div class="secao"><div class="cab-s"><h4>Etiquetas</h4><div class="dir"><button type="button" class="btn mini" id="aj-add-etq">+ Etiqueta</button></div></div><div id="aj-etqs" style="display:flex;flex-direction:column;gap:6px">' + db.etiquetas.map(function(x){ return pessoaEdHtml(x, 'e'); }).join('') + '</div></div>' +
      '<div><button class="btn pri">Salvar ajustes</button></div></form>');
  }
  function salvaAjustes(f){
    var tema = $('#aj-tema').value;
    if(tema === 'claro') document.documentElement.dataset.tema = 'claro'; else delete document.documentElement.dataset.tema;
    ls('zf_tema', tema === 'claro' ? 'claro' : null);
    var lista = function(tipo, pref){
      return $$('.pessoa-ed[data-tipo="' + tipo + '"]', f).map(function(el){
        var n = el.querySelector('[name=n]').value.trim(); if(!n) return null;
        return { id: el.dataset.id || slug(n).replace(/_/g,'-') || uid(pref), n: n, c: el.querySelector('[name=c]').value };
      }).filter(Boolean);
    };
    var pessoas = lista('p', 'p'), etqs = lista('e', 'e');
    if(!pessoas.length){ toast('Precisa de pelo menos uma pessoa.', true); return; }
    st.eu = $('#aj-eu').value; ls('zf_eu', st.eu);
    var mudou = JSON.stringify(pessoas) !== JSON.stringify(db.pessoas) || JSON.stringify(etqs) !== JSON.stringify(db.etiquetas);
    if(mudou) muda(function(d){ d.pessoas = JSON.parse(JSON.stringify(pessoas)); d.etiquetas = JSON.parse(JSON.stringify(etqs)); }, 'Ajusta pessoas e etiquetas', true);
    fechaModal(); pinta(); toast('Ajustes salvos.');
  }

  /* ================= arrastar ================= */
  var arrastado = null;
  document.addEventListener('dragstart', function(e){
    var c = e.target.closest && e.target.closest('.card'); if(!c) return;
    arrastado = c.dataset.id; c.classList.add('arrastando');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', arrastado);
  });
  document.addEventListener('dragend', function(e){
    var c = e.target.closest && e.target.closest('.card'); if(c) c.classList.remove('arrastando');
    $$('.col.alvo').forEach(function(x){ x.classList.remove('alvo'); });
  });
  document.addEventListener('dragover', function(e){
    var col = e.target.closest && e.target.closest('.col'); if(!col || !arrastado) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    $$('.col.alvo').forEach(function(x){ if(x !== col) x.classList.remove('alvo'); });
    col.classList.add('alvo');
  });
  document.addEventListener('drop', function(e){
    var col = e.target.closest && e.target.closest('.col'); if(!col || !arrastado) return;
    e.preventDefault(); col.classList.remove('alvo');
    var id = arrastado; arrastado = null;
    var irmaos = itens(col.dataset.pipe).filter(function(i){ return faseDe(i) === col.dataset.fase && i.id !== id; }).sort(ordenaCol);
    var ordem = irmaos.length ? (irmaos[irmaos.length-1].ordem||0) + 1 : 0;
    var alvoCard = e.target.closest('.card');
    if(alvoCard && alvoCard.dataset.id !== id){ var alvo = acha(alvoCard.dataset.id); if(alvo) ordem = (alvo.ordem||0) - 0.5; }
    mover(id, col.dataset.fase, ordem);
  });

  /* ================= login ================= */
  function mostraLogin(msg){
    $('#login').hidden = false; $('#sair').hidden = true;
    var erro = $('#li-erro'); erro.hidden = !msg; if(msg) erro.textContent = msg;
    $('#li-token').focus();
  }
  function escondeLogin(){ $('#login').hidden = true; $('#sair').hidden = false; }
  $('#loginForm').addEventListener('submit', function(e){
    e.preventDefault();
    var btn = $('#li-btn'), t = $('#li-token').value.trim();
    if(!t) return;
    $('#li-erro').hidden = true; btn.disabled = true; btn.textContent = 'Entrando…';
    guardaToken(t, $('#li-lembrar').checked);
    $('#li-token').value = '';
    carregar().then(function(){ btn.disabled = false; btn.textContent = 'Entrar'; });
  });
  $('#sair').addEventListener('click', function(){
    if(pendentes.length && !confirm('Ainda há mudanças salvando. Sair mesmo assim?')) return;
    apagaToken(); location.reload();
  });
  /* voltar para a aba: relê, para ver o que outra pessoa mudou */
  document.addEventListener('visibilitychange', function(){
    if(document.visibilityState === 'visible' && token && !pendentes.length && !enviando && !st.aberto) carregar();
  });

  st.rota = rotaAtual();
  carregar();
})();
