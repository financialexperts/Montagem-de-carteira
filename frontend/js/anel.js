(function (global) {
  "use strict";

  // A carteira em forma de anel, igual à da Carteira de Investimentos: uma
  // fatia para cada ativo, o total no meio e, ao lado, a lista por categoria.
  // Passar o mouse, tocar ou chegar pelo teclado numa fatia (ou na linha dela)
  // acende as duas e escreve no meio qual é o ativo e quanto ele tem.
  //
  // O desenho é o contorno de um círculo só: o raio é a linha do meio da rosca
  // e a espessura vem do stroke-width no CSS. Cada fatia é um tracejado de um
  // traço (stroke-dasharray), posicionado pelo stroke-dashoffset, e é isso que
  // dá o respiro entre elas. As cores estão no frontend/css/anel.css.

  var C = global.Carteira;
  var I = global.Icons;

  var R = 81;
  var VOLTA = 2 * Math.PI * R;
  var VAO = 5;

  /* ============ o desenho ============ */
  // Onde cada fatia começa e quanto ela mede. O que falta distribuir vira uma
  // fatia sem cor (id vazio); passou de 100%, todas encolhem juntas para caber
  // na volta.
  function fatias(itens) {
    var soma = itens.reduce(function (s, it) { return s + it.pct; }, 0);
    var volta = Math.max(100, soma);
    var lista = itens.map(function (it) { return { id: it.id, pct: it.pct }; });
    if (soma < 100) lista.push({ id: "", pct: 100 - soma });
    // sozinha, a fatia dá a volta inteira: não tem vizinha de quem se separar
    var vao = lista.length > 1 ? VAO : 0;
    var em = 0;
    return lista.map(function (f) {
      var mede = f.pct / volta * VOLTA;
      var traco = Math.max(mede - vao, 1);
      f.traco = traco.toFixed(2) + " " + (VOLTA - traco).toFixed(2);
      f.comeco = (-(em + vao / 2)).toFixed(2);
      em += mede;
      return f;
    });
  }

  function htmlFatia(f, traco) {
    return '<circle class="fatia' + (f.id ? "" : " fatia--vazia") + '" data-ativo="' + f.id + '" data-pct="' + f.pct +
      '" cx="110" cy="110" r="' + R + '" stroke-dasharray="' + (traco || f.traco) + '" stroke-dashoffset="' + f.comeco + '"></circle>';
  }

  // o -90° põe o começo do anel no alto, onde a leitura começa
  function svg(dentro) {
    return '<svg class="anel__svg" viewBox="0 0 220 220" aria-hidden="true" focusable="false"><g transform="rotate(-90 110 110)">' + dentro + "</g></svg>";
  }

  function desenho(itens) { return svg(fatias(itens).map(function (f) { return htmlFatia(f); }).join("")); }

  /* ============ o anel com o texto no meio ============ */
  // O que está em volta (o anel e a lista) fica dentro de um elemento com
  // data-anel, que guarda o texto de sempre do meio.
  function atributos(valor, rotulo) { return 'data-anel data-valor="' + valor + '" data-rotulo="' + rotulo + '"'; }

  function centro(valor, rotulo) {
    return '<div class="anel__centro"><p class="anel__valor' + (valor.length > 5 ? " anel__valor--longo" : "") + '">' + valor + '</p><p class="anel__rotulo">' + rotulo + "</p></div>";
  }

  function html(itens, valor, rotulo) { return '<div class="anel">' + desenho(itens) + centro(valor, rotulo) + "</div>"; }

  // O anel que anda: as fatias crescem e encolhem quando os percentuais mudam.
  // Devolve { el, mostrar(itens) }.
  function vivo(comCentro) {
    var el = document.createElement("div");
    el.className = "anel anel--vivo";
    el.innerHTML = svg("") + (comCentro ? centro("0%", "") : "");
    var g = el.querySelector("g");
    var nos = {};

    function mostrar(itens) {
      var usados = {};
      var novos = [];
      fatias(itens).forEach(function (f, i) {
        usados[f.id] = true;
        var no = nos[f.id];
        if (!no) {
          // a fatia nova nasce sem tamanho, no lugar dela, e cresce
          var molde = document.createElement("div");
          molde.innerHTML = svg(htmlFatia(f, "0 " + VOLTA.toFixed(2)));
          no = nos[f.id] = molde.querySelector("circle");
          novos.push(no);
        }
        if (g.children[i] !== no) g.insertBefore(no, g.children[i] || null);
        no._traco = f.traco;
        no.setAttribute("data-pct", f.pct);
        no.setAttribute("stroke-dashoffset", f.comeco);
      });
      Object.keys(nos).forEach(function (id) {
        if (usados[id]) return;
        nos[id].remove();
        delete nos[id];
      });
      // ler uma medida faz o navegador desenhar as novas sem tamanho antes
      if (novos.length) void g.getBoundingClientRect();
      Object.keys(nos).forEach(function (id) { nos[id].setAttribute("stroke-dasharray", nos[id]._traco); });
    }
    return { el: el, mostrar: mostrar };
  }

  // O anel do grupo: a melhor carteira dele em volta do número (no ranking), ou
  // só o andamento, em verde, enquanto os outros não podem ver o que tem dentro.
  function medalha(itens, numero, classe) {
    return '<span class="medalha' + (classe ? " " + classe : "") + '" aria-hidden="true">' + desenho(itens) + "<b>" + numero + "</b></span>";
  }

  function andamento(p, dentro, classe) {
    return '<span class="medidor' + (p >= 100 ? " is-cheio" : "") + (classe ? " " + classe : "") + '" style="--p:' + Math.round(p) + '" aria-hidden="true">' +
      svg('<circle class="fatia fatia--vazia" cx="110" cy="110" r="' + R + '"></circle><circle class="medidor__arco" pathLength="100" cx="110" cy="110" r="' + R + '"></circle>') + "<b>" + dentro + "</b></span>";
  }

  // o mesmo anel com outro andamento: ele anda até lá, em vez de já aparecer
  // no lugar novo
  function andar(el, p, dentro) {
    el.style.setProperty("--p", Math.round(p));
    el.classList.toggle("is-cheio", p >= 100);
    var b = el.querySelector("b");
    if (b.textContent !== String(dentro)) b.textContent = dentro;
  }

  /* ============ a lista ao lado ============ */
  // cada categoria com o total dela e, embaixo, os seus ativos
  function lista(itens) {
    return '<div class="legenda">' + C.porCategorias(itens).map(function (x) {
      return '<div class="legenda__grupo"><p class="legenda__cat" data-cat="' + x.cat.id + '"><span class="legenda__icone">' + I.svg(x.cat.icone) + "</span>" + x.cat.nome +
        "<b>" + x.pct + '%</b></p><ul class="legenda__linhas">' + x.itens.map(function (it) {
          return '<li><button class="legenda__linha" type="button" data-ativo="' + it.id + '" aria-pressed="false"><span class="ponto" aria-hidden="true"></span><span class="legenda__nome">' +
            C.ativo(it.id).nome + "</span><b>" + it.pct + "%</b></button></li>";
        }).join("") + "</ul></div>";
    }).join("") + "</div>";
  }

  // O cartão de uma carteira, como o "Seus investimentos" da Carteira de
  // Investimentos: o título, o anel e a lista. d: { titulo, sub, itens, valor,
  // rotulo, pe, classe } (sub e pe já em html)
  function cartao(d) {
    return '<section class="carteira card' + (d.classe ? " " + d.classe : "") + '" ' + atributos(d.valor, d.rotulo) + '><h2 class="invcard__title">' + d.titulo + "</h2>" +
      (d.sub ? '<p class="invcard__sub">' + d.sub + "</p>" : "") +
      '<div class="carteira__corpo"><div class="carteira__anel">' + html(d.itens, d.valor, d.rotulo) + "</div>" + lista(d.itens) + "</div>" + (d.pe || "") + "</section>";
  }

  /* ============ o destaque ============ */
  // São dois, como na Carteira de Investimentos: a escolhida (clique, toque ou
  // Enter), que fica acesa até desmarcar, e a de passagem (mouse ou foco). No
  // celular existe só a primeira: lá não dá para passar o dedo por cima.
  var escolhida = null;       // { box, id }
  var passagem = null;

  function repintar(box) {
    var alvo = [escolhida, passagem].filter(function (x) { return x && x.box === box; })[0];
    var fatia = alvo && box.querySelector('.fatia[data-ativo="' + alvo.id + '"]');
    var id = fatia ? alvo.id : null;
    box.classList.toggle("tem-destaque", !!id);
    Array.prototype.forEach.call(box.querySelectorAll("[data-ativo]"), function (el) {
      var on = !!id && el.getAttribute("data-ativo") === id;
      el.classList.toggle("is-on", on);
      if (el.tagName === "BUTTON") el.setAttribute("aria-pressed", on && alvo === escolhida ? "true" : "false");
    });
    var valor = box.querySelector(".anel__valor");
    if (!valor) return;
    var txt = id ? fatia.getAttribute("data-pct") + "%" : box.getAttribute("data-valor");
    if (valor.textContent !== txt) {
      valor.textContent = txt;
      valor.classList.toggle("anel__valor--longo", txt.length > 5);
    }
    var rotulo = id ? C.ativo(id).nome : box.getAttribute("data-rotulo");
    if (box.querySelector(".anel__rotulo").textContent !== rotulo) box.querySelector(".anel__rotulo").textContent = rotulo;
  }

  // o ativo e o anel de onde veio o gesto (ou null). Os botões de mexer no
  // percentual não contam: ali o clique é para somar e tirar.
  function de(e) {
    var el = e.target.closest ? e.target.closest("[data-ativo]") : null;
    var box = el && el.getAttribute("data-ativo") ? el.closest("[data-anel]") : null;
    return box && !e.target.closest(".passo") ? { box: box, id: el.getAttribute("data-ativo") } : null;
  }
  function trocar(qual, novo) {
    var antes = qual === "escolhida" ? escolhida : passagem;
    if (qual === "escolhida") escolhida = novo; else passagem = novo;
    if (antes) repintar(antes.box);
    if (novo && (!antes || novo.box !== antes.box || novo.id !== antes.id)) repintar(novo.box);
  }

  document.addEventListener("click", function (e) {
    var x = de(e);
    if (!x && (!escolhida || escolhida.box.contains(e.target))) return;
    var mesma = x && escolhida && escolhida.box === x.box && escolhida.id === x.id;
    // o toque também dá o foco: sem isto, desmarcar deixaria ela acesa
    trocar("passagem", null);
    trocar("escolhida", mesma ? null : x);
  });
  document.addEventListener("pointerover", function (e) {
    if (e.pointerType === "touch") return;
    var x = de(e);
    if (x || passagem) trocar("passagem", x);
  });
  document.addEventListener("focusin", function (e) {
    var x = e.target.classList && e.target.classList.contains("legenda__linha") ? de(e) : null;
    if (x || passagem) trocar("passagem", x);
  });

  global.Anel = {
    atributos: atributos,
    html: html,
    vivo: vivo,
    medalha: medalha,
    andamento: andamento,
    andar: andar,
    cartao: cartao,
    repintar: repintar
  };
})(window);
