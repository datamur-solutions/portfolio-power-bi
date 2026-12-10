document.getElementById("marca").outerHTML = marca("grande");

const form = document.getElementById("form");
const erro = document.getElementById("erro");

/* Na demonstracao aparecem dois atalhos de perfil */
if (window.PERFIS_DEMO) {
  const caixa = document.getElementById("perfis");
  caixa.className = "perfis-demo";
  caixa.innerHTML = window.PERFIS_DEMO.map((p, i) => `
    <button type="button" data-i="${i}" class="${i === 0 ? "ativo" : ""}">
      <b>${esc(p.titulo)}</b><span>${esc(p.nome)}</span>
    </button>`).join("");

  const escolher = (i) => {
    caixa.querySelectorAll("button").forEach((b) => b.classList.toggle("ativo", Number(b.dataset.i) === i));
    form.email.value = window.PERFIS_DEMO[i].email;
    form.senha.value = "folio2026";
  };
  caixa.addEventListener("click", (e) => {
    const botao = e.target.closest("button");
    if (botao) escolher(Number(botao.dataset.i));
  });
  escolher(0);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  erro.textContent = "";
  const botao = form.querySelector("button[type=submit]");
  botao.disabled = true;

  try {
    await api("/api/auth/entrar", { method: "POST", body: { email: form.email.value, senha: form.senha.value } });
    location.href = PAGINA.app;
  } catch (falha) {
    erro.textContent = falha.message;
    botao.disabled = false;
  }
});
