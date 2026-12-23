(function (global) {
  "use strict";

  // O roteiro da revelação: a contagem, os ativos abrindo um por um, com os
  // grupos andando na disputa a cada um deles, e o grupo que venceu. Só contas:
  // quem desenha é o frontend/js/palco.js.
  //
  // Cada momento tem a hora em que começa, contada desde a revelação. Como
  // todos os aparelhos acertam o relógio com o do servidor e montam o mesmo
  // roteiro, a revelação anda junta na sala inteira, e quem recarrega a página
  // no meio volta para o ponto certo.

  var C = global.Carteira;

  // quanto dura cada momento, em milésimos de segundo
  var TEMPO = {
    contagem: 5000,        // "os mercados vão abrir em 5, 4, 3…"
    fechado: 1100,         // o nome do ativo e quem tem
    aberto: 1900,          // quanto ele rendeu, e os grupos andando
    fechadoSemDono: 700,   // o ativo que nenhum grupo tem passa mais rápido
    abertoSemDono: 1300,
    fechadoUltimo: 3400,   // o último: o suspense
    abertoUltimo: 4600,
    campeao: 5800          // quem venceu
  };

  // lista: a classificação (Partida.classificacao), do 1º lugar para o último.
  // Cada grupo disputa com a melhor carteira dele (itens). Nas cenas, os grupos
  // vão pelo lugar deles na lista (0 = o 1º):
  //   somas = quanto cada um já soma, em pontos (Carteira.pontos)
  //   donos = quem tem o ativo que está abrindo: [{ i, pct }]
  function montar(lista) {
    var cenas = [];
    var t = 0;
    function por(tipo, dura, x) {
      x.tipo = tipo;
      x.ini = t;
      t += dura;
      x.fim = t;
      cenas.push(x);
    }

    var somas = lista.map(function () { return 0; });
    por("contagem", TEMPO.contagem, { somas: somas });
    // ninguém completou uma carteira: não tem o que mostrar
    if (!lista.length) return { cenas: cenas, ativos: [], dura: t };

    var ordem = C.ordemDaApresentacao();
    ordem.forEach(function (id, k) {
      var ultimo = k === ordem.length - 1;
      var donos = [];
      lista.forEach(function (x, i) {
        x.itens.forEach(function (it) { if (it.id === id) donos.push({ i: i, pct: it.pct }); });
      });
      var como = ultimo ? "Ultimo" : donos.length ? "" : "SemDono";
      por("fechado", TEMPO["fechado" + como], { ativo: id, n: k + 1, ultimo: ultimo, donos: donos, somas: somas });
      somas = somas.slice();
      donos.forEach(function (d) { somas[d.i] += C.pontosDe({ id: id, pct: d.pct }); });
      por("aberto", TEMPO["aberto" + como], { ativo: id, n: k + 1, ultimo: ultimo, donos: donos, somas: somas });
    });

    // o 1º lugar: mais de um, no empate
    var quem = [];
    lista.forEach(function (x, i) { if (x.pos === 1) quem.push(i); });
    por("campeao", TEMPO.campeao, { quem: quem, somas: somas });
    return { cenas: cenas, ativos: ordem, dura: t };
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
