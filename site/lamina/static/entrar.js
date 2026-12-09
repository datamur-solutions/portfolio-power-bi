// Tela de entrada: login, cadastro e aviso de "confira seu e-mail".

const telas = ["entrar", "cadastro", "enviado"];
let emailCadastrado = "";

function mostrar(nome) {
  telas.forEach(t => document.getElementById("tela-" + t).classList.toggle("oculto", t !== nome));
  document.querySelector(`#tela-${nome} input`)?.focus({ preventScroll: true });
}

function aviso(alvo, tipo, texto) {
  document.getElementById(alvo).innerHTML = texto ? `<div class="aviso ${tipo}">${esc(texto)}</div>` : "";
}

document.querySelectorAll("[data-ir]").forEach(b => b.addEventListener("click", () => mostrar(b.dataset.ir)));

document.querySelectorAll("[data-olho]").forEach(b => b.addEventListener("click", () => {
  const campo = b.previousElementSibling;
  campo.type = campo.type === "password" ? "text" : "password";
  b.textContent = campo.type === "password" ? "Mostrar" : "Ocultar";
}));

document.querySelector("#form-cadastro [name=senha]").addEventListener("input", e => {
  const s = e.target.value;
  const pontos = (s.length >= 8) + /\d/.test(s) + /[a-z]/i.test(s) + (s.length >= 12) + /[^a-z0-9]/i.test(s);
  const barra = document.getElementById("forca");
  barra.style.width = pontos * 20 + "%";
  barra.style.background = pontos < 3 ? "var(--alto)" : pontos < 4 ? "var(--ambar)" : "var(--ok)";
});

async function enviar(form, caminho, alvo, depois) {
  const botao = form.querySelector("[type=submit]");
  const dados = Object.fromEntries(new FormData(form));
  botao.disabled = true;
  aviso(alvo);

  try {
    await depois(await api(caminho, { method: "POST", body: dados }), dados);
  } catch (erro) {
    aviso(alvo, "erro", erro.message);
  } finally {
    botao.disabled = false;
  }
}

document.getElementById("form-entrar").addEventListener("submit", e => {
  e.preventDefault();
  enviar(e.target, "/api/auth/entrar", "msg-entrar", () => { location.href = PAGINA.app; });
});

document.getElementById("form-cadastro").addEventListener("submit", e => {
  e.preventDefault();
  enviar(e.target, "/api/auth/cadastro", "msg-cadastro", (_, dados) => {
    emailCadastrado = dados.email.trim().toLowerCase();
    document.getElementById("email-enviado").textContent = emailCadastrado;
    mostrar("enviado");
  });
});

document.getElementById("reenviar").addEventListener("click", async e => {
  e.target.disabled = true;
  await api("/api/auth/reenviar", { method: "POST", body: { email: emailCadastrado } }).catch(() => {});
  e.target.textContent = "Link reenviado";
});

// Volta do link de confirmação.
const params = new URLSearchParams(location.search);
if (params.has("confirmado")) aviso("msg-entrar", "ok", "E-mail confirmado. Agora é só entrar.");
if (params.has("link_expirado")) aviso("msg-entrar", "erro", "Esse link expirou ou já foi usado. Entre para receber outro.");
