(function (global) {
  "use strict";

  // O professor da partida: abre a partida da turma, põe o tempo, revela o
  // resultado para todos e abre uma partida nova. Aqui ficam a senha e o que
  // ele grava; a tela dele é o telao.js.
  //
  // Não é obrigatório: sem ninguém no botão Professor, os alunos jogam na
  // partida do dia, e um grupo que já enviou revela o resultado. Com o
  // professor, só ele revela.

  var C = global.Carteira;
  var P = global.Partida;
  var R = global.Rede;

  var MIN = 60 * 1000;
  var SINAL = 45 * 1000;         // de quanto em quanto tempo avisa que está aqui
  var OUTRA_TURMA = 20 * MIN;    // resultado mais velho que isso: já é outra aula

  // neste aparelho, a senha já foi acertada (senha) e a tela do professor
  // estava aberta (aberto: volta sozinha ao recarregar a página)
  var SENHA = "montagem-prof-senha";
  var ABERTO = "montagem-prof-aberto";

  var user = null;
  var nome = null;               // função que diz o nome do professor
  var prof = null;               // { p, t, m, fim, r, s, x } ou null (não é professor aqui)
  var relogio = null;

  function ler(k) { try { return localStorage.getItem(k); } catch (err) { return null; } }
  function anotar(k, v) {
    try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (err) {}
  }

  function gravar(mudou) {
    if (mudou) prof.m = Math.max(Math.round(R.agora()), prof.m + 1);
    R.gravar(R.PROF, {
      nome: nome(),
      para: "todos",
      picks: { v: 1, p: prof.p, t: prof.t, m: prof.m, fim: prof.fim, r: prof.r, s: prof.s ? 1 : 0, x: prof.x ? 1 : 0 }
    });
  }

  function minhaLinha() {
    return global.Jogo.dados().profs.filter(function (x) { return x.user === user.id; })[0] || null;
  }

  function copia(l) { return { p: l.p, t: l.t, m: l.m, fim: l.fim, r: l.r, s: l.s, x: l.x }; }

  // o professor com a tela aberta em dois aparelhos (o computador do projetor e
  // o celular): vale a última coisa que ele fez, em qualquer um
  function acompanhar() {
    if (!prof) return;
    var l = minhaLinha();
    if (!l || l.m <= prof.m) return;
    if (l.x) { fechar(); return; }
    prof = copia(l);
  }

  function novaPartida() {
    var t = Math.round(R.agora());
    prof = { p: P.idDoProf(user.id, t), t: t, m: prof ? prof.m : 0, fim: 0, r: 0, s: false, x: false };
    gravar(true);
  }

  // Volta para a partida que este professor já tinha aberto, se ela ainda
  // vale; senão, abre uma nova.
  function abrir() {
    var l = minhaLinha();
    var agora = R.agora();
    if (l && !l.x && P.aindaVale(l.p, global.Jogo.dados(), agora) && !(l.r && agora - l.r > OUTRA_TURMA)) {
      prof = copia(l);
      gravar(false);
    } else {
      if (l) prof = copia(l);
      novaPartida();
    }
    anotar(ABERTO, "1");
    R.semPausa(true);
    clearInterval(relogio);
    relogio = setInterval(function () { if (prof) gravar(false); }, SINAL);
  }

  function fechar() {
    prof = null;
    clearInterval(relogio);
    R.semPausa(false);
    anotar(ABERTO, "");
  }

  // deixa de ser o professor da partida: os alunos continuam nela e podem
  // revelar o resultado
  function sair() {
    if (!prof) return;
    prof.x = true;
    gravar(true);
    fechar();
  }

  // minutos = 0 tira o tempo
  function tempo(minutos) {
    prof.fim = minutos ? Math.round(R.agora()) + minutos * MIN : 0;
    gravar(true);
  }

  function maisUmMinuto() {
    prof.fim = Math.max(prof.fim, Math.round(R.agora())) + MIN;
    gravar(true);
  }

  function revelar() {
    if (prof.r) return;
    prof.r = Math.round(R.agora());
    gravar(true);
  }

  // pula a revelação e vai direto para o resultado, em todos os aparelhos
  function pular() {
    if (!prof || !prof.r || prof.s) return;
    prof.s = true;
    gravar(true);
  }

  global.Professor = {
    // u = quem entrou; nomeDe = função que devolve o nome dele
    preparar: function (u, nomeDe) { user = u; nome = nomeDe; R.ouvir(acompanhar); },
    senhaCerta: function (s) {
      var ok = String(s).trim().toLowerCase() === String(C.REGRAS.senhaProfessor).toLowerCase();
      if (ok) anotar(SENHA, "1");
      return ok;
    },
    jaAcertou: function () { return ler(SENHA) === "1"; },
    estavaAberto: function () { return ler(SENHA) === "1" && ler(ABERTO) === "1"; },
    ativo: function () { return !!prof; },
    partida: function () { return prof ? P.estado(prof.p, global.Jogo.dados(), R.agora()) : null; },
    abrir: abrir,
    sair: sair,
    novaPartida: novaPartida,
    tempo: tempo,
    maisUmMinuto: maisUmMinuto,
    revelar: revelar,
    pular: pular
  };
})(window);
