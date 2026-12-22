(function (global) {
  "use strict";

  // A janela do sistema (as confirmações e a senha do professor), com o visual
  // da do Fluxo de Caixa. Usa o <dialog> do navegador: o foco fica preso nela,
  // o Esc fecha e o resto da página fica parado.
  var dlg = null;
  var resolver = null;
  var validar = null;

  function ensure() {
    if (dlg) return;
    dlg = document.createElement("dialog");
    dlg.className = "dialog card";
    dlg.setAttribute("aria-labelledby", "dialog-title");
    document.body.appendChild(dlg);
    dlg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-dialog]");
      if (b) {
        var v = b.getAttribute("data-dialog");
        if (v === "ok") confirmar(); else close(v === "cancel" ? false : v);
      }
      // o clique fora do conteúdo (no fundo escuro) fecha
      else if (e.target === dlg) close(false);
    });
    // Enter dentro de um campo vale como o botão principal
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); confirmar(); }
    });
    dlg.addEventListener("cancel", function (e) { e.preventDefault(); close(false); });
  }

  // com validar, só fecha quando ele não devolve nenhuma mensagem de erro
  function confirmar() {
    var erro = validar ? validar(dlg) : "";
    if (!erro) { close(true); return; }
    var p = dlg.querySelector(".error");
    p.textContent = erro;
    p.classList.add("is-on");
    var campo = dlg.querySelector("input");
    if (campo) { campo.closest(".input").classList.add("is-error"); campo.focus(); campo.select(); }
  }

  function close(ok) {
    if (!dlg || !dlg.open) return;
    dlg.close();
    document.documentElement.classList.remove("com-dialog");
    var r = resolver;
    resolver = null;
    validar = null;
    if (r) r(ok);
  }

  // opts: { title, html, ok, cancel, icon, danger, validar }. Devolve uma
  // Promise com true (o botão principal) ou false (desistiu, ou fechou). Um
  // botão a mais no html, com data-dialog="nome", devolve o nome dele.
  // cancel: false tira o botão de desistir; classe = um jeito próprio no CSS.
  function open(opts) {
    ensure();
    close(false);
    validar = opts.validar || null;
    dlg.className = "dialog card" + (opts.classe ? " " + opts.classe : "");
    dlg.innerHTML = '<div class="dialog__in">' +
      (opts.icon ? '<span class="dialog__icon">' + global.Icons.svg(opts.icon) + "</span>" : "") +
      '<h2 class="dialog__title" id="dialog-title">' + opts.title + "</h2>" +
      '<div class="dialog__msg">' + opts.html + "</div>" +
      '<p class="error" role="alert"></p>' +
      '<div class="dialog__actions">' +
        (opts.cancel === false ? "" :
          '<button type="button" class="btn btn--ghost glass" data-dialog="cancel">' + (opts.cancel || "Cancelar") + "</button>") +
        '<button type="button" class="btn glass ' + (opts.danger ? "btn--danger" : "btn--primary") + '" data-dialog="ok"' + (validar ? "" : " autofocus") + ">" + opts.ok + "</button>" +
      "</div></div>";
    document.documentElement.classList.add("com-dialog");
    dlg.showModal();
    return new Promise(function (resolve) { resolver = resolve; });
  }

  // fechar = fecha sem resposta (a Promise vem com null): o resultado saiu
  // enquanto a janela estava aberta, por exemplo
  global.Dialog = { open: open, fechar: function () { close(null); }, aberta: function () { return !!(dlg && dlg.open); } };
})(window);
