// Funções usadas pelo login e pelo app: chamada da API, tubos, ícones e formatos.

// A demonstração estática troca estes endereços (ver demo/).
const PAGINA = window.PAGINA || { entrar: "/entrar", app: "/app" };

async function api(caminho, opcoes = {}) {
  const config = { method: opcoes.method || "GET", headers: {}, credentials: "same-origin" };

  if (opcoes.body !== undefined) {
    config.headers["Content-Type"] = "application/json";
    config.body = JSON.stringify(opcoes.body);
  }

  const resposta = await fetch(caminho, config);
  const dados = await resposta.json().catch(() => ({}));

  if (resposta.status === 401 && !caminho.startsWith("/api/auth/")) {
    location.href = PAGINA.entrar;
    throw new Error("Sessão expirada.");
  }

  if (!resposta.ok) throw new Error(dados.detail || "Algo deu errado. Tente de novo.");
  return dados;
}

function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Tubo de coleta desenhado com a cor real da tampa (EDTA roxa, citrato azul...).
function tubo(cor, altura = 46, nivel = 0.62) {
  const l = Math.round(altura * 0.34);
  const corpo = altura - 10;
  const liquido = Math.round(corpo * nivel);
  return `<svg class="tubo" width="${l}" height="${altura}" viewBox="0 0 ${l} ${altura}" aria-hidden="true">
    <rect x="1" y="0" width="${l - 2}" height="10" rx="2.5" fill="${cor}"/>
    <rect x="2.5" y="9" width="${l - 5}" height="${corpo}" rx="${(l - 5) / 2}" fill="#fff" fill-opacity=".9" stroke="#CFC5B0"/>
    <rect x="3.5" y="${9 + corpo - liquido}" width="${l - 7}" height="${liquido - 1}" rx="${(l - 7) / 2}" fill="${cor}" fill-opacity=".32"/>
    <rect x="2.5" y="${9 + corpo * 0.22}" width="${l - 5}" height="${corpo * 0.3}" fill="#fff"/>
    <line x1="4" x2="${l - 4}" y1="${9 + corpo * 0.3}" y2="${9 + corpo * 0.3}" stroke="#CFC5B0" stroke-width=".8"/>
  </svg>`;
}

// Código de barras visual (decorativo) a partir do protocolo.
function codigoBarras(texto, largura = 120, altura = 26) {
  let x = 0, barras = "", semente = 0;
  for (const c of texto) semente = (semente * 31 + c.charCodeAt(0)) % 9973;
  while (x < largura) {
    semente = (semente * 7919 + 17) % 9973;
    const w = 1 + (semente % 3);
    if (semente % 2) barras += `<rect x="${x}" width="${w}" height="${altura}"/>`;
    x += w + 1;
  }
  return `<svg class="codigo-barras" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" fill="#10201F" aria-hidden="true">${barras}</svg>`;
}

const ICONES = {
  painel: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 4v3h6V4z"/>',
  pacientes: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.6.8 2.7 2.6 3 5.2"/>',
  atendimentos: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  conferencia: '<path d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  setores: '<path d="M9 3v6l-5 9a2 2 0 0 0 1.8 3h12.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M8 3h8M6.5 15h11"/>',
  biblioteca: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6"/>',
  estagio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  busca: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  voltar: '<path d="m15 5-7 7 7 7"/>',
  imprimir: '<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7"/>',
  sair: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  seta: '<path d="m9 5 7 7-7 7"/>',
};

function icone(nome, tamanho = 22) {
  return `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nome] || ""}</svg>`;
}

function dataHora(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " +
         d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function data(iso) {
  return iso ? new Date(String(iso).length === 10 ? iso + "T12:00" : iso).toLocaleDateString("pt-BR") : "—";
}

function quandoFoi(iso) {
  const minutos = Math.round((Date.now() - new Date(iso)) / 60000);
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;
  if (minutos < 1440) return `há ${Math.round(minutos / 60)} h`;
  return dataHora(iso);
}

function iniciais(nome) {
  const partes = String(nome || "?").trim().split(/\s+/);
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}
