(function (global) {
  "use strict";

  // O jogo do lado do aluno: em qual partida e em qual grupo ele está, a cópia
  // que ele tem da carteira do grupo e o que ele pode fazer (escolher um
  // ativo, mudar um percentual, enviar…). Quem desenha são as telas; aqui só
  // fica o que está acontecendo. As regras de juntar as mudanças do grupo
  // estão no backend/js/partida.js, e a conversa com os outros aparelhos, no
  // rede.js.

  var C = global.Carteira;
  var P = global.Partida;
  var R = global.Rede;

  var user = null;
  var eu = null;             // { p, g, t, nome, c: { c1, c2 }, e, r } ou null (fora do jogo)
  var nome = "";             // o último nome usado (volta escrito na entrada)
  var grupoAnterior = 0;     // o último grupo (volta marcado na partida nova)
  var assistindo = "";       // a partida que a pessoa só está vendo, sem jogar
  var ouvintes = [];
  var avisos = [];           // quem quer saber do que os colegas mudaram

  function vazias() {
    var out = {};
    C.CARTEIRAS.forEach(function (c) { out[c.id] = {}; });
    return out;
  }

  /* ============ ler ============ */
  var lido = null, lidoEm = -1;
  function dados() {
    if (lidoEm !== R.versao()) {
      lido = P.ler(R.linhas(R.ALUNO), R.linhas(R.PROF));
      lidoEm = R.versao();
    }
    return lido;
  }

  // a partida em que o aluno está (ou a que ele está assistindo)
  function partida() {
    var p = eu ? eu.p : assistindo;
    return p ? P.estado(p, dados(), R.agora()) : null;
  }

  function meuGrupo(estado) {
    if (!eu) return null;
    var e = estado || partida();
    return e.grupos.filter(function (x) { return x.g === eu.g; })[0] || null;
  }

  /* ============ guardar ============ */
  // neste aparelho (pra voltar pro mesmo lugar ao recarregar a página) e no
  // banco (pros colegas de grupo e pro professor)
  function chave() { return "montagem:" + user.id; }

  function guardarAqui() {
    try { localStorage.setItem(chave(), JSON.stringify({ nome: nome, grupo: grupoAnterior, eu: eu })); } catch (err) {}
  }

  function lerDaqui() {
    try { return JSON.parse(localStorage.getItem(chave())) || {}; } catch (err) { return {}; }
  }

  function envioParaGuardar(e) {
    if (!e) return null;
    var out = { t: e.t, ok: e.ok ? 1 : 0, por: e.por };
    if (e.ok) {
      C.CARTEIRAS.forEach(function (c) {
        out[c.id] = {};
        e[c.id].forEach(function (it) { out[c.id][it.id] = it.pct; });
      });
    }
    return out;
  }

  function picks() {
    var out = { v: 1, p: eu.p, g: eu.g, t: eu.t, e: envioParaGuardar(eu.e), r: eu.r };
    C.CARTEIRAS.forEach(function (c) { out[c.id] = eu.c[c.id]; });
    return out;
  }

  // scores: o resultado do grupo, depois da revelação (é o que o professor
  // consulta no painel do Supabase; o jogo não usa)
  var placar = null;
  var gravado = "";
  function gravar() {
    var k = picks();
    gravado = JSON.stringify(k);
    guardarAqui();
    R.gravar(R.ALUNO, { nome: eu.nome, picks: k, scores: placar || {} });
  }

  /* ============ juntar o que os colegas mudaram ============ */
  var repasse = null;

  function sincronizar() {
    var d = dados();
    if (eu) {
      // a mesma conta entrou depois em outro aparelho (ou em outro grupo): este
      // aqui vai atrás
      var minha = d.alunos.filter(function (a) { return a.user === user.id; })[0];
      if (minha && minha.t > eu.t) {
        eu = { p: minha.p, g: minha.g, t: minha.t, nome: minha.nome, c: minha.c, e: minha.e, r: minha.r };
        guardarAqui();
      }
      // o professor abriu outra partida no lugar desta: volta para a entrada
      var nova = P.trocada(eu.p, d);
      if (nova && !nova.x) {
        largar();
        avisos.forEach(function (fn) { fn({ tipo: "nova" }); });
      } else {
        juntarColegas(d);
      }
    }
    ouvintes.forEach(function (fn) { fn(); });
  }

  function juntarColegas(d) {
    var g = meuGrupo();
    if (!g) return;
    var mudancas = [];
    C.CARTEIRAS.forEach(function (c) {
      var antes = eu.c[c.id];
      var depois = P.juntarMapas(antes, g.mapas[c.id]);
      C.ATIVOS.forEach(function (a) {
        var x = depois[a.id];
        if (!x || (antes[a.id] && antes[a.id][1] === x[1])) return;
        // de quem é a mudança (pra piscar o nome da pessoa no ativo)
        var autor = g.membros.filter(function (m) {
          var y = m.c[c.id][a.id];
          return m.user !== user.id && y && y[1] === x[1];
        })[0];
        if (autor) mudancas.push({ c: c.id, id: a.id, nome: autor.nome });
      });
      eu.c[c.id] = depois;
    });
    eu.e = P.envioMaisNovo(eu.e, g.envio);
    if (mudancas.length) avisos.forEach(function (fn) { fn({ tipo: "colega", mudancas: mudancas }); });

    // A minha linha também guarda a carteira inteira do grupo, com calma e só
    // depois que os colegas param de mexer: se quem montou sair do grupo, o
    // trabalho dele continua aqui.
    clearTimeout(repasse);
    if (JSON.stringify(picks()) !== gravado) {
      repasse = setTimeout(function () {
        if (eu && JSON.stringify(picks()) !== gravado) gravar();
      }, 5000 + Math.random() * 4000);
    }
  }

  /* ============ entrar e sair ============ */
  function entrar(dadosEntrada) {
    // no mesmo grupo (ou só mudando de partida com ele), a carteira continua;
    // em outro grupo, começa com a de lá
    var mesma = eu && eu.g === dadosEntrada.g && (eu.p === dadosEntrada.p || dadosEntrada.levar);
    nome = dadosEntrada.nome;
    grupoAnterior = dadosEntrada.g;
    placar = null;
    assistindo = "";
    eu = {
      p: dadosEntrada.p,
      g: dadosEntrada.g,
      t: Math.max(R.agora(), eu ? eu.t + 1 : 0),
      nome: nome,
      c: mesma ? eu.c : vazias(),
      e: mesma ? eu.e : null,
      r: 0
    };
    gravar();
  }

  // esquece a partida neste aparelho, sem mexer no banco (ela já acabou)
  function largar() {
    clearTimeout(repasse);
    eu = null;
    placar = null;
    guardarAqui();
  }

  // sai do grupo de verdade: o nome some da lista dos outros
  function sair() {
    if (!eu) return;
    var n = eu.nome;
    largar();
    R.gravar(R.ALUNO, { nome: n, picks: { v: 1, p: "", t: R.agora() }, scores: {} });
  }

  function assistir(p) { largar(); assistindo = p || ""; }

  /* ============ montar a carteira ============ */
  // Só enquanto o grupo não enviou e o resultado não saiu.
  function podeMexer() {
    if (!eu) return false;
    var e = partida();
    var g = meuGrupo(e);
    return !e.revelada && !(g && g.enviou);
  }

  // a hora da mudança: sempre depois da que estava lá
  function carimbo(c, id) {
    var x = eu.c[c][id];
    return Math.max(Math.round(R.agora()), x ? x[1] + 1 : 0);
  }

  function itens(c) { return P.itensDe(eu.c[c]); }

  function temNa(c, id) { return itens(c).some(function (it) { return it.id === id; }); }

  function anotar(c, id, valor) { eu.c[c][id] = [valor, carimbo(c, id)]; }

  // Põe ou tira o ativo. Devolve "entrou", "saiu", "cheia" (já tem todos os
  // ativos que cabem) ou "" (agora não pode).
  function escolher(c, id) {
    if (!podeMexer()) return "";
    var tirar = temNa(c, id);
    if (!tirar && itens(c).length >= C.carteira(c).ativos) return "cheia";
    anotar(c, id, tirar ? P.TIRADO : C.REGRAS.minimo);
    gravar();
    return tirar ? "saiu" : "entrou";
  }

  // Muda o percentual de um ativo que já está na carteira (arredonda para o
  // passo de 5 e respeita o mínimo). Devolve o valor que ficou.
  function mudar(c, id, pct) {
    if (!podeMexer() || !temNa(c, id)) return null;
    var passo = C.REGRAS.passo;
    var v = Math.max(C.REGRAS.minimo, Math.min(100, Math.round(pct / passo) * passo));
    if (eu.c[c][id][0] !== v) {
      anotar(c, id, v);
      gravar();
    }
    return v;
  }

  // divide os 100% igualmente entre os ativos que já estão na carteira
  function dividir(c) {
    var lista = itens(c);
    if (!podeMexer() || !lista.length) return;
    var partes = C.partesIguais(lista.length);
    lista.forEach(function (it, i) { if (it.pct !== partes[i]) anotar(c, it.id, partes[i]); });
    gravar();
  }

  /* ============ enviar, reabrir e revelar ============ */
  function mudarEnvio(ok) {
    var e = { t: Math.max(Math.round(R.agora()), eu.e ? eu.e.t + 1 : 0), ok: ok, por: eu.nome };
    C.CARTEIRAS.forEach(function (c) { e[c.id] = ok ? itens(c.id) : null; });
    eu.e = e;
    gravar();
  }

  function enviar() {
    var g = meuGrupo();
    if (!podeMexer() || !g || !g.completo) return false;
    mudarEnvio(true);
    return true;
  }

  function reabrir() {
    var e = partida();
    if (!eu || e.revelada) return false;
    // o que foi enviado volta para a mesa como estava
    var g = meuGrupo(e);
    if (!g || !g.enviou) return false;
    mudarEnvio(false);
    return true;
  }

  // sem professor na partida, quem revela é um grupo que já enviou
  function podeRevelar(estado) {
    var e = estado || partida();
    var g = eu && meuGrupo(e);
    return !!(g && g.enviou && !e.revelada && !e.comProfessor);
  }
  function revelar() {
    if (!podeRevelar()) return false;
    eu.r = Math.round(R.agora());
    gravar();
    return true;
  }

  // guarda no banco o resultado do grupo (uma vez, depois da revelação)
  function anotarPlacar(p) {
    if (!eu || placar) return;
    placar = p;
    gravar();
  }

  /* ============ começar ============ */
  // Volta para a partida em que o aluno estava, se ela ainda vale: a deste
  // aparelho ou a do banco (entrou em outro), a que for mais nova.
  function abrir(u) {
    user = u;
    var aqui = lerDaqui();
    nome = aqui.nome || "";
    grupoAnterior = aqui.grupo || 0;
    if (aqui.eu) {
      var a = P.ler([{ user_id: user.id, player_name: aqui.eu.nome, updated_at: 0, picks: {
        p: aqui.eu.p, g: aqui.eu.g, t: aqui.eu.t, c1: (aqui.eu.c || {}).c1, c2: (aqui.eu.c || {}).c2,
        e: aqui.eu.e && envioGuardado(aqui.eu.e), r: aqui.eu.r } }], []).alunos[0];
      if (a) eu = { p: a.p, g: a.g, t: a.t, nome: a.nome, c: a.c, e: a.e, r: a.r };
    }
    var minha = dados().alunos.filter(function (x) { return x.user === user.id; })[0];
    if (minha) {
      if (!nome) nome = minha.nome;
      if (!grupoAnterior) grupoAnterior = minha.g;
      if (!eu || minha.t > eu.t) eu = { p: minha.p, g: minha.g, t: minha.t, nome: minha.nome, c: minha.c, e: minha.e, r: minha.r };
      else gravado = "";
    }
    if (eu && !P.aindaVale(eu.p, dados(), R.agora())) largar();
    R.ouvir(sincronizar);
    sincronizar();
    // o que ficou só neste aparelho (sem conexão, na outra vez) vai pro banco
    if (eu && JSON.stringify(picks()) !== gravado && !minha) gravar();
  }

  // o envio guardado neste aparelho já está no formato da tela (listas); aqui
  // volta para o formato do banco, pra passar pela mesma conferência
  function envioGuardado(e) {
    var out = { t: e.t, ok: e.ok, por: e.por };
    C.CARTEIRAS.forEach(function (c) {
      out[c.id] = {};
      (Array.isArray(e[c.id]) ? e[c.id] : []).forEach(function (it) { if (it) out[c.id][it.id] = it.pct; });
    });
    return out;
  }

  global.Jogo = {
    abrir: abrir,
    ouvir: function (fn) { ouvintes.push(fn); },
    avisar: function (fn) { avisos.push(fn); },
    dados: dados,
    eu: function () { return eu; },
    userId: function () { return user && user.id; },
    nome: function () { return nome; },
    grupoAnterior: function () { return grupoAnterior; },
    assistindo: function () { return assistindo; },
    partida: partida,
    meuGrupo: meuGrupo,
    entrar: entrar,
    sair: sair,
    largar: largar,
    assistir: assistir,
    podeMexer: podeMexer,
    escolher: escolher,
    mudar: mudar,
    dividir: dividir,
    enviar: enviar,
    reabrir: reabrir,
    podeRevelar: podeRevelar,
    revelar: revelar,
    anotarPlacar: anotarPlacar
  };
})(window);
