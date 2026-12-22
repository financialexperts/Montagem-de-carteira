(function (global) {
  "use strict";

  // A janela do sistema (as confirmações, o grupo e o QR code grande), com o
  // visual da do Fluxo de Caixa. Usa o <dialog> do navegador: o foco fica preso
  // nela, o Esc fecha e o resto da página fica parado.
  var dlg = null;
  var resolver = null;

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
        close(v === "ok" ? true : v === "cancel" ? false : v);
      }
      // o clique fora do conteúdo (no fundo escuro) fecha
      else if (e.target === dlg) close(false);
    });
    dlg.addEventListener("cancel", function (e) { e.preventDefault(); close(false); });
  }

  function close(ok) {
    if (!dlg || !dlg.open) return;
    dlg.close();
    document.documentElement.classList.remove("com-dialog");
    var r = resolver;
    resolver = null;
    if (r) r(ok);
  }

  // opts: { title, html, ok, cancel, icon, danger, classe }. Devolve uma
  // Promise com true (o botão principal) ou false (desistiu, ou fechou). Um
  // botão a mais no html, com data-dialog="nome", devolve o nome dele.
  // cancel: false tira o botão de desistir; classe = um jeito próprio no CSS.
  function open(opts) {
    ensure();
    close(false);
    dlg.className = "dialog card" + (opts.classe ? " " + opts.classe : "");
    dlg.innerHTML = '<div class="dialog__in">' +
      (opts.icon ? '<span class="dialog__icon">' + global.Icons.svg(opts.icon) + "</span>" : "") +
      '<h2 class="dialog__title" id="dialog-title">' + opts.title + "</h2>" +
      '<div class="dialog__msg">' + opts.html + "</div>" +
      '<div class="dialog__actions">' +
        (opts.cancel === false ? "" :
          '<button type="button" class="btn btn--ghost glass" data-dialog="cancel">' + (opts.cancel || "Cancelar") + "</button>") +
        '<button type="button" class="btn glass ' + (opts.danger ? "btn--danger" : "btn--primary") + '" data-dialog="ok" autofocus>' + opts.ok + "</button>" +
      "</div></div>";
    document.documentElement.classList.add("com-dialog");
    dlg.showModal();
    return new Promise(function (resolve) { resolver = resolve; });
  }

  // fechar = fecha sem resposta (a Promise vem com null): o resultado saiu
  // enquanto a janela estava aberta, por exemplo
  global.Dialog = { open: open, fechar: function () { close(null); }, aberta: function () { return !!(dlg && dlg.open); } };
})(window);
