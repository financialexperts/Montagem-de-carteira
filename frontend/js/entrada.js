(function (global) {
  "use strict";

  // A entrada do jogo, com duas portas: a do aluno (o nome e o grupo dele, que
  // o professor diz na sala) e a do professor (a senha, que abre a partida da
  // turma no projetor). Aqui também se decide em qual partida o aluno vai cair:
  //   - um professor abriu partida: é nela;
  //   - mais de um professor abriu (duas turmas ao mesmo tempo): o aluno diz
  //     de quem é a turma dele;
  //   - ninguém abriu: a partida livre do dia.

  var C = global.Carteira;
  var P = global.Partida;
  var R = global.Rede;
  var J = global.Jogo;
  var F = global.Format;
  var I = global.Icons;
  var Anel = global.Anel;
  var Prof = global.Professor;
  var Pecas = global.Pecas;
  var esc = F.esc;

  function el(id) { return document.getElementById(id); }

  var PAPEIS = ["aluno", "professor"];
  var papel = "aluno";
  var grupo = 0;            // o grupo marcado
  var recusadas = {};       // as partidas em que o aluno disse "não é a minha turma"
  var escolhida = "";       // com mais de um professor, a partida escolhida
  var mexeuNoNome = false;
  var fns = null;           // { entrou, voltar, professor }

  /* ============ qual partida ============ */
  function alvo() {
    // trocando de grupo: a partida é a mesma
    var eu = J.eu();
    if (eu) return { p: eu.p, estado: J.partida(), abertas: [], recusou: false, anterior: "" };

    var d = J.dados();
    var agora = R.agora();
    var todas = P.abertas(d, agora);
    var abertas = todas.filter(function (x) { return !recusadas[x.p]; });
    if (abertas.length) {
      var uma = abertas.length === 1 ? abertas[0] : abertas.filter(function (x) { return x.p === escolhida; })[0];
      return { p: uma ? uma.p : "", estado: uma ? P.estado(uma.p, d, agora) : null, abertas: abertas, recusou: false, anterior: "" };
    }
    var l = P.livre(d, agora);
    // a última já terminou: quem entra agora começa outra
    var acabou = !!(l.atual && l.atual.revelada);
    return {
      p: l.atual && !acabou ? l.atual.p : l.proxima,
      estado: acabou ? null : l.atual,
      abertas: [],
      recusou: todas.length > 0,
      anterior: acabou ? l.atual.p : ""
    };
  }

  /* ============ desenhar ============ */
  function montar() {
    // os 5 grupos, com quem já entrou em cada um
    var html = "";
    for (var g = 1; g <= C.REGRAS.grupos; g++) {
      html += '<label class="grupo"><input type="radio" name="grupo" value="' + g + '"><span class="grupo__card">' + Pecas.selo(g) +
        '<span class="grupo__txt"><b>Grupo ' + g + '</b><small></small></span><span class="marca" aria-hidden="true"></span></span></label>';
    }
    el("entrada-grupos").innerHTML = html;

    // os 2 anéis de exemplo: só as cores das categorias, sem nome de ativo, pra
    // não sugerir nada para ninguém
    var exemplo = {
      c1: [{ id: "bitcoin", pct: 15 }, { id: "ifix", pct: 25 }, { id: "bova11", pct: 20 }, { id: "dolar", pct: 10 }, { id: "selic", pct: 30 }],
      c2: [{ id: "bova11", pct: 60 }, { id: "selic", pct: 40 }]
    };
    el("entrada-mostra").innerHTML = C.CARTEIRAS.map(function (c) {
      return '<div class="mostra__cart"><div class="mostra__anel">' + Anel.html(exemplo[c.id], String(c.ativos), "ativos") + '</div><p><b>' + c.nome + "</b><span>Escolham " +
        F.qtd(c.ativos, "ativo", "ativos") + " e dividam 100% do dinheiro.</span></p></div>";
    }).join("");
    el("entrada-cats").innerHTML = C.CATEGORIAS.map(function (c) {
      return '<li data-cat="' + c.id + '"><span class="ponto" aria-hidden="true"></span>' + c.nome + "</li>";
    }).join("");

    ligar();
  }

  function ligar() {
    // as duas portas (as setas do teclado também trocam, como nas abas do login)
    var abas = el("entrada-papeis");
    abas.addEventListener("click", function (e) {
      var b = e.target.closest(".papel");
      if (b) { trocarPapel(b.id.replace("papel-", "")); if (papel === "professor") focarSenha(); }
    });
    abas.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      trocarPapel(papel === "aluno" ? "professor" : "aluno");
      el("papel-" + papel).focus();
    });
    el("form-professor").addEventListener("submit", function (e) { e.preventDefault(); entrarProfessor(); });
    el("prof-senha").addEventListener("input", function () { erroProf(""); });

    el("entrada-grupos").addEventListener("change", function (e) {
      grupo = Number(e.target.value);
      erro("");
      global.Efeitos.tocar("passo");
      atualizar();
    });
    el("entrada-nome").addEventListener("input", function () { mexeuNoNome = true; erro(""); });
    el("entrada-partida").addEventListener("change", function (e) {
      if (e.target.name === "turma") { escolhida = e.target.value; erro(""); atualizar(); }
    });
    el("form-entrada").addEventListener("click", function (e) {
      var b = e.target.closest("[data-entrada]");
      if (!b) return;
      var a = alvo();
      var acao = b.getAttribute("data-entrada");
      if (acao === "nao-e") a.abertas.forEach(function (x) { recusadas[x.p] = true; });
      else if (acao === "mostrar") { recusadas = {}; escolhida = ""; }
      else if (acao === "resultado") { J.assistir(a.anterior || a.p); fns.entrou(); return; }
      atualizar();
    });
    // (sem estar em grupo nenhum, ele é o "Ver o resultado…", tratado ali em cima)
    el("entrada-voltar").addEventListener("click", function () { if (J.eu()) fns.voltar(); });
    el("form-entrada").addEventListener("submit", function (e) { e.preventDefault(); entrar(); });
  }

  function erro(txt, campo) {
    var p = el("entrada-erro");
    p.textContent = txt;
    p.classList.toggle("is-on", !!txt);
    el("entrada-nome-box").classList.toggle("is-error", campo === "nome");
    el("entrada-nome").setAttribute("aria-invalid", campo === "nome" ? "true" : "false");
  }

  // a faixinha com o professor da partida
  function htmlPartida(a) {
    var naoE = '<button class="linklike" type="button" data-entrada="nao-e">';
    if (a.abertas.length > 1) {
      return '<fieldset class="turmas"><legend>De qual professor é a sua turma?</legend>' +
        a.abertas.map(function (x) {
          return '<label class="turma"><input type="radio" name="turma" value="' + esc(x.p) + '"><span class="turma__card"><span>' + esc(x.nome) + '</span><span class="marca" aria-hidden="true"></span></span></label>';
        }).join("") + naoE + "Nenhuma dessas</button></fieldset>";
    }
    if (a.abertas.length) {
      var ab = '<p class="partida"><span class="aovivo" aria-hidden="true"></span><span>Partida de <strong>' + esc(a.abertas[0].nome) + "</strong></span>" +
        naoE + "Não é a minha turma</button></p>";
      if (a.estado.revelada) {
        ab += '<p class="partida__fim">O resultado desta partida já saiu. Quando o professor abrir outra, ela aparece aqui.</p>' +
          '<button class="btn btn--primary glass fx porta__ok" type="button" data-entrada="resultado">' + I.svg("trofeu") + "Ver o resultado</button>";
      }
      return ab;
    }
    if (a.recusou) {
      return '<p class="partida"><span>Partida sem professor</span><button class="linklike" type="button" data-entrada="mostrar">Mostrar as dos professores</button></p>';
    }
    return "";
  }

  function atualizar() {
    var a = alvo();
    var eu = J.eu();

    if (Pecas.pintar(el("entrada-partida"), htmlPartida(a))) {
      var r = el("entrada-partida").querySelector('input[value="' + escolhida + '"]');
      if (r) r.checked = true;
    }
    // a partida do professor já terminou: só resta ver o resultado
    el("entrada-campos").hidden = a.abertas.length === 1 && !!a.estado.revelada;

    // quem já está num grupo só troca de grupo: as duas portas somem
    el("entrada-papeis").hidden = !!eu;
    el("entrada-form-title").hidden = !eu;
    var nome = el("entrada-nome");
    var sugestao = J.nome() || global.Session.fullName();
    if (!mexeuNoNome && nome.value !== sugestao) nome.value = sugestao;

    // quem já está em cada grupo
    var grupos = a.estado ? a.estado.grupos : [];
    Array.prototype.forEach.call(el("entrada-grupos").children, function (label) {
      var radio = label.querySelector("input");
      var g = Number(radio.value);
      var x = grupos.filter(function (y) { return y.g === g; })[0];
      radio.checked = g === grupo;
      Pecas.pintar(label.querySelector("small"), x ? esc(Pecas.nomes(x.membros, 4, J.userId())) : "");
    });

    Pecas.pintar(el("entrada-ok"), I.svg("vai") + (grupo ? (eu && eu.g === grupo ? "Continuar no Grupo " : "Entrar no Grupo ") + grupo : "Entrar no jogo"));

    var volta = el("entrada-voltar");
    volta.hidden = !(eu || a.anterior);
    if (eu) { volta.textContent = "Voltar para o Grupo " + eu.g; volta.removeAttribute("data-entrada"); }
    else { volta.textContent = "Ver o resultado da última partida"; volta.setAttribute("data-entrada", "resultado"); }
  }

  // a tela abriu: com o grupo de antes já marcado, se tiver
  function abrir() {
    grupo = J.eu() ? J.eu().g : J.grupoAnterior();
    mexeuNoNome = false;
    escolhida = "";
    erro("");
    trocarPapel("aluno");
    atualizar();
  }

  function entrar() {
    var a = alvo();
    var nome = el("entrada-nome").value.replace(/\s+/g, " ").trim();
    if (!a.p) { erro("Escolha de qual professor é a sua turma."); return; }
    if (nome.length < 2) { erro("Escreva o seu nome.", "nome"); el("entrada-nome").focus(); return; }
    if (!grupo) { erro("Escolha o seu grupo na lista.", "grupo"); el("entrada-grupos").querySelector("input").focus(); return; }
    global.Efeitos.tocar("pronta");
    J.entrar({ nome: nome, g: grupo, p: a.p });
    fns.entrou();
  }

  /* ============ a porta do professor ============ */
  function trocarPapel(qual) {
    papel = qual;
    PAPEIS.forEach(function (x) {
      var on = x === papel;
      var aba = el("papel-" + x);
      aba.setAttribute("aria-selected", on ? "true" : "false");
      aba.tabIndex = on ? 0 : -1;
      el(aba.getAttribute("aria-controls")).hidden = !on;
    });
    erroProf("");
    el("prof-senha").value = "";
    // neste aparelho a senha já foi acertada: não precisa de novo
    el("prof-campo").hidden = Prof.jaAcertou();
  }

  function focarSenha() { if (!el("prof-campo").hidden) el("prof-senha").focus(); }

  function erroProf(txt) {
    el("prof-erro").textContent = txt;
    el("prof-erro").classList.toggle("is-on", !!txt);
    el("prof-senha-box").classList.toggle("is-error", !!txt);
    el("prof-senha").setAttribute("aria-invalid", txt ? "true" : "false");
  }

  function entrarProfessor() {
    var senha = el("prof-senha");
    if (!Prof.jaAcertou() && !Prof.senhaCerta(senha.value)) {
      erroProf(senha.value.trim() ? "Senha incorreta." : "Escreva a senha.");
      senha.focus();
      senha.select();
      return;
    }
    fns.professor();
  }

  global.Entrada = {
    // f: { entrou, voltar, professor }
    montar: function (f) { fns = f; montar(); },
    abrir: abrir,
    atualizar: atualizar,
    // o aluno não quer a partida deste professor (respondeu na janela)
    recusar: function (p) { recusadas[p] = true; },
    recusou: function (p) { return !!recusadas[p]; }
  };
})(window);
