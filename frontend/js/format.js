(function (global) {
  "use strict";

  // Formatação dos números do jeito brasileiro (a mesma dos outros sistemas)
  // e das listas de nomes.

  var NBSP = "\u00a0";    // prende o "R$" ao número, pra linha não quebrar no meio
  var MENOS = "\u2212";

  var fmtCents = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var fmtInt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

  // o sinal, só quando sobra alguma coisa depois de arredondar (sem "−0,00")
  function sinal(v, casas, comMais) {
    var r = Math.round(Math.abs(v) * casas);
    if (!r) return "";
    return v < 0 ? MENOS : comMais ? "+" : "";
  }

  // um valor redondo, sem os centavos: "R$ 174.012"
  function moneyInt(v) { return sinal(v, 1) + "R$" + NBSP + fmtInt.format(Math.abs(v || 0)); }

  // a rentabilidade, sempre com o sinal: "+74,01%", "−3,58%", "0,00%"
  function rent(v) { return sinal(v, 100, true) + fmtCents.format(Math.abs(v || 0)) + "%"; }

  // (1, "ativo", "ativos") vira "1 ativo" e (2, ...) "2 ativos"
  function qtd(v, um, varios) { return v + NBSP + (v === 1 ? um : varios); }

  // ["Ana", "Beto", "Caio"] vira "Ana, Beto e Caio"
  function lista(nomes) {
    if (nomes.length < 2) return nomes.join("");
    return nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];
  }

  // os segundos do cronômetro: 512 vira "8:32"
  function tempo(seg) {
    var s = Math.max(0, Math.ceil(seg));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  // as iniciais, pro círculo de cada aluno ("Maria Clara Souza" vira "MS",
  // "Duda" vira "D")
  function iniciais(nome) {
    var p = String(nome).trim().split(/\s+/).filter(Boolean);
    if (!p.length) return "?";
    var a = Array.from(p[0])[0];
    var b = p.length > 1 ? Array.from(p[p.length - 1])[0] : "";
    return (a + b).toUpperCase();
  }

  // só o primeiro nome, pros lugares apertados
  function primeiro(nome) { return String(nome).trim().split(/\s+/)[0] || ""; }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  }

  global.Format = {
    moneyInt: moneyInt,
    rent: rent,
    qtd: qtd,
    lista: lista,
    tempo: tempo,
    iniciais: iniciais,
    primeiro: primeiro,
    esc: esc
  };
})(window);
