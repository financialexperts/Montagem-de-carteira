(function (global) {
  "use strict";

  // A tela do professor, feita para o projetor: como a turma entra (endereço e
  // QR code), os grupos chegando e montando ao vivo, o tempo e o botão que
  // revela o ranking para todos. Das carteiras só aparece o andamento, sem os
  // ativos: ninguém copia de ninguém.

  var C = global.Carteira;
  var F = global.Format;
  var I = global.Icons;
  var E = global.Efeitos;
  var Prof = global.Professor;
  var Anel = global.Anel;
  var Pecas = global.Pecas;
  var esc = F.esc;

  // O endereço que a turma digita. Se ele mudar, o frontend/img/qr-entrada.svg
  // também precisa mudar (o README diz como).
  var ENDERECO = "financialexperts.github.io/Montagem-de-carteira";
  var QR = '<img src="frontend/img/qr-entrada.svg" width="232" height="232" alt="QR code para entrar no jogo">';
  var TEMPOS = [5, 10, 15];        // os botões do tempo, em minutos

  var lugar = null;
  var depois = null;
  var cartoes = {};                // o cartão de cada grupo na tela
  var tocou = 0;                   // o tempo que já teve o aviso de "acabou"

  function q(s) { return lugar.querySelector(s); }

  // o endereço, que só quebra de linha na barra
  function endereco(classe) { return '<p class="' + classe + '"><span>' + ENDERECO.replace("/", "/<wbr><span>") + "</span></span></p>"; }

  function montar(section, aoMudar) {
    lugar = section;
    depois = aoMudar;
    lugar.innerHTML = '<div class="telao">' +
      '<div class="telao__topo">' +
        '<section class="telao__entrar card"><div class="telao__qr">' + QR + "</div>" +
          '<div class="telao__como"><p class="card__kicker intro__tag">' + I.svg("pessoas") + '<span>Para entrar</span></p>' +
          '<h1 id="telao-title" tabindex="-1"></h1>' + endereco("telao__end") +
          '<div class="telao__botoes"><button class="btn btn--ghost btn--sm glass" type="button" data-telao="ampliar">' + I.svg("ampliar") + "Ampliar o QR code</button>" +
          '<button class="btn btn--ghost btn--sm glass" type="button" data-telao="copiar">' + I.svg("copiar") + "<span>Copiar o endereço</span></button></div></div></section>" +
        '<section class="telao__tempo card" aria-label="Tempo da partida"><p class="telao__rotulo">Tempo para montar</p><div class="telao__relogio"></div><div class="telao__tempos"></div></section>' +
      "</div>" +
      '<div class="telao__grupos"></div>' +
      '<div class="telao__pe card"><p class="telao__estado" role="status"></p><div class="telao__acoes">' +
        '<button class="btn btn--ghost glass" type="button" data-telao="sair">Sair do modo professor</button>' +
        '<button class="btn btn--ghost glass" type="button" data-telao="nova">Nova partida</button>' +
        '<button class="btn btn--primary glass fx" type="button" data-telao="revelar">' + I.svg("revelar") + "Revelar o resultado</button></div></div></div>";

    lugar.addEventListener("click", function (e) {
      var b = e.target.closest("[data-telao]");
      if (b) agir(b.getAttribute("data-telao"), b);
    });
  }

  /* ============ os grupos ============ */
  function criarCartao(g) {
    var el = document.createElement("article");
    el.className = "tgrupo card";
    el.innerHTML = '<header class="tgrupo__topo">' + Pecas.selo(g, "selo--lg") + '<div><h2 class="tgrupo__nome">Grupo ' + g + '</h2><p class="tgrupo__sit"></p><span class="carimbo" aria-hidden="true">Enviou</span></div></header>' +
      '<div class="tgrupo__carts">' + C.CARTEIRAS.map(function (c) {
        return '<div class="tcart">' + Anel.andamento(0, "0%") + "<p><b>" + c.nome + "</b><small></small></p></div>";
      }).join("") + '</div><p class="tgrupo__quem"></p>';
    return { el: el, carts: el.querySelectorAll(".tcart"), enviou: false };
  }

  // uma carteira do grupo: o quanto do dinheiro já foi distribuído, em anel, e
  // quantos ativos já tem
  function mostrarCart(el, c, sit) {
    Anel.andar(el.querySelector(".medidor"), Math.min(100, sit.pct), sit.pct + "%");
    el.classList.toggle("is-ok", sit.ok);
    el.classList.toggle("is-passou", sit.pct > 100);
    Pecas.pintar(el.querySelector("small"), sit.ativos + " de " + F.qtd(c.ativos, "ativo", "ativos"));
  }

  function atualizarGrupos(e) {
    var box = q(".telao__grupos");
    e.grupos.forEach(function (g, i) {
      var x = cartoes[g.g];
      var novo = !x;
      if (novo) x = cartoes[g.g] = criarCartao(g.g);
      if (box.children[i] !== x.el) box.insertBefore(x.el, box.children[i] || null);
      C.CARTEIRAS.forEach(function (c, i) { mostrarCart(x.carts[i], c, g.sit[c.id]); });
      Pecas.pintar(x.el.querySelector(".tgrupo__sit"), Pecas.situacaoDoGrupo(g));
      Pecas.pintar(x.el.querySelector(".tgrupo__quem"), Pecas.pessoas(g.membros, 7) + "<span>" + esc(Pecas.nomes(g.membros, 7)) + "</span>");
      x.el.classList.toggle("is-enviou", g.enviou);
      if (novo) E.tocar("entra");
      else if (g.enviou && !x.enviou) { E.tocar("envio"); E.faiscas(x.el.querySelector(".selo")); }
      x.enviou = g.enviou;
    });
    // o grupo que esvaziou some
    Object.keys(cartoes).forEach(function (g) {
      if (e.grupos.some(function (x) { return x.g === Number(g); })) return;
      cartoes[g].el.remove();
      delete cartoes[g];
    });
    box.setAttribute("data-n", e.grupos.length);
  }

  /* ============ a tela ============ */
  function atualizar(e) {
    var ninguem = !e.grupos.length;
    lugar.querySelector(".telao").classList.toggle("is-vazio", ninguem);
    Pecas.pintar(q("#telao-title"), ninguem ? "Entrem com o nome e o número do grupo" : "Montem as 2 carteiras!");
    atualizarGrupos(e);

    Pecas.pintar(q(".telao__relogio"), e.fim ? Pecas.relogio("crono--xl") : '<p class="telao__sem">Sem limite</p>');
    Pecas.pintar(q(".telao__tempos"), e.fim
      ? '<button class="btn btn--ghost btn--sm glass" type="button" data-telao="mais">+1 min</button><button class="btn btn--ghost btn--sm glass" type="button" data-telao="tempo" data-min="0">Tirar o tempo</button>'
      : TEMPOS.map(function (m) { return '<button class="btn btn--ghost btn--sm glass" type="button" data-telao="tempo" data-min="' + m + '">' + m + " min</button>"; }).join(""));

    var enviaram = e.grupos.filter(function (g) { return g.enviou; }).length;
    var podem = e.grupos.filter(function (g) { return g.compete; }).length;
    var alunos = quantos(e);
    Pecas.pintar(q(".telao__estado"), ninguem ? "<b>Esperando a turma…</b><span>Os grupos aparecem aqui assim que alguém entrar.</span>"
      : "<b>" + enviaram + " de " + F.qtd(e.grupos.length, "grupo enviou", "grupos enviaram") + "</b><span>" + F.qtd(alunos, "aluno", "alunos") + " no jogo</span>");
    var b = q('[data-telao="revelar"]');
    b.disabled = !podem;
    b.title = podem ? "" : "Falta pelo menos um grupo completar uma carteira";
    b.classList.toggle("is-chamando", !ninguem && enviaram === e.grupos.length);

    var chegaram = document.querySelector(".dialog [data-chegaram]");
    if (chegaram) Pecas.pintar(chegaram, jaEntraram(e));
  }

  function quantos(e) { return e.grupos.reduce(function (s, g) { return s + g.membros.length; }, 0); }
  function jaEntraram(e) { var n = quantos(e); return n ? F.qtd(n, "aluno já entrou", "alunos já entraram") : "Esperando a turma…"; }

  // o aviso de quando o tempo acaba (uma vez só); chamado junto com o relógio
  function conferirTempo(e, agora) {
    if (!e.fim || agora < e.fim || tocou === e.fim) return;
    // recarregou a página com o tempo já acabado há mais tempo: sem alarde
    var agorinha = agora - e.fim < 3000;
    tocou = e.fim;
    if (!agorinha) return;
    E.tocar("fim");
    global.Toast.show("Acabou o tempo! Quem ainda não enviou, envie agora.");
  }

  /* ============ os botões ============ */
  function agir(acao, b) {
    var e = Prof.partida();
    if (!e) return;
    if (acao === "copiar") copiar(b);
    else if (acao === "ampliar") ampliar(e);
    else if (acao === "tempo") { Prof.tempo(Number(b.getAttribute("data-min"))); E.tocar("vai"); depois(); }
    else if (acao === "mais") { Prof.maisUmMinuto(); E.tocar("passo"); depois(); }
    else if (acao === "nova") nova(e);
    else if (acao === "sair") sair(e);
    else if (acao === "revelar") {
      Pecas.confirmarRevelar(e).then(function (ok) {
        if (ok) Prof.revelar();
        depois();
      });
    }
  }

  // O QR code bem grande, para quem está no fundo da sala: na tela ele diminui
  // quando o primeiro aluno entra, e o resto da turma ainda está lendo.
  function ampliar(e) {
    global.Dialog.open({
      classe: "dialog--qr",
      title: "Apontem a câmera para entrar",
      html: QR + endereco("dialog__end") + '<p data-chegaram>' + jaEntraram(e) + "</p>",
      cancel: false,
      ok: "Fechar"
    });
  }

  function copiar(b) {
    var txt = b.querySelector("span");
    function feito(ok) {
      txt.textContent = ok ? "Copiado!" : "Não deu para copiar";
      setTimeout(function () { txt.textContent = "Copiar o endereço"; }, 2200);
    }
    if (!navigator.clipboard) { feito(false); return; }
    navigator.clipboard.writeText("https://" + ENDERECO + "/").then(function () { feito(true); }, function () { feito(false); });
  }

  // começar outra: com o resultado já na tela, ou sem ninguém dentro, não
  // precisa confirmar
  function nova(e) {
    function abrir() { Prof.novaPartida(); depois(); }
    if (e.revelada || !e.grupos.length) { abrir(); return; }
    global.Dialog.open({
      icon: "repetir",
      title: "Começar outra partida?",
      html: "<p>A partida de agora acaba sem resultado. Os alunos voltam para a entrada, com o nome e o grupo já preenchidos.</p>",
      ok: "Começar outra"
    }).then(function (ok) { if (ok) abrir(); });
  }

  function sair(e) {
    function fechar() { Prof.sair(); depois(); }
    if (e.revelada || !e.grupos.length) { fechar(); return; }
    global.Dialog.open({
      icon: "sair",
      title: "Sair do modo professor?",
      html: "<p>Os alunos continuam na partida, e um grupo que já enviou consegue revelar o resultado.</p>",
      ok: "Sair"
    }).then(function (ok) { if (ok) fechar(); });
  }

  global.Telao = {
    montar: montar,
    atualizar: atualizar,
    conferirTempo: conferirTempo,
    nova: function () { nova(Prof.partida()); },
    sair: function () { sair(Prof.partida()); },
    // partida nova: os cartões da antiga saem
    limpar: function () { cartoes = {}; if (lugar) q(".telao__grupos").innerHTML = ""; }
  };
})(window);
