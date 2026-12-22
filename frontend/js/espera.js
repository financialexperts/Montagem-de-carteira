(function (global) {
  "use strict";

  // Depois de enviar: as carteiras fechadas, o andamento dos outros grupos (ao
  // vivo) e o que falta para o resultado sair. Com um professor na partida, é
  // ele quem revela; sem professor, é qualquer grupo que já enviou.

  var C = global.Carteira;
  var J = global.Jogo;
  var F = global.Format;
  var I = global.Icons;
  var Pecas = global.Pecas;
  var esc = F.esc;

  var corpo = null;
  var carts = {};
  var depois = null;

  function montar(lugar) {
    corpo = lugar;
    corpo.className = "espera";
    corpo.innerHTML =
      '<section class="card enviado"><div class="enviado__carts"></div><div class="enviado__txt">' +
        '<p class="card__kicker intro__tag"></p><h1 id="espera-title" tabindex="-1"></h1><p class="enviado__sub"></p>' +
        '<div class="enviado__acoes"></div></div></section>' +
      '<section class="card andamento" aria-labelledby="andamento-title"><h2 class="invcard__title" id="andamento-title">Como estão os grupos</h2>' +
        '<ul class="andamento__lista"></ul></section>';
    C.CARTEIRAS.forEach(function (c) {
      var x = carts[c.id] = Pecas.cart(c.id);
      var li = document.createElement("div");
      li.className = "enviado__cart";
      li.appendChild(x.el);
      x.lista = document.createElement("ul");
      x.lista.className = "resumo__itens";
      li.appendChild(x.lista);
      corpo.querySelector(".enviado__carts").appendChild(li);
    });
    corpo.addEventListener("click", function (e) {
      var b = e.target.closest("[data-espera]");
      if (!b) return;
      if (b.getAttribute("data-espera") === "mudar") mudar();
      else revelar();
    });
  }

  // o andamento de um grupo, numa linha (aqui e no telão)
  function linha(g, meu) {
    var p = Math.round(Pecas.progresso(g) * 100);
    return '<li class="anda' + (g.enviou ? " is-enviou" : "") + '" data-g="' + g.g + '">' + Pecas.selo(g.g) +
      '<div class="anda__txt"><p class="anda__nome">Grupo ' + g.g + (g.g === meu ? ' <span class="anda__voce">vocês</span>' : "") +
      '</p><p class="anda__quem">' + esc(Pecas.nomes(g.membros, 4, J.userId())) + "</p></div>" +
      '<p class="anda__sit">' + (g.enviou ? I.svg("conferir") : "") + Pecas.situacaoDoGrupo(g) + "</p>" +
      '<span class="anda__barra" style="--p:' + p + '" aria-hidden="true"></span></li>';
  }

  function atualizar() {
    var e = J.partida();
    var g = J.meuGrupo(e);
    if (!g || !corpo) return;
    corpo.setAttribute("data-g", g.g);
    C.CARTEIRAS.forEach(function (c) {
      carts[c.id].mostrar({ g: g.g, itens: g.itens[c.id], fechada: true, info: "Fechada" });
      Pecas.pintar(carts[c.id].lista, Pecas.emTexto(g.itens[c.id]).map(function (t) { return "<li>" + t + "</li>"; }).join(""));
    });

    var faltam = e.grupos.filter(function (x) { return !x.enviou; });
    var por = g.envio && g.envio.por;
    var quem = por ? (por === J.nome() ? "Você enviou pelo grupo. " : F.primeiro(por) + " enviou pelo grupo. ") : "";
    var titulo = faltam.length ? "Agora é torcer!" : "Está tudo pronto!";
    var sub;
    if (e.comProfessor) {
      sub = faltam.length
        ? "Quando o professor revelar, o resultado aparece aqui, ao mesmo tempo para todos."
        : (e.grupos.length > 1 ? "Todos os grupos enviaram. " : "") + "O professor já pode revelar o resultado.";
    } else if (faltam.length) {
      sub = "Falta enviar: " + F.lista(faltam.map(function (x) { return "Grupo " + x.g; })) + ". Depois, um de vocês revela o resultado para a turma.";
    } else {
      sub = (e.grupos.length > 1 ? "Todos os grupos enviaram. " : "") + "Revelem o resultado: ele abre " + (e.grupos.length > 1 ? "em todos os aparelhos." : "nos aparelhos do grupo.");
    }
    Pecas.pintar(corpo.querySelector(".intro__tag"), I.svg("cadeado") + "Carteiras enviadas");
    Pecas.pintar(corpo.querySelector("#espera-title"), titulo);
    Pecas.pintar(corpo.querySelector(".enviado__sub"), esc(quem + sub));
    Pecas.pintar(corpo.querySelector(".enviado__acoes"),
      (J.podeRevelar(e)
        ? '<button class="btn glass fx ' + (faltam.length ? "btn--ghost" : "btn--primary is-chamando") + '" type="button" data-espera="revelar">' + I.svg("revelar") + "Revelar o resultado</button>"
        : "") +
      '<button class="btn btn--ghost glass" type="button" data-espera="mudar">Mudar as carteiras</button>' + Pecas.relogio());

    corpo.querySelector(".andamento").hidden = e.grupos.length < 2;
    Pecas.pintar(corpo.querySelector(".andamento__lista"), e.grupos.map(function (x) { return linha(x, g.g); }).join(""));
  }

  function mudar() {
    global.Dialog.open({
      icon: "carteira",
      title: "Mudar as carteiras?",
      html: "<p>As carteiras voltam para a mesa, para o grupo inteiro. Depois de mudar, é preciso enviar de novo.</p>",
      ok: "Mudar"
    }).then(function (ok) {
      if (ok) J.reabrir();
      depois();
    });
  }

  function revelar() {
    var e = J.partida();
    Pecas.confirmarRevelar(e).then(function (ok) {
      if (ok) J.revelar();
      depois();
    });
  }

  global.Espera = {
    montar: function (lugar, aoMudar) { depois = aoMudar; montar(lugar); },
    atualizar: atualizar
  };
})(window);
