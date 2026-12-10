/* Funcoes usadas pelo login e pelo painel. */

const PAGINA = window.PAGINA || { entrar: "/entrar", app: "/app" };

async function api(caminho, opcoes = {}) {
  const config = { credentials: "same-origin", ...opcoes, headers: { ...(opcoes.headers || {}) } };

  if (config.body && !(config.body instanceof FormData)) {
    config.headers["Content-Type"] = "application/json";
    config.body = JSON.stringify(config.body);
  }

  const resposta = await fetch(caminho, config);
  const dados = await resposta.json().catch(() => ({}));

  if (resposta.status === 401 && !caminho.startsWith("/api/auth/")) {
    location.href = PAGINA.entrar;
    throw new Error("Sessão expirada.");
  }
  if (!resposta.ok) throw new Error(dados.detail || "Não foi possível concluir. Tente de novo.");

  return dados;
}

function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---------- numeros e datas ---------- */

const fmtInteiro = new Intl.NumberFormat("pt-BR");
const fmtReal = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const fmtRealCentavos = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

const inteiro = (n) => fmtInteiro.format(Math.round(n || 0));
const real = (n) => fmtReal.format(n || 0);
const realCentavos = (n) => fmtRealCentavos.format(n || 0);
const pct = (n) => `${Math.round((n || 0) * 100)}%`;

function realCurto(n) {
  if (n >= 1e6) return `R$ ${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (n >= 1e4) return `R$ ${Math.round(n / 1e3).toLocaleString("pt-BR")} mil`;
  return real(n);
}

function diaISO(texto) {
  const [a, m, d] = String(texto).slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d);
}

function isoDia(data) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

function somarDias(data, dias) {
  const nova = new Date(data);
  nova.setDate(nova.getDate() + dias);
  return nova;
}

const diasEntre = (a, b) => Math.round((diaISO(b) - diaISO(a)) / 864e5);

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const dataCurta = (iso) => { const d = diaISO(iso); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`; };
const dataLonga = (iso) => { const d = diaISO(iso); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };
const competenciaNome = (iso) => { const d = diaISO(iso); return `${MESES[d.getMonth()]}/${d.getFullYear()}`; };

function horaMin(iso) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function quandoFoi(iso) {
  const minutos = Math.round((Date.now() - new Date(iso)) / 6e4);
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  return `há ${Math.round(horas / 24)} d`;
}

function iniciais(nome) {
  const partes = String(nome || "").trim().split(/\s+/);
  return ((partes[0] || "")[0] + ((partes.length > 1 ? partes[partes.length - 1] : "")[0] || "")).toUpperCase();
}

function formatarCnpj(cnpj) {
  return String(cnpj || "").replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
}

/* ---------- icones (traco de 1.8) ---------- */

const ICONES = {
  visao: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  calendario: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4"/>',
  documento: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  predio: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4"/>',
  equipe: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  robo: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 4h6M9 13v1M15 13v1M9.5 17h5M2 13v2M22 13v2"/>',
  ia: '<path d="M12 3l1.8 4.7L18.5 9.5 13.8 11.3 12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  lua: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  sair: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  enviar: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  fechar: '<path d="M18 6 6 18M6 6l12 12"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2.1 0 2.9 6 1.5 6 4.3 0 1.2-1.3 2.1-3 2.1-1.4 0-2.6-.6-3-1.6M12 6v2M12 16v2"/>',
  ampulheta: '<path d="M6 2h12M6 22h12M7 2c0 5 10 5 10 10S7 17 7 22M17 2c0 5-10 5-10 10s10 5 10 10"/>',
  caixa: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  escudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  pulso: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  seta: '<path d="m9 18 6-6-6-6"/>',
  sobe: '<path d="m6 15 6-6 6 6"/>',
  desce: '<path d="m6 9 6 6 6-6"/>',
  play: '<path d="M7 4v16l13-8z"/>',
};

function icone(nome, tamanho = 18) {
  return `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nome] || ""}</svg>`;
}

/* A marca: o nome e o sublinhado duplo que o contador faz embaixo do total conferido */
function marca(tamanho = "") {
  return `<span class="marca ${tamanho}"><span class="marca-nome">f<i>ó</i>lio</span><span class="marca-fio"></span></span>`;
}

/* ---------- tema claro / escuro ---------- */

function temaSalvo() {
  try { return localStorage.getItem("folio-tema"); } catch { return null; }
}

function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  try { localStorage.setItem("folio-tema", tema); } catch { /* navegador sem armazenamento */ }
}

document.documentElement.dataset.tema =
  temaSalvo() || (matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro");

function avisar(texto) {
  let caixa = document.querySelector(".aviso");
  if (!caixa) {
    caixa = document.createElement("div");
    caixa.className = "aviso";
    document.body.appendChild(caixa);
  }
  caixa.textContent = texto;
  caixa.classList.add("visivel");
  clearTimeout(avisar.tempo);
  avisar.tempo = setTimeout(() => caixa.classList.remove("visivel"), 2600);
}
