(function (global) {
  "use strict";

  // As peças que aparecem em mais de uma tela: o número do grupo, os círculos
  // dos alunos, o andamento, o relógio da partida e a faixa do alto. (O anel da
  // carteira tem o arquivo dele, o anel.js.)

  var C = global.Carteira;
  var F = global.Format;
  var I = global.Icons;
  var Anel = global.Anel;
  var esc = F.esc;

  // Escreve o html só quando ele mudou. As novidades chegam toda hora: assim,
  // quem está com o foco num botão, ou vendo uma animação, não perde o lugar
  // por causa de uma mudança que não era dali.
  function pintar(el, html) {
    if (el._html === html) return false;
    el._html = html;
    el.innerHTML = html;
    return true;
  }

  /* ============ os grupos e os alunos ============ */
  function selo(g, classe) {
    return '<span class="selo' + (classe ? " " + classe : "") + '" aria-hidden="true">' + g + "</span>";
  }

  // os círculos com as iniciais; passou do máximo, o último vira "+3"
  function pessoas(membros, max) {
    var mostra = membros.length > max ? membros.slice(0, max - 1) : membros;
    return '<span class="avs" aria-hidden="true">' + mostra.map(function (m) {
      return '<span class="av" title="' + esc(m.nome) + '">' + esc(F.iniciais(m.nome)) + "</span>";
    }).join("") + (mostra.length < membros.length ? '<span class="av av--mais">+' + (membros.length - mostra.length) + "</span>" : "") + "</span>";
  }

  // "Ana, Beto e mais 2" (com o próprio aluno na frente, como "você")
  function nomes(membros, max, eu) {
    var lista = membros.filter(function (m) { return m.user !== eu; }).map(function (m) { return F.primeiro(m.nome); });
    if (lista.length < membros.length) lista.unshift("você");
    if (lista.length > max) lista = lista.slice(0, max - 1).concat("mais " + (lista.length - max + 1));
    return F.lista(lista);
  }

  // Quanto uma carteira já andou, de 0 a 100: metade pelos ativos escolhidos,
  // metade pelo percentual distribuído.
  function andou(sit, regra) {
    return Math.round(100 * (Math.min(1, sit.ativos / regra.ativos) / 2 + Math.max(0, 1 - Math.abs(sit.faltaPct) / 100) / 2));
  }

  // o grupo inteiro (as 2 carteiras)
  function progresso(g) {
    var soma = C.CARTEIRAS.reduce(function (s, c) { return s + andou(g.sit[c.id], c); }, 0);
    return Math.round(soma / C.CARTEIRAS.length);
  }

  // onde o grupo está, em palavras
  function situacaoDoGrupo(g) {
    if (g.enviou) return "Enviou";
    if (g.completo) return "Pronto, falta enviar";
    if (!g.comecou) return "Combinando a estratégia";
    var n = C.CARTEIRAS.reduce(function (s, c) { return s + g.sit[c.id].ativos; }, 0);
    var total = C.CARTEIRAS.reduce(function (s, c) { return s + c.ativos; }, 0);
    return "Escolheu " + n + " de " + F.qtd(total, "ativo", "ativos");
  }

  // Os outros grupos: o anel em volta do número anda junto com as carteiras
  // deles, e quem enviou ganha o check.
  function rivais(grupos, meu) {
    return grupos.filter(function (g) { return g.g !== meu; }).map(function (g) {
      var txt = "Grupo " + g.g + ": " + situacaoDoGrupo(g).toLowerCase();
      return '<li class="rival' + (g.enviou ? " is-enviou" : "") + '" title="' + txt + '"><span class="sr-only">' + txt + "</span>" +
        Anel.andamento(g.enviou ? 100 : progresso(g), g.g) + "</li>";
    }).join("");
  }

  /* ============ revelar ============ */
  // A confirmação de quem vai revelar o resultado (o professor, ou um grupo
  // quando a partida não tem professor): diz o que acontece com cada grupo que
  // ainda não enviou.
  function confirmarRevelar(e) {
    var faltam = e.grupos.filter(function (g) { return !g.enviou; });
    var html = "<p>Os ativos abrem um por um, ao mesmo tempo em todos os aparelhos, e no fim sai o ranking dos grupos. Depois disso, ninguém muda mais nada.</p>";
    if (e.grupos.length === 1) html = "<p>O resultado aparece ao mesmo tempo em todos os aparelhos. Depois disso, ninguém muda mais nada.</p>";
    if (faltam.length) {
      html = "<p>Ainda " + (faltam.length === 1 ? "tem um grupo que não enviou" : "tem grupos que não enviaram") + ':</p><ul class="faltam">' +
        faltam.map(function (g) {
          var boas = C.CARTEIRAS.filter(function (c) { return g.sit[c.id].ok; });
          var txt = boas.length === C.CARTEIRAS.length ? "as 2 carteiras estão completas e valem como estão"
            : boas.length ? "só a " + boas[0].nome + " está completa, e é ela que vale"
            : "nenhuma carteira completa, fica fora do ranking";
          return "<li>" + selo(g.g, "selo--sm") + "<span><strong>Grupo " + g.g + "</strong>: " + txt + ".</span></li>";
        }).join("") + "</ul>" + html;
    }
    return global.Dialog.open({
      icon: "trofeu",
      title: "Revelar o resultado?",
      html: html,
      cancel: faltam.length ? "Esperar" : "Ainda não",
      ok: faltam.length ? "Revelar assim mesmo" : "Revelar"
    });
  }

  /* ============ o relógio da partida ============ */
  // O professor pode pôr um tempo. O html fica pronto e quem anda é o
  // andarRelogios, chamado algumas vezes por segundo (app.js).
  function relogio(classe) {
    return '<span class="crono' + (classe ? " " + classe : "") + '" data-crono role="timer" hidden>' + I.svg("relogio") + "<b></b></span>";
  }

  function andarRelogios(fim, agora) {
    var falta = fim ? (fim - agora) / 1000 : 0;
    Array.prototype.forEach.call(document.querySelectorAll("[data-crono]"), function (el) {
      el.hidden = !fim;
      if (!fim) return;
      var txt = falta > 0 ? F.tempo(falta) : "Acabou!";
      var b = el.querySelector("b");
      if (b.textContent !== txt) b.textContent = txt;
      el.classList.toggle("is-pouco", falta <= 60);
      el.classList.toggle("is-zero", falta <= 0);
    });
  }

  /* ============ a faixa do alto (montar e esperar) ============ */
  // o grupo do aluno, os outros grupos e o som; e o aviso de quando a conexão
  // cai (o que foi feito continua no aparelho e vai sozinho quando ela volta)
  function faixa(el, e, g) {
    var sit = global.Rede.situacao();
    // com muitos grupos, sobra menos lugar para os nomes no celular
    var quantos = e.grupos.length > 3 ? 2 : 3;
    pintar(el,
      '<button class="faixa__grupo glass" type="button" data-acao="grupo">' + selo(g.g) +
        '<span class="faixa__txt"><b>Grupo ' + g.g + "</b><small>" + esc(nomes(g.membros, quantos, global.Jogo.userId())) + "</small></span></button>" +
      (e.grupos.length > 1
        ? '<div class="faixa__rivais"><span class="faixa__rotulo">Os outros grupos</span><ul class="rivais">' + rivais(e.grupos, g.g) + "</ul></div>"
        : "") +
      som() +
      (sit.estado === "fora"
        ? '<p class="faixa__fora" role="status">' + I.svg("alerta") + "<span>" + esc(sit.motivo) + " O que vocês fizerem fica guardado aqui e vai sozinho quando voltar.</span></p>"
        : ""));
  }

  function som() {
    var mudo = global.Efeitos.mudo();
    var txt = mudo ? "Ligar o som" : "Desligar o som";
    return '<button class="iconbtn glass som" type="button" data-acao="som" aria-label="' + txt + '" title="' + txt + '">' + I.svg(mudo ? "mudo" : "som") + "</button>";
  }

  global.Pecas = {
    pintar: pintar,
    selo: selo,
    pessoas: pessoas,
    nomes: nomes,
    andou: andou,
    progresso: progresso,
    situacaoDoGrupo: situacaoDoGrupo,
    confirmarRevelar: confirmarRevelar,
    relogio: relogio,
    andarRelogios: andarRelogios,
    faixa: faixa,
    som: som
  };
})(window);
