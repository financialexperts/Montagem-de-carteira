(function (global) {
  "use strict";

  // O roteiro da revelação: a contagem, os ativos abrindo um por um (do que
  // menos mexeu para o que mais mexeu) e a corrida das carteiras somando a
  // cada um. Só contas: quem desenha é o frontend/js/palco.js.
  //
  // Cada momento tem a hora em que começa, contada desde a revelação. Como
  // todos os aparelhos acertam o relógio com o do servidor e montam o mesmo
  // roteiro, a revelação anda junta na sala inteira, e quem recarrega a página
  // no meio volta para o ponto certo.

  var C = global.Carteira;

  // quanto dura cada momento, em milésimos de segundo
  var TEMPO = {
    contagem: 5000,        // "os mercados vão abrir em 5, 4, 3…"
    fechado: 1100,         // o nome do ativo e quem tem, sem a rentabilidade
    aberto: 1700,          // a rentabilidade e a corrida andando
    fechadoSemDono: 650,   // o ativo que nenhum grupo escolheu passa mais rápido
    abertoSemDono: 1050,
    fechadoFinal: 3400,    // o último: o suspense
    abertoFinal: 4200
  };

  // disputa: [{ g: 1, c1: itens ou null, c2: itens ou null }]. O g 0 é o Tesouro
  // Selic, que corre contra o grupo quando só tem um (não conta como dono)
  function montar(disputa) {
    var cenas = [{ tipo: "contagem", ini: 0, fim: TEMPO.contagem }];
    var t = TEMPO.contagem;
    var ordem = C.ordemDaRevelacao();
    // as somas parciais de cada carteira, em pontos (Carteira.pontos)
    var parcial = {};
    disputa.forEach(function (x) {
      parcial[x.g] = {};
      C.CARTEIRAS.forEach(function (c) { parcial[x.g][c.id] = x[c.id] ? 0 : null; });
    });

    function copia() {
      var out = {};
      Object.keys(parcial).forEach(function (g) {
        out[g] = {};
        C.CARTEIRAS.forEach(function (c) { out[g][c.id] = parcial[g][c.id]; });
      });
      return out;
    }

    ordem.forEach(function (id, i) {
      var ultimo = i === ordem.length - 1;
      // quem tem este ativo: o maior percentual que ele tem no grupo
      var donos = [];
      disputa.forEach(function (x) {
        if (!x.g) return;
        var maior = 0;
        C.CARTEIRAS.forEach(function (c) {
          (x[c.id] || []).forEach(function (it) { if (it.id === id) maior = Math.max(maior, it.pct); });
        });
        if (maior) donos.push({ g: x.g, pct: maior });
      });
      var fechado = ultimo ? TEMPO.fechadoFinal : donos.length ? TEMPO.fechado : TEMPO.fechadoSemDono;
      var aberto = ultimo ? TEMPO.abertoFinal : donos.length ? TEMPO.aberto : TEMPO.abertoSemDono;

      cenas.push({ tipo: "fechado", ativo: id, n: i + 1, ultimo: ultimo, donos: donos, somas: copia(), ini: t, fim: t + fechado });
      t += fechado;

      disputa.forEach(function (x) {
        C.CARTEIRAS.forEach(function (c) {
          (x[c.id] || []).forEach(function (it) { if (it.id === id) parcial[x.g][c.id] += C.pontosDe(it); });
        });
      });
      cenas.push({ tipo: "aberto", ativo: id, n: i + 1, ultimo: ultimo, donos: donos, somas: copia(), ini: t, fim: t + aberto });
      t += aberto;
    });

    return { cenas: cenas, total: ordem.length, dura: t };
  }

  // a posição da cena que está passando no tempo t (ou -1 se já acabou)
  function cenaEm(roteiro, t) {
    if (t >= roteiro.dura) return -1;
    for (var i = roteiro.cenas.length - 1; i > 0; i--) {
      if (t >= roteiro.cenas[i].ini) return i;
    }
    return 0;
  }

  global.Roteiro = { TEMPO: TEMPO, montar: montar, cenaEm: cenaEm };
})(window);
