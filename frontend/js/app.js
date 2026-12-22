(function (global) {
  "use strict";

  // Junta tudo: a cada novidade, olha como está a partida (jogo.js, ou
  // professor.js no aparelho do professor) e mostra a tela certa. Vem por
  // último, e só começa quando alguém entra (session.js).

  var P = global.Partida;
  var R = global.Rede;
  var J = global.Jogo;
  var Prof = global.Professor;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Pecas = global.Pecas;
  var Dialog = global.Dialog;
  var Toast = global.Toast;
  var Entrada = global.Entrada;
  var Montagem = global.Montagem;
  var Espera = global.Espera;
  var Palco = global.Palco;
  var Resultado = global.Resultado;
  var Telao = global.Telao;

  var TELAS = ["procurando", "entrada", "jogo", "espera", "palco", "resultado", "telao"];

  function el(id) { return document.getElementById(id); }

  var pronto = false;        // já leu o banco pela primeira vez
  var atual = "";            // a tela que está aparecendo
  var trocando = false;      // o aluno abriu a entrada para trocar de grupo
  var vistas = {};           // as revelações que já terminaram (ou foram puladas) aqui
  var revendo = 0;           // a hora em que a pessoa pediu para rever a revelação
  var festejar = false;      // o resultado vem logo depois da revelação

  /* ============ qual tela ============ */
  function partida() { return Prof.ativo() ? Prof.partida() : J.partida(); }
  function chaveDe(e) { return e.p + "|" + e.revelada; }

  // Os grupos que entram na revelação, com as carteiras que valem. Um grupo
  // sozinho corre contra o Tesouro Selic, com o dinheiro todo nele (como no
  // resultado): assim também tem disputa.
  function disputa(e) {
    var lista = e.grupos.filter(function (g) { return g.compete; })
      .map(function (g) { return { g: g.g, c1: g.vale.c1, c2: g.vale.c2 }; });
    if (lista.length === 1) lista.push({ g: 0, c1: [{ id: global.Carteira.REFERENCIA, pct: 100 }], c2: null });
    return lista;
  }

  function qualTela(e) {
    if (!e) return "entrada";
    if (e.revelada) {
      trocando = false;
      var d = disputa(e);
      if (!d.length) return "resultado";
      if (revendo) return "palco";
      return !vistas[chaveDe(e)] && !e.pulada && R.agora() - e.revelada < Palco.dura(d) ? "palco" : "resultado";
    }
    if (Prof.ativo()) return "telao";
    if (trocando || !J.eu()) return "entrada";
    var g = J.meuGrupo(e);
    return g && g.enviou ? "espera" : "jogo";
  }

  function trocarDeTela(tela) {
    if (atual === "palco" && tela === "resultado") festejar = true;
    atual = tela;
    TELAS.forEach(function (t) { el("tela-" + t).hidden = t !== tela; });
    // o css usa isto (a barra do topo, o rodapé e a largura mudam no jogo)
    document.body.setAttribute("data-tela", tela);
    Dialog.fechar();
    if (tela !== "palco") Palco.parar();
    if (tela === "palco" || tela === "resultado") Toast.hide();
    if (tela === "entrada") Entrada.abrir();
    if (tela === "jogo") Montagem.abrir();
    if (tela === "palco") return;
    global.scrollTo(0, 0);
    var h = el("tela-" + tela).querySelector("h1");
    if (h && h.hasAttribute("tabindex")) h.focus({ preventScroll: true });
  }

  function atualizar() {
    if (!pronto) return;
    var e = partida();
    var tela = qualTela(e);
    if (tela !== atual) trocarDeTela(tela);
    // o J.sair() e o J.largar() mudam a partida: vale a de agora
    e = partida();

    if (tela === "entrada") Entrada.atualizar();
    if (tela === "jogo" || tela === "espera") Pecas.faixa(el("tela-" + tela).querySelector("[data-faixa]"), e, J.meuGrupo(e));
    if (tela === "jogo") Montagem.atualizar();
    if (tela === "espera") Espera.atualizar();
    if (tela === "telao") Telao.atualizar(e);
    if (tela === "palco") {
      Palco.mostrar({
        disputa: disputa(e),
        inicio: revendo || e.revelada,
        comSom: comSom(e),
        pular: podePular(e),
        aoPular: function () { if (Prof.ativo() && !revendo) Prof.pular(); },
        aoFim: function () {
          vistas[chaveDe(e)] = true;
          revendo = 0;
          atualizar();
        }
      });
    }
    if (tela === "resultado") {
      Resultado.mostrar({ e: e, meu: J.eu() && !Prof.ativo() ? J.eu().g : 0, telao: Prof.ativo(), comSom: comSom(e) }, festejar);
      festejar = false;
      guardarPlacar(e);
    }

    novidades(e);
    manterAcordado(tela !== "entrada" && tela !== "resultado");
    andar();
  }

  // Na revelação, com um professor na sala, o som sai só do projetor: 30
  // celulares tocando juntos viram barulho (eles vibram). Sem professor, ou
  // revendo depois, cada aparelho toca o seu.
  function comSom(e) { return Prof.ativo() || !!revendo || !e.comProfessor; }

  // Na revelação ao vivo, só o professor pula (e pula para a turma inteira): um
  // aluno que pulasse via o resultado antes e contava para a sala. Revendo
  // depois, ou com um grupo só e sem professor, cada um pula se quiser.
  function podePular(e) { return Prof.ativo() || !!revendo || (!e.comProfessor && e.grupos.length === 1); }

  // fica no banco, na linha do aluno: é o que aparece na coluna scores do
  // painel do Supabase
  function guardarPlacar(e) {
    if (!J.eu() || Prof.ativo()) return;
    var r = P.ranking(e.grupos.filter(function (g) { return g.compete; })).filter(function (x) { return x.g === J.eu().g; })[0];
    if (!r) return;
    function pct(pts) { return pts === null ? null : Math.round(global.Carteira.emPct(pts) * 100) / 100; }
    J.anotarPlacar({ grupo: r.g, posicao: r.pos, carteira1: pct(r.c1), carteira2: pct(r.c2) });
  }

  /* ============ as novidades que viram aviso ============ */
  var antes = null;          // { p, enviou: { 1: true, … } }

  function novidades(e) {
    var agora = null;
    if (e && !Prof.ativo()) {
      agora = { p: e.p, enviou: {} };
      e.grupos.forEach(function (g) { agora.enviou[g.g] = g.enviou; });
    }
    if (agora && antes && antes.p === e.p && !e.revelada && J.eu()) {
      e.grupos.forEach(function (g) {
        if (!!antes.enviou[g.g] === g.enviou) return;
        if (g.g === J.eu().g) {
          var quem = g.envio ? g.envio.por : "";
          if (quem && quem !== J.nome()) Toast.show(F.primeiro(quem) + (g.enviou ? " enviou as carteiras do grupo." : " abriu as carteiras de novo para mudar."), { g: g.g });
        } else if (g.enviou) {
          Toast.show("O Grupo " + g.g + " enviou as carteiras!", { g: g.g });
          E.tocar("envio");
        }
      });
    }
    antes = agora;
    chamarParaOProfessor(e);
  }

  // os alunos começaram sozinhos, na partida livre, e o professor abriu a dele
  var chamando = false;
  function chamarParaOProfessor(e) {
    if (chamando || !e || Prof.ativo() || !P.ehLivre(e.p) || Dialog.aberta() || atual === "palco" || atual === "entrada") return;
    var abertas = P.abertas(J.dados(), R.agora()).filter(function (x) { return !x.r && !Entrada.recusou(x.p); });
    if (!abertas.length) return;
    chamando = true;
    var jogando = !!J.eu() && !e.revelada;
    Dialog.open({
      icon: "pessoas",
      title: "O professor abriu a partida",
      html: "<p><strong>" + F.esc(F.lista(abertas.map(function (x) { return x.nome; }))) + "</strong> abriu uma partida para a turma. Quer ir para ela?" +
        (jogando && abertas.length === 1 ? " As carteiras que vocês montaram vão junto." : "") + "</p>",
      cancel: "Não é a minha turma",
      ok: "Ir para a partida"
    }).then(function (ok) {
      chamando = false;
      if (ok === null) return;          // a tela mudou no meio: pergunta de novo depois
      if (!ok) { abertas.forEach(function (x) { Entrada.recusar(x.p); }); return; }
      // com mais de um professor, é na entrada que ele diz qual é a turma
      if (jogando && abertas.length === 1) J.entrar({ nome: J.nome(), g: J.eu().g, p: abertas[0].p, levar: true });
      else J.largar();
      atualizar();
    });
  }

  /* ============ o grupo do aluno ============ */
  function verGrupo() {
    var g = J.meuGrupo();
    if (!g) return;
    // o próprio aluno vem primeiro, como na faixa do alto
    function eu(m) { return m.user === J.userId(); }
    var lista = g.membros.filter(eu).concat(g.membros.filter(function (m) { return !eu(m); }));
    Dialog.open({
      title: "Grupo " + g.g,
      html: '<ul class="membros" data-g="' + g.g + '">' + lista.map(function (m) {
        return '<li><span class="av" aria-hidden="true">' + F.esc(F.iniciais(m.nome)) + "</span><span>" + F.esc(m.nome) + (eu(m) ? " <small>(você)</small>" : "") + "</span></li>";
      }).join("") + '</ul><div class="membros__acoes"><button class="linklike" type="button" data-dialog="trocar">Trocar de grupo</button>' +
        '<button class="linklike" type="button" data-dialog="sair">Sair da partida</button></div>',
      cancel: false,
      ok: "Fechar"
    }).then(function (v) {
      if (v === "trocar") { trocando = true; atualizar(); }
      else if (v === "sair") sairDaPartida(g);
    });
  }

  function sairDaPartida(g) {
    // com mais gente no grupo, a carteira continua com os colegas
    if (g.membros.length > 1 || !g.comecou) { J.sair(); atualizar(); return; }
    Dialog.open({
      icon: "alerta",
      title: "Sair da partida?",
      html: "<p>Não tem mais ninguém no Grupo " + g.g + ": as carteiras que você montou se perdem.</p>",
      ok: "Sair",
      danger: true
    }).then(function (ok) { if (ok) { J.sair(); atualizar(); } });
  }

  /* ============ o professor ============ */
  function abrirProfessor() {
    function abre() { trocando = false; Telao.limpar(); Prof.abrir(); atualizar(); }
    if (Prof.jaAcertou()) { abre(); return; }
    Dialog.open({
      icon: "engrenagem",
      title: "Modo professor",
      html: "<p>Abre a partida da turma: a tela do projetor, o tempo e o botão que revela o resultado para todos.</p>" +
        '<div class="field"><label for="prof-senha">Senha</label><div class="input"><input id="prof-senha" type="password" autocomplete="off"></div></div>',
      ok: "Abrir a partida",
      validar: function (dlg) { return Prof.senhaCerta(dlg.querySelector("#prof-senha").value) ? "" : "Senha incorreta."; }
    }).then(function (ok) { if (ok) abre(); });
  }

  /* ============ o relógio ============ */
  // o tempo da partida anda em todas as telas; e algumas coisas mudam só com o
  // passar da hora (o professor sumiu há mais de 10 minutos, por exemplo)
  var avisouTempo = 0;
  function andar() {
    var e = partida();
    var fim = e && !e.revelada ? e.fim : 0;
    var agora = R.agora();
    Pecas.andarRelogios(fim, agora);
    if (!fim) return;
    if (Prof.ativo()) { Telao.conferirTempo(e, agora); return; }
    if (agora < fim || avisouTempo === fim) return;
    avisouTempo = fim;
    if (atual === "jogo" && agora - fim < 3000) {
      E.tocar("erro");
      E.vibrar([120, 80, 120]);
      Toast.show("Acabou o tempo! Combinem com o grupo e enviem as carteiras.");
    }
  }

  // a tela não apaga enquanto a pessoa espera o resultado (onde o navegador
  // deixa)
  var trava = null;
  function manterAcordado(sim) {
    if (!navigator.wakeLock || document.hidden) return;
    if (!sim) { if (trava) { trava.release(); trava = null; } return; }
    if (trava) return;
    trava = {};
    navigator.wakeLock.request("screen").then(function (t) {
      trava = t;
      t.addEventListener("release", function () { trava = null; });
    }, function () { setTimeout(function () { trava = null; }, 30000); });
    trava.release = function () {};
  }

  /* ============ começar ============ */
  function montar() {
    Toast.mount();
    Entrada.montar({
      entrou: function () { trocando = false; atualizar(); },
      voltar: function () { trocando = false; atualizar(); }
    });
    Montagem.montar(el("jogo-mesa"), atualizar);
    Espera.montar(el("espera-corpo"), atualizar);
    Palco.montar(el("tela-palco"));
    Telao.montar(el("tela-telao"), atualizar);
    Resultado.montar(el("tela-resultado"), {
      rever: function () { revendo = R.agora(); atualizar(); },
      novo: function () { J.largar(); atualizar(); },
      nova: function () { Telao.limpar(); Telao.nova(); },
      sair: function () { Telao.sair(); }
    });
    el("btn-professor").addEventListener("click", abrirProfessor);

    document.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-acao]");
      if (!b) return;
      if (b.getAttribute("data-acao") === "grupo") verGrupo();
      if (b.getAttribute("data-acao") === "som") {
        E.setMudo(!E.mudo());
        E.tocar("pronta");
        // o botão aparece em mais de uma tela
        Array.prototype.forEach.call(document.querySelectorAll('[data-acao="som"]'), function (x) {
          var txt = E.mudo() ? "Ligar o som" : "Desligar o som";
          x.innerHTML = I.svg(E.mudo() ? "mudo" : "som");
          x.setAttribute("aria-label", txt);
          x.title = txt;
        });
      }
    });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { trava = null; atualizar(); } });
    setInterval(andar, 250);
    setInterval(atualizar, 5000);
  }

  function abrirJogo(user) {
    pronto = true;
    Prof.preparar(user, function () { return global.Session.fullName() || "Professor"; });
    J.ouvir(atualizar);
    J.avisar(function (x) {
      if (x.tipo === "colega" && atual === "jogo") Montagem.piscar(x.mudancas);
      if (x.tipo === "nova") Toast.show("O professor abriu uma partida nova. Confira o seu grupo e entre.", { bom: true });
    });
    J.abrir(user);
    if (Prof.estavaAberto()) Prof.abrir();
    atualizar();
  }

  montar();

  global.Session.ready(function (user) {
    document.body.setAttribute("data-tela", "procurando");
    R.abrir(user).then(function (ok) {
      if (ok) { abrirJogo(user); return; }
      // sem conexão: a rede.js continua tentando, e o jogo abre quando voltar
      el("procurando-texto").textContent = R.situacao().motivo + " Tentando de novo…";
      R.ouvir(function () { if (!pronto && R.situacao().estado === "salvo") abrirJogo(user); });
    });
  });
})(window);
