(function (global) {
  "use strict";

  // Depois de enviar: o que falta para o resultado sair, o andamento dos outros
  // grupos (ao vivo) e as 2 carteiras do grupo. Com um professor na partida, é
  // ele quem revela; sem professor, é qualquer grupo que já enviou.

  var C = global.Carteira;
  var J = global.Jogo;
  var F = global.Format;
  var I = global.Icons;
  var Anel = global.Anel;
  var Pecas = global.Pecas;
  var esc = F.esc;

  var corpo = null;
  var depois = null;

  function montar(lugar) {
    corpo = lugar;
    corpo.className = "espera";
    corpo.innerHTML =
      '<section class="card enviado"><p class="card__kicker intro__tag">' + I.svg("cadeado") + "Carteiras enviadas</p>" +
        '<h1 id="espera-title" tabindex="-1"></h1><p class="enviado__sub"></p><div class="enviado__acoes"></div></section>' +
      '<section class="card andamento" aria-labelledby="andamento-title"><h2 class="invcard__title" id="andamento-title">Como estão os grupos</h2>' +
        '<ul class="andamento__lista"></ul></section>' +
      '<div class="espera__carts"></div>';
    corpo.addEventListener("click", function (e) {
      var b = e.target.closest("[data-espera]");
      if (!b) return;
      if (b.getAttribute("data-espera") === "mudar") mudar();
      else revelar();
    });
  }

  // o andamento de um grupo, numa linha
  function linha(g, meu) {
    return '<li class="anda' + (g.enviou ? " is-enviou" : "") + (g.g === meu ? " is-meu" : "") + '">' + Anel.andamento(g.enviou ? 100 : Pecas.progresso(g), g.g) +
      '<div class="anda__txt"><p class="anda__nome">Grupo ' + g.g + (g.g === meu ? ' <span class="voces">vocês</span>' : "") +
      '</p><p class="anda__quem">' + esc(Pecas.nomes(g.membros, 3)) + "</p></div>" +
      '<p class="anda__sit">' + Pecas.situacaoDoGrupo(g) + "</p></li>";
  }

  function atualizar() {
    var e = J.partida();
    var g = J.meuGrupo(e);
    if (!g || !corpo) return;
    Pecas.pintar(corpo.querySelector(".espera__carts"), C.CARTEIRAS.map(function (c) {
      return Anel.cartao({ titulo: c.nome, itens: g.itens[c.id], valor: g.sit[c.id].pct + "%", rotulo: "da carteira" });
    }).join(""));

    var faltam = e.grupos.filter(function (x) { return !x.enviou; });
    var varios = e.grupos.length > 1;
    var por = g.envio && g.envio.por;
    var quem = por ? (por === J.nome() ? "Você enviou pelo grupo. " : F.primeiro(por) + " enviou pelo grupo. ") : "";
    var sub;
    if (e.comProfessor) {
      sub = faltam.length
        ? "Quando o professor revelar, o ranking aparece aqui, ao mesmo tempo para todos."
        : (varios ? "Todos os grupos enviaram. " : "") + "O professor já pode revelar o resultado.";
    } else if (faltam.length) {
      sub = "Falta enviar: " + F.lista(faltam.map(function (x) { return "Grupo " + x.g; })) + ". Depois, um de vocês revela o resultado para a turma.";
    } else {
      sub = (varios ? "Todos os grupos enviaram. " : "") + "Revelem o resultado: ele abre " + (varios ? "em todos os aparelhos." : "nos aparelhos do grupo.");
    }
    Pecas.pintar(corpo.querySelector("#espera-title"), faltam.length ? "Agora é torcer!" : "Está tudo pronto!");
    Pecas.pintar(corpo.querySelector(".enviado__sub"), esc(quem + sub));
    Pecas.pintar(corpo.querySelector(".enviado__acoes"),
      (J.podeRevelar(e)
        ? '<button class="btn glass fx ' + (faltam.length ? "btn--ghost" : "btn--primary is-chamando") + '" type="button" data-espera="revelar">' + I.svg("trofeu") + "Revelar o resultado</button>"
        : "") +
      '<button class="btn btn--ghost glass" type="button" data-espera="mudar">Mudar as carteiras</button>' + Pecas.relogio());

    corpo.classList.toggle("is-sozinho", !varios);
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
