/* ============================================================
   FÓLIO · CENTRAL DO ESCRITÓRIO · painel
   O servidor entrega os dados crus em /api/dados; os numeros
   de cada tela sao calculados aqui, entao filtro e acao
   respondem na hora, sem nova consulta.
   ============================================================ */

const estado = {
  eu: null,
  dados: null,
  cliente: new Map(),
  usuario: new Map(),
  filtros: {
    visao: { periodo: "30", responsavel: "", regime: "" },
    obrigacoes: { competencia: "", setor: "", situacao: "abertas", responsavel: "", busca: "" },
    documentos: { aba: "REVISAR", busca: "" },
    clientes: { regime: "", responsavel: "", busca: "" },
    equipe: { periodo: "30" },
  },
  limite: 120,
};

const PAGINAS = [
  { id: "visao", nome: "Visão do escritório", icone: "visao" },
  { id: "obrigacoes", nome: "Obrigações", icone: "calendario" },
  { id: "documentos", nome: "Documentos", icone: "documento" },
  { id: "clientes", nome: "Clientes", icone: "predio" },
  { id: "equipe", nome: "Equipe", icone: "equipe" },
  { id: "robos", nome: "Robôs", icone: "robo" },
];

const ROBOS = {
  leitor_documentos: { nome: "Leitor de documentos", ia: true },
  rotina_diaria: { nome: "Rotina diária", ia: false },
};

const TIPO_DOC = {
  NFE: "Nota fiscal de produto", NFSE: "Nota fiscal de serviço", BOLETO: "Boleto", EXTRATO: "Extrato bancário",
  RECIBO: "Recibo", GUIA: "Guia de imposto", HOLERITE: "Holerite", CONTRATO: "Contrato", OUTRO: "Outro",
};

const REGIME = { MEI: "MEI", SIMPLES: "Simples Nacional", PRESUMIDO: "Lucro Presumido", REAL: "Lucro Real" };
const SETOR = { FISCAL: "Fiscal", CONTABIL: "Contábil", PESSOAL: "Departamento pessoal", DIRETORIA: "Diretoria" };
const PERFIL = { SOCIO: "Sócio-diretor", CONTADOR: "Contador", ASSISTENTE: "Assistente" };
const CUSTO_HORA = 48;

const conteudo = document.getElementById("conteudo");
const ehSocio = () => estado.eu?.perfil === "SOCIO";

/* ------------------------------------------------------------
   INICIO
   ------------------------------------------------------------ */

async function iniciar() {
  try {
    estado.eu = await api("/api/eu");
  } catch {
    return;
  }
  await carregar();
  montarCabeca();
  window.addEventListener("hashchange", desenhar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharGaveta(); });
  desenhar();
  setInterval(atualizarRelogio, 1000);
  setInterval(async () => { await carregar(); desenhar(); }, 60 * 60 * 1000);
}

async function carregar() {
  const dados = await api("/api/dados");
  estado.dados = dados;
  estado.cliente = new Map(dados.clientes.map((c) => [c.id, c]));
  estado.usuario = new Map(dados.usuarios.map((u) => [u.id, u]));
  estado.hoje = String(dados.hoje).slice(0, 10);
}

function paginaAtual() {
  const id = location.hash.replace("#/", "");
  return PAGINAS.find((p) => p.id === id) || PAGINAS[0];
}

function fecharGaveta() {
  document.getElementById("gaveta").classList.remove("aberta");
  document.getElementById("gaveta").setAttribute("aria-hidden", "true");
  document.getElementById("veu").classList.remove("aberto");
}

function desenhar() {
  const pagina = paginaAtual();
  fecharGaveta();
  document.querySelectorAll(".menu a").forEach((a) => a.classList.toggle("ativo", a.dataset.id === pagina.id));
  atualizarContadores();
  ({ visao: telaVisao, obrigacoes: telaObrigacoes, documentos: telaDocumentos, clientes: telaClientes, equipe: telaEquipe, robos: telaRobos })[pagina.id]();
}

/* ------------------------------------------------------------
   MOLDURA: LATERAL E TOPO
   ------------------------------------------------------------ */

function montarCabeca() {
  document.getElementById("cabeca").innerHTML = `
    <div class="topo-app"><div class="pagina">
      <a href="#/visao" aria-label="Início">${marca()}</a>
      <form class="busca-topo" id="busca-topo" role="search">
        <input type="search" placeholder="Buscar empresa ou CNPJ" aria-label="Buscar empresa">
        <button type="submit" aria-label="Buscar">${icone("busca", 15)}</button>
      </form>
      <div class="topo-direita">
        <span class="topo-status" id="topo-status"></span>
        <span class="topo-data" id="data-topo"></span>
        <span class="relogio" id="relogio"></span>
        <button class="botao-icone" id="tema" aria-label="Trocar tema"></button>
        <div class="usuario">
          <div class="avatar">${iniciais(estado.eu.nome)}</div>
          <div class="usuario-texto"><div class="usuario-nome">${esc(estado.eu.nome)}</div><div class="usuario-papel">${PERFIL[estado.eu.perfil]}</div></div>
        </div>
        <button class="sair" id="sair" aria-label="Sair">${icone("sair", 18)}</button>
      </div>
    </div></div>
    <div class="navegacao"><div class="pagina">
      <nav class="menu">
        ${PAGINAS.map((p) => `<a href="#/${p.id}" data-id="${p.id}">${icone(p.icone, 16)}<span>${p.nome}</span><b class="contador" data-contador="${p.id}" hidden></b></a>`).join("")}
      </nav>
    </div></div>`;

  document.getElementById("tema").onclick = () => {
    aplicarTema(document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro");
    iconeTema();
  };
  document.getElementById("sair").onclick = async () => {
    await api("/api/auth/sair", { method: "POST" });
    location.href = PAGINA.entrar;
  };
  document.getElementById("busca-topo").onsubmit = (e) => {
    e.preventDefault();
    estado.filtros.clientes.busca = e.target.querySelector("input").value;
    location.hash = "#/clientes";
    desenhar();
  };
  iconeTema();
  atualizarStatus();
  atualizarRelogio();
}

function atualizarStatus() {
  const ultima = estado.dados.execucoes[0];
  const erro = ultima?.status === "ERRO";
  document.getElementById("topo-status").innerHTML =
    `<span class="ponto ${erro ? "erro" : "vivo"}"></span>${erro ? "Robô com erro" : "Robôs ativos"}${ultima ? ` · ${horaMin(ultima.inicio)}` : ""}`;
}

function atualizarContadores() {
  const contagens = {
    obrigacoes: estado.dados.obrigacoes.filter((o) => situacao(o).codigo === "ATRASADA").length,
    documentos: estado.dados.documentos.filter((d) => d.status === "REVISAR").length,
  };
  document.querySelectorAll("[data-contador]").forEach((b) => {
    const n = contagens[b.dataset.contador];
    b.hidden = !n;
    b.textContent = n || "";
  });
}

function iconeTema() {
  document.getElementById("tema").innerHTML = icone(document.documentElement.dataset.tema === "escuro" ? "sol" : "lua", 18);
}

function atualizarRelogio() {
  const agora = new Date();
  const relogio = document.getElementById("relogio");
  if (!relogio) return;
  relogio.textContent = agora.toLocaleTimeString("pt-BR");
  const data = agora.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  document.getElementById("data-topo").textContent = data.charAt(0).toUpperCase() + data.slice(1);
}

/* ------------------------------------------------------------
   REGRAS DE NEGOCIO NO NAVEGADOR
   ------------------------------------------------------------ */

function situacao(o) {
  if (o.status === "ENTREGUE") {
    const atraso = diasEntre(o.vencimento, isoDia(new Date(o.entregue_em)));
    return atraso > 0
      ? { codigo: "COM_ATRASO", texto: `Entregue ${atraso}d depois`, classe: "alerta" }
      : { codigo: "NO_PRAZO", texto: "Entregue no prazo", classe: "ok" };
  }
  const faltam = diasEntre(estado.hoje, o.vencimento);
  if (faltam < 0) return { codigo: "ATRASADA", texto: `Atrasada ${-faltam}d`, classe: "perigo" };
  if (faltam === 0) return { codigo: "HOJE", texto: "Vence hoje", classe: "alerta" };
  return { codigo: "A_VENCER", texto: `Vence em ${faltam}d`, classe: faltam <= 3 ? "alerta" : "" };
}

/* Quem responde pela obrigacao: quem entregou ou, se aberta, alguem do setor que cuida do cliente */
function responsavel(o) {
  if (o.entregue_por) return o.entregue_por;
  const cliente = estado.cliente.get(o.cliente_id);
  const dono = estado.usuario.get(cliente?.responsavel_id);
  if (!dono || dono.setor === o.setor || o.setor === "FISCAL") return cliente?.responsavel_id;
  const doSetor = estado.dados.usuarios.filter((u) => u.perfil === "CONTADOR" && u.setor === o.setor);
  return doSetor.length ? doSetor[o.cliente_id % doSetor.length].id : cliente?.responsavel_id;
}

function intervalo(periodo) {
  const hoje = diaISO(estado.hoje);
  const fim = isoDia(somarDias(hoje, 1));
  if (periodo === "mes") return [isoDia(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim];
  return [isoDia(somarDias(hoje, -Number(periodo) + 1)), fim];
}

function intervaloAnterior(periodo) {
  const [inicio, fim] = intervalo(periodo);
  const dias = diasEntre(inicio, fim);
  return [isoDia(somarDias(diaISO(inicio), -dias)), inicio];
}

const dentro = (iso, [inicio, fim]) => { const d = String(iso).slice(0, 10); return d >= inicio && d < fim; };
const diaLocal = (iso) => isoDia(new Date(iso));

function clientesFiltrados(f) {
  return estado.dados.clientes.filter((c) => (!f.responsavel || c.responsavel_id === Number(f.responsavel)) && (!f.regime || c.regime === f.regime));
}

function taxaPrazo(obrigacoes, faixa) {
  const vencidas = obrigacoes.filter((o) => dentro(o.vencimento, faixa) && o.vencimento < estado.hoje);
  const noPrazo = vencidas.filter((o) => situacao(o).codigo === "NO_PRAZO").length;
  return { total: vencidas.length, noPrazo, taxa: vencidas.length ? noPrazo / vencidas.length : 0 };
}

function honorariosAbertos(clienteIds) {
  return estado.dados.honorarios.filter((h) => !h.pago_em && h.vencimento < estado.hoje && (!clienteIds || clienteIds.has(h.cliente_id)));
}

/* ------------------------------------------------------------
   PECAS DE TELA
   ------------------------------------------------------------ */

function dica(texto) {
  return `<span class="info" tabindex="0" data-dica="${esc(texto)}">${icone("info", 14)}</span>`;
}

function kpi({ rotulo, icone: ic, valor, detalhe, dica: textoDica, classe = "", serie }) {
  const cor = classe.includes("perigo") ? "var(--perigo)" : "var(--norte)";
  return `
    <div class="kpi ${classe}">
      <span class="kpi-icone">${icone(ic, 20)}</span>
      <div class="kpi-rotulo"><span>${rotulo}</span>${textoDica ? dica(textoDica) : ""}</div>
      <div class="kpi-valor">${valor}</div>
      <div class="kpi-detalhe">${detalhe || ""}</div>
      ${serie ? `<div class="kpi-linha">${sparkline(serie, cor)}</div>` : ""}
    </div>`;
}

/* Serie dos ultimos N dias para a linha dentro do cartao */
function seriePorDia(itens, campoData, dias = 14, peso = () => 1) {
  const fim = diaISO(estado.hoje);
  return Array.from({ length: dias }, (_, i) => {
    const dia = isoDia(somarDias(fim, i - dias + 1));
    return itens.filter((x) => x[campoData] && diaLocal(x[campoData]) === dia).reduce((s, x) => s + peso(x), 0);
  });
}

function taxaPorSemana(obrigacoes, semanas = 8) {
  const fim = diaISO(estado.hoje);
  return Array.from({ length: semanas }, (_, i) => {
    const faixa = [isoDia(somarDias(fim, (i - semanas) * 7 + 1)), isoDia(somarDias(fim, (i - semanas + 1) * 7 + 1))];
    const entregues = obrigacoes.filter((o) => o.entregue_em && dentro(diaLocal(o.entregue_em), faixa));
    return entregues.length ? entregues.filter((o) => situacao(o).codigo === "NO_PRAZO").length / entregues.length : 1;
  });
}

function tendencia(atual, anterior, sufixo = "p.p.") {
  if (anterior === null || anterior === undefined) return "";
  const diferenca = Math.round((atual - anterior) * 100);
  if (!diferenca) return `<span class="tendencia">= período anterior</span>`;
  const sobe = diferenca > 0;
  return `<span class="tendencia ${sobe ? "sobe" : "desce"}">${icone(sobe ? "sobe" : "desce", 13)}${Math.abs(diferenca)} ${sufixo}</span>`;
}

function seletor(id, rotulo, opcoes, valor, textoDica) {
  return `
    <div class="filtro">
      <label for="f-${id}">${rotulo} ${textoDica ? dica(textoDica) : ""}</label>
      <select id="f-${id}" data-filtro="${id}">
        ${opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(valor) ? "selected" : ""}>${esc(t)}</option>`).join("")}
      </select>
    </div>`;
}

function busca(valor, texto = "Empresa ou CNPJ") {
  return `<div class="filtro"><label for="f-busca">Buscar</label><input id="f-busca" data-filtro="busca" type="search" placeholder="${texto}" value="${esc(valor)}"></div>`;
}

function opcoesResponsavel(incluirAssistente = false) {
  return [["", "Todos"], ...estado.dados.usuarios
    .filter((u) => u.perfil === "CONTADOR" || (incluirAssistente && u.perfil === "ASSISTENTE"))
    .map((u) => [u.id, u.nome])];
}

function cabecalho(kicker, titulo, sub, filtros = "") {
  return `
    <div class="trilha"><div class="kicker">${kicker}</div><div class="migalha"><a href="#/visao">Fólio</a> / ${kicker}</div></div>
    <div class="cabecalho">
      <div>
        <h1>${titulo}</h1>
        <p class="sub">${sub}</p>
      </div>
      ${filtros ? `<div class="filtros">${filtros}</div>` : ""}
    </div>`;
}

function ligarFiltros(chave) {
  conteudo.querySelectorAll("[data-filtro]").forEach((campo) => {
    const evento = campo.tagName === "INPUT" ? "input" : "change";
    campo.addEventListener(evento, () => {
      estado.filtros[chave][campo.dataset.filtro] = campo.value;
      estado.limite = 120;
      if (evento === "input") {
        clearTimeout(ligarFiltros.espera);
        ligarFiltros.espera = setTimeout(() => { desenhar(); focarBusca(); }, 220);
      } else {
        desenhar();
      }
    });
  });
}

function focarBusca() {
  const campo = document.getElementById("f-busca");
  if (campo) { campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length); }
}

const nomeCliente = (id) => estado.cliente.get(id)?.nome_fantasia || "Sem cliente";
const nomeUsuario = (id) => estado.usuario.get(id)?.nome || "–";
const primeiroNome = (id) => nomeUsuario(id).split(" ")[0];

function siglaObrigacao(tipo) {
  return { "DAS-MEI": "MEI", "DAS": "DAS", "DCTFWeb": "DCTF", "EFD-Reinf": "REINF", "EFD-Contribuições": "CONT", "EFD ICMS/IPI": "ICMS",
    "Balancete": "BAL", "Conciliação bancária": "CONC", "Folha e eSocial": "FOLHA", "FGTS Digital": "FGTS" }[tipo] || tipo.slice(0, 4).toUpperCase();
}

/* ------------------------------------------------------------
   TELA 1 · VISAO DO ESCRITORIO
   ------------------------------------------------------------ */

function saudacao() {
  const hora = new Date().getHours();
  return hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
}

function telaVisao() {
  const f = estado.filtros.visao;
  const clientes = clientesFiltrados(f);
  const ids = new Set(clientes.map((c) => c.id));
  const faixa = intervalo(f.periodo);
  const anterior = intervaloAnterior(f.periodo);
  const obrigacoes = estado.dados.obrigacoes.filter((o) => ids.has(o.cliente_id));
  const documentos = estado.dados.documentos.filter((d) => !d.cliente_id || ids.has(d.cliente_id));
  const filtrado = f.responsavel || f.regime;

  const prazo = taxaPrazo(obrigacoes, faixa);
  const prazoAntes = taxaPrazo(obrigacoes, anterior);
  const atrasadas = obrigacoes.filter((o) => situacao(o).codigo === "ATRASADA");
  const proximas = obrigacoes.filter((o) => o.status === "PENDENTE" && o.vencimento >= estado.hoje && diasEntre(estado.hoje, o.vencimento) <= 7);
  const docsPeriodo = documentos.filter((d) => dentro(diaLocal(d.recebido_em), faixa));
  const docsHoje = documentos.filter((d) => diaLocal(d.recebido_em) === estado.hoje);
  const revisar = documentos.filter((d) => d.status === "REVISAR");
  const automaticos = docsPeriodo.filter((d) => Number(d.confianca) >= 0.85 && d.cliente_id).length;
  const minutos = estado.dados.execucoes.filter((e) => dentro(diaLocal(e.inicio), faixa)).reduce((s, e) => s + Number(e.minutos_poupados), 0);
  const horas = filtrado ? minutos / 60 * (clientes.length / estado.dados.clientes.length) : minutos / 60;
  const receita = clientes.reduce((s, c) => s + Number(c.honorario || 0), 0);
  const abertos = honorariosAbertos(ids);

  const periodos = [["30", "Últimos 30 dias"], ["90", "Últimos 90 dias"], ["mes", "Este mês"]];
  const semanas = semanasEntregas(obrigacoes);
  const dias = Array.from({ length: 14 }, (_, i) => isoDia(somarDias(diaISO(estado.hoje), i - 13)));
  const porDia = (filtro) => dias.map((dia) => documentos.filter((d) => diaLocal(d.recebido_em) === dia && filtro(d)).length);
  const primeiro = estado.eu.nome.split(" ")[0];

  conteudo.innerHTML = cabecalho(
    ehSocio() ? "Visão do sócio" : "Visão do escritório",
    `${saudacao()}, <b>${esc(primeiro)}</b>!`,
    `Até ${dataLonga(estado.hoje)}: ${inteiro(atrasadas.length)} obrigações atrasadas, ${inteiro(proximas.length)} vencem nos próximos 7 dias e ${inteiro(revisar.length)} documentos esperam revisão.`,
    seletor("periodo", "Período", periodos, f.periodo, "Vale para entregas no prazo, documentos e horas economizadas.") +
    seletor("responsavel", "Responsável", opcoesResponsavel(), f.responsavel) +
    seletor("regime", "Regime", [["", "Todos"], ...Object.entries(REGIME)], f.regime),
  ) + `
    <div class="grade duas" style="margin-top:0">
      <section class="painel heroi">
        <div class="painel-topo">
          <div>
            <div class="heroi-numero">${Math.round(prazo.taxa * 100)}<small>%</small></div>
            <div class="heroi-rotulo">Entregas no prazo ${dica("Guias e declarações que venceram no período e foram entregues até o dia do vencimento.")}</div>
          </div>
          <div class="legenda"><span><i style="background:var(--norte)"></i>% no prazo, 4 semanas</span></div>
        </div>
        <p class="heroi-texto">${inteiro(prazo.noPrazo)} de ${inteiro(prazo.total)} guias e declarações vencidas no período saíram até o dia do vencimento. ${comparacao(prazo.taxa, prazoAntes.total ? prazoAntes.taxa : null)}</p>
        <a class="botao contorno pequeno" href="#/obrigacoes">Ver obrigações ${icone("seta", 13)}</a>
        <div class="heroi-grafico">${graficoArea({
          rotulos: semanas.rotulos,
          series: [{ nome: "% no prazo", cor: "var(--norte)", valores: taxaMovel(semanas), opacidade: 0.22 }],
          altura: 170, minimo: 70, sufixo: "%",
        })}</div>
      </section>

      <section class="painel heroi">
        <div class="painel-topo">
          <div>
            <div class="heroi-numero">${inteiro(docsPeriodo.length)}</div>
            <div class="heroi-rotulo">Documentos lidos pela IA ${dica("Arquivos que chegaram por e-mail, pasta ou envio e foram lidos e classificados pelo robô.")}</div>
          </div>
        </div>
        <p class="heroi-texto">${inteiro(docsHoje.length)} chegaram hoje. ${pct(automaticos / (docsPeriodo.length || 1))} entraram prontos, sem ninguém digitar. ${inteiro(revisar.length)} esperam revisão.</p>
        <a class="botao contorno pequeno" href="#/documentos">Abrir a fila ${icone("seta", 13)}</a>
        <div class="heroi-grafico" style="padding:0 22px 8px">${graficoColunas({
          rotulos: dias.map(dataCurta),
          series: [
            { nome: "Prontos pela IA", cor: "var(--norte)", valores: porDia((d) => Number(d.confianca) >= 0.85 && d.cliente_id) },
            { nome: "Revisão", cor: "var(--azul)", valores: porDia((d) => !(Number(d.confianca) >= 0.85 && d.cliente_id)) },
          ],
          altura: 230, largura: 470, semEixo: true,
        })}</div>
      </section>
    </div>

    <div class="kpis" style="margin-top:18px">
      ${kpi({ rotulo: "Atrasadas agora", icone: "alerta", classe: "perigo", valor: inteiro(atrasadas.length),
        detalhe: `em ${inteiro(new Set(atrasadas.map((o) => o.cliente_id)).size)} empresas`,
        dica: "Obrigações vencidas e ainda não entregues. Cada uma pode gerar multa para o cliente." })}
      ${kpi({ rotulo: "Vencem em 7 dias", icone: "calendario", classe: "alerta", valor: inteiro(proximas.length),
        detalhe: `${inteiro(new Set(proximas.map((o) => o.cliente_id)).size)} empresas` })}
      ${kpi({ rotulo: "Horas economizadas", icone: "ampulheta", classe: "azul", valor: `${inteiro(horas)}<small>h</small>`,
        detalhe: `≈ ${real(horas * CUSTO_HORA)} de trabalho`,
        dica: `Tempo que as tarefas dos robôs levariam na mão: 4 min por documento lido, 6 min por cobrança enviada, 2 min por obrigação agendada. Valor a R$ ${CUSTO_HORA} a hora.` })}
      ${ehSocio()
        ? kpi({ rotulo: "Honorários em aberto", icone: "moeda", classe: "roxo", valor: realCurto(abertos.reduce((s, h) => s + Number(h.valor), 0)),
            detalhe: `${inteiro(new Set(abertos.map((h) => h.cliente_id)).size)} clientes · receita ${realCurto(receita)}/mês`,
            dica: "Mensalidades do escritório vencidas e não pagas." })
        : kpi({ rotulo: "Empresas", icone: "predio", classe: "roxo", valor: inteiro(clientes.length), detalhe: "ativas no recorte" })}
    </div>

    <div class="grade"><section class="painel">${painelFluxo(docsPeriodo)}</section></div>

    <div class="grade duas">
      <section class="painel">${painelAtencao(clientes, obrigacoes)}</section>
      <section class="painel">${painelAgenda(obrigacoes)}</section>
    </div>

    <div class="grade duas">
      <section class="painel">${painelSemanas(semanas)}</section>
      <section class="painel">${painelRegimes(clientes)}</section>
    </div>`;

  ligarFiltros("visao");
  conteudo.querySelectorAll("[data-cliente]").forEach((linha) => linha.addEventListener("click", () => abrirCliente(Number(linha.dataset.cliente))));
}

function comparacao(atual, anterior) {
  if (anterior === null) return "";
  const diferenca = Math.round((atual - anterior) * 100);
  if (!diferenca) return "Igual ao período anterior.";
  return `${tendencia(atual, anterior)} em relação ao período anterior.`;
}

/* Percentual no prazo das ultimas 4 semanas, semana a semana (suaviza o calendario fiscal) */
function taxaMovel(semanas) {
  return semanas.noPrazo.map((_, i) => {
    const ini = Math.max(0, i - 3);
    const prazo = semanas.noPrazo.slice(ini, i + 1).reduce((a, b) => a + b, 0);
    const total = prazo + semanas.comAtraso.slice(ini, i + 1).reduce((a, b) => a + b, 0);
    return total ? Math.round((prazo / total) * 100) : 100;
  });
}

function semanasEntregas(obrigacoes) {
  const hoje = diaISO(estado.hoje);
  const segunda = somarDias(hoje, -((hoje.getDay() + 6) % 7));
  const inicios = Array.from({ length: 12 }, (_, i) => somarDias(segunda, (i - 11) * 7));
  const noPrazo = [];
  const comAtraso = [];
  inicios.forEach((inicio) => {
    const faixa = [isoDia(inicio), isoDia(somarDias(inicio, 7))];
    const entregues = obrigacoes.filter((o) => o.entregue_em && dentro(diaLocal(o.entregue_em), faixa));
    noPrazo.push(entregues.filter((o) => situacao(o).codigo === "NO_PRAZO").length);
    comAtraso.push(entregues.filter((o) => situacao(o).codigo === "COM_ATRASO").length);
  });
  return { rotulos: inicios.map((d) => dataCurta(isoDia(d))), noPrazo, comAtraso };
}

function painelFluxo(docs) {
  const total = docs.length || 1;
  const automaticos = docs.filter((d) => Number(d.confianca) >= 0.85 && d.cliente_id).length;
  const conferidos = docs.filter((d) => d.status === "CONFERIDO").length;
  const fila = docs.filter((d) => d.status === "REVISAR").length;
  const etapas = [
    { valor: docs.length, nome: "Chegaram dos clientes", pct: "100%", barra: 1 },
    { valor: automaticos, nome: "Lidos sem digitar nada", pct: `${pct(automaticos / total)} dos recebidos`, barra: automaticos / total },
    { valor: conferidos, nome: "Conferidos pela equipe", pct: `${pct(conferidos / total)} dos recebidos`, barra: conferidos / total },
    { valor: fila, nome: "Esperando revisão", pct: fila ? "abra a tela Documentos" : "fila zerada", barra: fila / total, alerta: fila > 0 },
  ];
  return `
    <div class="painel-topo" style="margin-bottom:18px"><div>
      <h2>Do documento ao lançamento ${dica("Caminho de cada arquivo enviado pelos clientes: o robô lê, a IA preenche os campos e a equipe só confere.")}</h2>
      <p class="painel-sub">O que os clientes mandaram no período e onde cada arquivo está agora.</p>
    </div></div>
    <div class="fluxo">
      ${etapas.map((e) => `
        <div class="etapa ${e.alerta ? "alerta" : ""}">
          <div class="etapa-valor">${inteiro(e.valor)}</div>
          <div class="etapa-nome">${e.nome}</div>
          <div class="etapa-pct">${e.pct}</div>
          <div class="barra-etapa"><i style="width:${Math.max(2, e.barra * 100)}%"></i></div>
        </div>`).join("")}
    </div>`;
}

function painelSemanas(semanas) {
  return `
    <div class="painel-topo">
      <div>
        <h2>Entregas por semana</h2>
        <p class="painel-sub">Últimas 12 semanas. A linha é o percentual no prazo.</p>
      </div>
      <div class="legenda">
        <span><i style="background:var(--serie-1)"></i>No prazo</span>
        <span><i style="background:var(--agulha)"></i>Com atraso</span>
      </div>
    </div>
    ${graficoColunas({
      rotulos: semanas.rotulos,
      series: [
        { nome: "No prazo", cor: "var(--serie-1)", valores: semanas.noPrazo },
        { nome: "Com atraso", cor: "var(--agulha)", valores: semanas.comAtraso },
      ],
      linha: { valores: semanas.noPrazo.map((n, i) => (n + semanas.comAtraso[i] >= 8 ? n / (n + semanas.comAtraso[i]) : null)), cor: "var(--azul)" },
      altura: 260,
    })}`;
}

function painelAgenda(obrigacoes) {
  const abertas = obrigacoes.filter((o) => o.status === "PENDENTE" && o.vencimento >= estado.hoje);
  const porDia = new Map();
  abertas.forEach((o) => { if (!porDia.has(o.vencimento)) porDia.set(o.vencimento, []); porDia.get(o.vencimento).push(o); });
  const dias = [...porDia.keys()].sort().slice(0, 6);

  return `
    <div class="painel-topo"><div>
      <h2>Próximos vencimentos</h2>
      <p class="painel-sub">O que ainda falta entregar, dia a dia.</p>
    </div></div>
    <div class="linha-tempo">
      ${dias.length ? dias.map((dia) => {
        const lista = porDia.get(dia);
        const tipos = {};
        lista.forEach((o) => { tipos[o.tipo] = (tipos[o.tipo] || 0) + 1; });
        const d = diaISO(dia);
        const faltam = diasEntre(estado.hoje, dia);
        const cor = faltam === 0 ? "perigo" : faltam <= 3 ? "alerta" : faltam <= 7 ? "" : "azul";
        return `
          <div class="evento">
            <span class="evento-icone ${cor}">${d.getDate()}</span>
            <div>
              <div class="evento-titulo">${SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}${faltam === 0 ? " · hoje" : ` · em ${faltam} dia${faltam > 1 ? "s" : ""}`}</div>
              <div class="agenda-tipos">${Object.entries(tipos).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t, n]) => `<span class="etiqueta caixa">${esc(t)} <b>${n}</b></span>`).join("")}</div>
            </div>
            <div class="evento-tempo"><b>${inteiro(lista.length)}</b>em aberto</div>
          </div>`;
      }).join("") : `<div class="vazio">Nada em aberto nos próximos dias.</div>`}
    </div>
    <div class="painel-rodape"><a href="#/obrigacoes">Ver todas as obrigações ${icone("seta", 12)}</a></div>`;
}

function motivosAtencao(cliente, obrigacoes) {
  const motivos = [];
  let pontos = 0;
  const atrasadas = obrigacoes.filter((o) => o.cliente_id === cliente.id && situacao(o).codigo === "ATRASADA").length;
  if (atrasadas) { motivos.push(["perigo", `${atrasadas} atrasada${atrasadas > 1 ? "s" : ""}`]); pontos += atrasadas * 3; }
  const pendencias = estado.dados.pendencias.filter((p) => p.cliente_id === cliente.id && !p.resolvida_em);
  if (pendencias.length) { motivos.push(["alerta", `${pendencias.length} doc. pendente${pendencias.length > 1 ? "s" : ""}`]); pontos += pendencias.length; }
  if (cliente.certificado_vence) {
    const dias = diasEntre(estado.hoje, cliente.certificado_vence);
    if (dias < 0) { motivos.push(["perigo", "certificado vencido"]); pontos += 4; }
    else if (dias <= 30) { motivos.push(["alerta", `certificado em ${dias}d`]); pontos += dias <= 15 ? 2 : 1; }
  }
  const devendo = honorariosAbertos(new Set([cliente.id])).length;
  if (devendo) { motivos.push(["perigo", `${devendo} mensalidade${devendo > 1 ? "s" : ""} em aberto`]); pontos += devendo * 2; }
  return { motivos, pontos };
}

function painelAtencao(clientes, obrigacoes) {
  const lista = clientes.map((c) => ({ c, ...motivosAtencao(c, obrigacoes) })).filter((x) => x.pontos > 0).sort((a, b) => b.pontos - a.pontos).slice(0, 7);
  return `
    <div class="painel-topo"><div>
      <h2>Empresas que pedem atenção ${dica("Pontuação: obrigação atrasada vale 3, mensalidade em aberto 2, certificado vencendo 1 a 4 e documento pendente 1.")}</h2>
      <p class="painel-sub">Juntamos atrasos, documentos pendentes, certificado digital e mensalidade.</p>
    </div></div>
    <div class="tabela-caixa"><table class="tabela">
      <thead><tr><th>Empresa</th><th class="esconde-celular">Responsável</th><th>Por quê</th></tr></thead>
      <tbody>
        ${lista.length ? lista.map(({ c, motivos }) => `
          <tr class="clicavel" data-cliente="${c.id}">
            <td><div class="empresa com-avatar"><span class="avatar pequeno c${c.id % 5}">${iniciais(c.nome_fantasia)}</span><div><b>${esc(c.nome_fantasia)}</b><small>${REGIME[c.regime]}</small></div></div></td>
            <td class="esconde-celular">${esc(primeiroNome(c.responsavel_id))}</td>
            <td><div class="agenda-tipos" style="margin:0;flex-direction:column;gap:3px">${motivos.map(([classe, texto]) => `<span class="etiqueta ${classe}">${texto}</span>`).join("")}</div></td>
          </tr>`).join("") : `<tr><td colspan="3" class="vazio">Nenhuma empresa com alerta.</td></tr>`}
      </tbody>
    </table></div>`;
}

function painelRegimes(clientes) {
  const grupos = Object.keys(REGIME).map((regime) => {
    const lista = clientes.filter((c) => c.regime === regime);
    return { regime, qtd: lista.length, receita: lista.reduce((s, c) => s + Number(c.honorario || 0), 0) };
  }).filter((g) => g.qtd);
  const maior = Math.max(...grupos.map((g) => (ehSocio() ? g.receita : g.qtd)), 1);

  return `
    <div class="painel-topo"><div>
      <h2>Carteira por regime</h2>
      <p class="painel-sub">${ehSocio() ? "Quanto cada regime representa no faturamento mensal." : "Quantas empresas em cada regime."}</p>
    </div></div>
    <div class="ranking">
      ${grupos.map((g) => `
        <div class="ranking-item">
          <div class="ranking-nome">${REGIME[g.regime]}<small>${g.qtd} empresas</small></div>
          <div class="trilho"><i style="width:${((ehSocio() ? g.receita : g.qtd) / maior) * 100}%"></i></div>
          <div class="ranking-valor">${ehSocio() ? realCurto(g.receita) : g.qtd}<small>${ehSocio() ? "por mês" : "empresas"}</small></div>
        </div>`).join("")}
    </div>
    <div class="painel-rodape"><a href="#/clientes">Ver todas as empresas ${icone("seta", 12)}</a></div>`;
}

/* ------------------------------------------------------------
   TELA 2 · OBRIGACOES
   ------------------------------------------------------------ */

function telaObrigacoes() {
  const f = estado.filtros.obrigacoes;
  const competencias = [...new Set(estado.dados.obrigacoes.map((o) => String(o.competencia).slice(0, 10)))].sort().reverse();
  if (!f.competencia) f.competencia = competencias[0];

  const termo = f.busca.trim().toLowerCase();
  const daCompetencia = estado.dados.obrigacoes.filter((o) => f.competencia === "todas" || String(o.competencia).slice(0, 10) === f.competencia);
  const base = daCompetencia.filter((o) => {
    const cliente = estado.cliente.get(o.cliente_id);
    if (f.setor && o.setor !== f.setor) return false;
    if (f.responsavel && responsavel(o) !== Number(f.responsavel)) return false;
    if (termo && !(`${cliente.razao_social} ${cliente.cnpj} ${o.tipo}`.toLowerCase().includes(termo))) return false;
    return true;
  });
  const lista = base.filter((o) => {
    const codigo = situacao(o).codigo;
    return { abertas: o.status === "PENDENTE", atrasadas: codigo === "ATRASADA", entregues: o.status === "ENTREGUE", todas: true }[f.situacao];
  });
  const ordem = { ATRASADA: 0, HOJE: 1, A_VENCER: 2, COM_ATRASO: 3, NO_PRAZO: 4 };
  lista.sort((a, b) => ordem[situacao(a).codigo] - ordem[situacao(b).codigo] || a.vencimento.localeCompare(b.vencimento));

  const conta = (codigo) => base.filter((o) => situacao(o).codigo === codigo).length;
  const entregues = conta("NO_PRAZO") + conta("COM_ATRASO");

  conteudo.innerHTML = cabecalho(
    "Obrigações",
    "Guias e declarações",
    "Gerado todo dia às 6h pelo robô da rotina diária, conforme o regime de cada empresa.",
    seletor("competencia", "Competência", [...competencias.map((c) => [c, competenciaNome(c)]), ["todas", "Todas"]], f.competencia) +
    seletor("setor", "Setor", [["", "Todos"], ["FISCAL", "Fiscal"], ["CONTABIL", "Contábil"], ["PESSOAL", "Pessoal"]], f.setor) +
    seletor("situacao", "Situação", [["abertas", "Em aberto"], ["atrasadas", "Atrasadas"], ["entregues", "Entregues"], ["todas", "Todas"]], f.situacao) +
    seletor("responsavel", "Responsável", opcoesResponsavel(), f.responsavel) +
    busca(f.busca, "Empresa, CNPJ ou guia"),
  ) + `
    <div class="kpis">
      ${kpi({ rotulo: "Na competência", icone: "calendario", valor: inteiro(base.length), detalhe: `${inteiro(new Set(base.map((o) => o.cliente_id)).size)} empresas` })}
      ${kpi({ rotulo: "Entregues", icone: "ok", classe: "ok", valor: inteiro(entregues), detalhe: `${pct(entregues / (base.length || 1))} do total · ${inteiro(conta("COM_ATRASO"))} com atraso` })}
      ${kpi({ rotulo: "Em aberto no prazo", icone: "relogio", valor: inteiro(conta("A_VENCER") + conta("HOJE")), detalhe: `${inteiro(conta("HOJE"))} vencem hoje` })}
      ${kpi({ rotulo: "Atrasadas", icone: "alerta", classe: conta("ATRASADA") ? "perigo" : "ok", valor: inteiro(conta("ATRASADA")), detalhe: "vencidas e não entregues" })}
    </div>
    <section class="painel" style="margin-top:16px">
      <div class="tabela-caixa"><table class="tabela">
        <thead><tr><th>Empresa</th><th>Obrigação</th><th class="esconde-celular">Competência</th><th class="esconde-celular">Vencimento</th><th class="esconde-celular">Responsável</th><th>Situação</th><th></th></tr></thead>
        <tbody>
          ${lista.slice(0, estado.limite).map((o) => {
            const c = estado.cliente.get(o.cliente_id);
            const s = situacao(o);
            return `
              <tr>
                <td class="empresa"><b>${esc(c.nome_fantasia)}</b><small>${REGIME[c.regime]}</small></td>
                <td><span class="sigla">${siglaObrigacao(o.tipo)}</span> <span class="esconde-celular">${esc(o.tipo)}</span></td>
                <td class="esconde-celular">${competenciaNome(o.competencia)}</td>
                <td class="num esconde-celular">${dataCurta(o.vencimento)}</td>
                <td class="esconde-celular">${esc(primeiroNome(responsavel(o)))}</td>
                <td><span class="etiqueta ${s.classe}">${s.texto}</span></td>
                <td class="num">${o.status === "PENDENTE" ? `<button class="botao pequeno" data-entregar="${o.id}">${icone("ok", 15)}<span class="esconde-celular">Entregue</span></button>` : ""}</td>
              </tr>`;
          }).join("") || `<tr><td colspan="7" class="vazio">Nada encontrado com esses filtros.</td></tr>`}
        </tbody>
      </table></div>
      ${lista.length > estado.limite ? `<div style="text-align:center;margin-top:16px"><button class="botao" id="mais">Mostrar mais (${inteiro(lista.length - estado.limite)})</button></div>` : ""}
    </section>`;

  ligarFiltros("obrigacoes");
  const mais = document.getElementById("mais");
  if (mais) mais.onclick = () => { estado.limite += 200; desenhar(); };

  conteudo.querySelectorAll("[data-entregar]").forEach((botao) => botao.addEventListener("click", async () => {
    botao.disabled = true;
    try {
      const resposta = await api(`/api/obrigacoes/${botao.dataset.entregar}/entregar`, { method: "POST" });
      Object.assign(estado.dados.obrigacoes.find((o) => o.id === resposta.id), resposta);
      avisar("Obrigação marcada como entregue.");
      desenhar();
    } catch (erro) {
      avisar(erro.message);
      botao.disabled = false;
    }
  }));
}

/* ------------------------------------------------------------
   TELA 3 · DOCUMENTOS (fila da IA)
   ------------------------------------------------------------ */

function telaDocumentos() {
  const f = estado.filtros.documentos;
  const docs = estado.dados.documentos;
  const termo = f.busca.trim().toLowerCase();
  const filtrados = docs.filter((d) => (f.aba === "TODOS" || d.status === f.aba) &&
    (!termo || `${nomeCliente(d.cliente_id)} ${d.resumo} ${d.arquivo} ${TIPO_DOC[d.tipo]}`.toLowerCase().includes(termo)));

  const mes = intervalo("mes");
  const doMes = docs.filter((d) => dentro(diaLocal(d.recebido_em), mes));
  const hoje = docs.filter((d) => diaLocal(d.recebido_em) === estado.hoje);
  const automaticos = doMes.filter((d) => Number(d.confianca) >= 0.85 && d.cliente_id).length;
  const conferidos = docs.filter((d) => d.conferido_em);
  const espera = conferidos.length ? conferidos.reduce((s, d) => s + (new Date(d.conferido_em) - new Date(d.recebido_em)), 0) / conferidos.length / 36e5 : 0;

  const dias = Array.from({ length: 14 }, (_, i) => isoDia(somarDias(diaISO(estado.hoje), i - 13)));
  const porDia = (filtro) => dias.map((dia) => docs.filter((d) => diaLocal(d.recebido_em) === dia && filtro(d)).length);

  const contar = (status) => docs.filter((d) => d.status === status).length;
  const abas = [["REVISAR", "Para revisar", contar("REVISAR")], ["PRONTO", "Prontos", contar("PRONTO")], ["CONFERIDO", "Conferidos", contar("CONFERIDO")], ["TODOS", "Todos", docs.length]];

  conteudo.innerHTML = cabecalho(
    "Documentos",
    "Fila de documentos lidos pela IA",
    "O robô busca a caixa documentos@ e a pasta de entrada de hora em hora. A IA classifica, extrai os campos e acha a empresa pelo CNPJ.",
    `<div class="filtro"><label>&nbsp;</label><button class="botao primario" id="enviar">${icone("enviar", 17)}Enviar PDF para a IA</button><input type="file" id="arquivo" accept="application/pdf" hidden></div>`,
  ) + `
    <div class="kpis">
      ${kpi({ rotulo: "Chegaram hoje", icone: "caixa", valor: inteiro(hoje.length), detalhe: `${inteiro(doMes.length)} no mês` })}
      ${kpi({ rotulo: "Lidos sem digitar", icone: "ia", classe: "destaque", valor: pct(automaticos / (doMes.length || 1)), detalhe: `${inteiro(automaticos)} documentos no mês`, dica: "Confiança da IA acima de 85% e empresa encontrada pelo CNPJ: o documento entra pronto, só para conferência." })}
      ${kpi({ rotulo: "Para revisar", icone: "alerta", classe: contar("REVISAR") ? "perigo" : "ok", valor: inteiro(contar("REVISAR")), detalhe: "confiança baixa ou sem empresa" })}
      ${kpi({ rotulo: "Tempo até conferir", icone: "relogio", valor: `${espera.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}<small>h</small>`, detalhe: "média entre chegar e alguém conferir" })}
    </div>

    <div class="grade duas">
      <section class="painel">
        <div class="painel-topo"><div><h2>Chegadas nos últimos 14 dias</h2><p class="painel-sub">Prontos direto pela IA e os que precisaram de revisão.</p></div>
          <div class="legenda"><span><i style="background:var(--serie-1)"></i>Lidos sem digitar</span><span><i style="background:var(--agulha)"></i>Revisão</span></div></div>
        ${graficoColunas({
          rotulos: dias.map(dataCurta),
          series: [
            { nome: "Lidos sem digitar", cor: "var(--serie-1)", valores: porDia((d) => Number(d.confianca) >= 0.85 && d.cliente_id) },
            { nome: "Revisão", cor: "var(--agulha)", valores: porDia((d) => !(Number(d.confianca) >= 0.85 && d.cliente_id)) },
          ],
          altura: 220,
        })}
      </section>
      <section class="painel">
        <div class="painel-topo"><div><h2>O que mais chega</h2><p class="painel-sub">Tipos identificados pela IA no mês.</p></div></div>
        ${rankingTipos(doMes)}
      </section>
    </div>

    <section class="painel" style="margin-top:16px">
      <div class="painel-topo" style="flex-wrap:wrap">
        <div class="abas">${abas.map(([v, t, n]) => `<button data-aba="${v}" class="${f.aba === v ? "ativa" : ""}">${t}<b>${inteiro(n)}</b></button>`).join("")}</div>
        ${busca(f.busca, "Empresa, tipo ou arquivo").replace('<label for="f-busca">Buscar</label>', "")}
      </div>
      <div id="leitura"></div>
      <div class="tabela-caixa"><table class="tabela">
        <thead><tr><th>Documento</th><th>Empresa</th><th class="num">Valor</th><th class="esconde-celular">Confiança</th><th class="esconde-celular">Chegou</th><th>Situação</th></tr></thead>
        <tbody>
          ${filtrados.slice(0, estado.limite).map(linhaDocumento).join("") || `<tr><td colspan="6" class="vazio">${f.aba === "REVISAR" ? "Fila zerada. Nenhum documento esperando revisão." : "Nada encontrado."}</td></tr>`}
        </tbody>
      </table></div>
      ${filtrados.length > estado.limite ? `<div style="text-align:center;margin-top:16px"><button class="botao" id="mais">Mostrar mais (${inteiro(filtrados.length - estado.limite)})</button></div>` : ""}
    </section>`;

  ligarFiltros("documentos");
  conteudo.querySelectorAll("[data-aba]").forEach((b) => b.addEventListener("click", () => { f.aba = b.dataset.aba; estado.limite = 120; desenhar(); }));
  conteudo.querySelectorAll("[data-documento]").forEach((linha) => linha.addEventListener("click", () => abrirDocumento(Number(linha.dataset.documento))));
  const mais = document.getElementById("mais");
  if (mais) mais.onclick = () => { estado.limite += 200; desenhar(); };

  const arquivo = document.getElementById("arquivo");
  document.getElementById("enviar").onclick = () => arquivo.click();
  arquivo.onchange = () => arquivo.files[0] && enviarPdf(arquivo.files[0]);
}

function rankingTipos(docs) {
  const contagem = {};
  docs.forEach((d) => { contagem[d.tipo] = (contagem[d.tipo] || 0) + 1; });
  const lista = Object.entries(contagem).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maior = lista[0]?.[1] || 1;
  return `<div class="ranking">${lista.map(([tipo, n]) => `
    <div class="ranking-item">
      <div class="ranking-nome">${TIPO_DOC[tipo]}</div>
      <div class="trilho"><i style="width:${(n / maior) * 100}%"></i></div>
      <div class="ranking-valor">${inteiro(n)}<small>${pct(n / docs.length)}</small></div>
    </div>`).join("")}</div>`;
}

function barraConfianca(valor) {
  const v = Number(valor);
  const cor = v >= 0.85 ? "var(--ok)" : v >= 0.7 ? "var(--agulha)" : "var(--perigo)";
  return `<div class="confianca"><div class="trilho"><i style="width:${v * 100}%;background:${cor}"></i></div><span>${pct(v)}</span></div>`;
}

const ETIQUETA_DOC = { REVISAR: ["alerta", "Revisar"], PRONTO: ["norte", "Pronto"], CONFERIDO: ["ok", "Conferido"] };

function linhaDocumento(d) {
  const [classe, texto] = ETIQUETA_DOC[d.status];
  return `
    <tr class="clicavel" data-documento="${d.id}">
      <td class="empresa"><b>${TIPO_DOC[d.tipo]}</b><small class="esconde-celular">${esc(d.resumo)}</small></td>
      <td>${d.cliente_id ? esc(nomeCliente(d.cliente_id)) : `<span class="etiqueta perigo">Sem empresa</span>`}</td>
      <td class="num">${d.valor ? realCentavos(d.valor) : "–"}</td>
      <td class="esconde-celular">${barraConfianca(d.confianca)}</td>
      <td class="esconde-celular">${quandoFoi(d.recebido_em)}</td>
      <td><span class="etiqueta ${classe}">${texto}</span></td>
    </tr>`;
}

async function enviarPdf(arquivo) {
  const caixa = document.getElementById("leitura");
  caixa.innerHTML = `<div class="leitura"><span class="girando"></span><div><b>${esc(arquivo.name)}</b><br>A IA está lendo o documento: tipo, CNPJ, valor, vencimento e competência…</div></div>`;
  const formulario = new FormData();
  formulario.append("arquivo", arquivo);
  try {
    const documento = await api("/api/documentos/enviar", { method: "POST", body: formulario });
    estado.dados.documentos.unshift(documento);
    estado.filtros.documentos.aba = documento.status;
    desenhar();
    abrirDocumento(documento.id);
  } catch (erro) {
    caixa.innerHTML = "";
    avisar(erro.message);
  }
}

/* ------------------------------------------------------------
   GAVETA: DOCUMENTO E CLIENTE
   ------------------------------------------------------------ */

function abrirGaveta(html) {
  const gaveta = document.getElementById("gaveta");
  const veu = document.getElementById("veu");
  gaveta.innerHTML = html;
  gaveta.classList.add("aberta");
  gaveta.setAttribute("aria-hidden", "false");
  veu.classList.add("aberto");
  const fechar = fecharGaveta;
  veu.onclick = fechar;
  gaveta.querySelectorAll("[data-fechar]").forEach((b) => (b.onclick = fechar));
  return { gaveta, fechar };
}

function abrirDocumento(id) {
  const d = estado.dados.documentos.find((x) => x.id === id);
  const campos = typeof d.campos === "string" ? JSON.parse(d.campos) : d.campos || {};
  const editavel = d.status !== "CONFERIDO";
  const [classe, texto] = ETIQUETA_DOC[d.status];

  const { gaveta, fechar } = abrirGaveta(`
    <div class="gaveta-topo">
      <span class="robo-icone ia">${icone("ia", 22)}</span>
      <div style="flex:1;min-width:0">
        <span class="etiqueta ${classe}">${texto}</span>
        <h3>${TIPO_DOC[d.tipo]}</h3>
        <div class="kpi-detalhe">${esc(d.arquivo)} · chegou por ${d.origem === "EMAIL" ? "e-mail" : d.origem === "PASTA" ? "pasta" : "envio no painel"} ${quandoFoi(d.recebido_em)}</div>
      </div>
      <button class="botao-icone" data-fechar aria-label="Fechar">${icone("fechar", 18)}</button>
    </div>
    <div class="gaveta-corpo">
      <div class="bloco-ia"><b>${icone("ia", 15)} Leitura da IA · confiança ${pct(d.confianca)}</b>${esc(d.resumo)}</div>
      <dl class="campos">
        <div class="largo"><dt>Empresa</dt><dd>${editavel
          ? `<select id="g-cliente"><option value="">Escolha a empresa</option>${estado.dados.clientes.map((c) => `<option value="${c.id}" ${c.id === d.cliente_id ? "selected" : ""}>${esc(c.nome_fantasia)}</option>`).join("")}</select>`
          : esc(nomeCliente(d.cliente_id))}</dd></div>
        <div><dt>Tipo</dt><dd>${editavel
          ? `<select id="g-tipo">${Object.entries(TIPO_DOC).map(([v, t]) => `<option value="${v}" ${v === d.tipo ? "selected" : ""}>${t}</option>`).join("")}</select>`
          : TIPO_DOC[d.tipo]}</dd></div>
        <div><dt>Valor</dt><dd>${editavel ? `<input id="g-valor" inputmode="decimal" value="${d.valor ?? ""}">` : (d.valor ? realCentavos(d.valor) : "–")}</dd></div>
        <div><dt>CNPJ do emitente</dt><dd>${formatarCnpj(d.cnpj_emitente) || "–"}</dd></div>
        <div><dt>Número</dt><dd>${esc(campos.numero || "–")}</dd></div>
        <div><dt>Vencimento</dt><dd>${d.vencimento ? dataLonga(d.vencimento) : "–"}</dd></div>
        <div><dt>Competência</dt><dd>${d.competencia ? competenciaNome(d.competencia) : "–"}</dd></div>
        ${campos.fornecedor ? `<div class="largo"><dt>Fornecedor</dt><dd>${esc(campos.fornecedor)}</dd></div>` : ""}
        ${d.conferido_em ? `<div class="largo"><dt>Conferido</dt><dd>${esc(nomeUsuario(d.conferido_por))} · ${new Date(d.conferido_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</dd></div>` : ""}
      </dl>
    </div>
    ${editavel ? `<div class="gaveta-rodape"><button class="botao" data-fechar>Depois</button><button class="botao primario" id="g-conferir">${icone("ok", 16)}Confirmar e conferir</button></div>` : ""}`);

  const botao = gaveta.querySelector("#g-conferir");
  if (!botao) return;
  botao.onclick = async () => {
    const clienteId = Number(gaveta.querySelector("#g-cliente").value) || null;
    if (!clienteId) { avisar("Escolha a empresa do documento."); return; }
    const valor = parseFloat(String(gaveta.querySelector("#g-valor").value).replace(/\./g, "").replace(",", ".")) || null;
    botao.disabled = true;
    try {
      const resposta = await api(`/api/documentos/${id}/conferir`, { method: "POST", body: { cliente_id: clienteId, tipo: gaveta.querySelector("#g-tipo").value, valor } });
      Object.assign(d, resposta);
      fechar();
      avisar("Documento conferido.");
      desenhar();
    } catch (erro) {
      avisar(erro.message);
      botao.disabled = false;
    }
  };
}

function abrirCliente(id) {
  const c = estado.cliente.get(id);
  const obrigacoes = estado.dados.obrigacoes.filter((o) => o.cliente_id === id);
  const competencia = obrigacoes.map((o) => String(o.competencia).slice(0, 10)).sort().pop();
  const atuais = obrigacoes.filter((o) => String(o.competencia).slice(0, 10) === competencia).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const prazo = taxaPrazo(obrigacoes, intervalo("90"));
  const docs = estado.dados.documentos.filter((d) => d.cliente_id === id).slice(0, 5);
  const pendencias = estado.dados.pendencias.filter((p) => p.cliente_id === id && !p.resolvida_em);
  const honorarios = estado.dados.honorarios.filter((h) => h.cliente_id === id).slice(-6).reverse();
  const certificado = c.certificado_vence ? diasEntre(estado.hoje, c.certificado_vence) : null;

  abrirGaveta(`
    <div class="gaveta-topo">
      <span class="robo-icone">${icone("predio", 22)}</span>
      <div style="flex:1;min-width:0">
        <span class="etiqueta norte">${REGIME[c.regime]}</span>
        <h3>${esc(c.razao_social)}</h3>
        <div class="kpi-detalhe">CNPJ ${formatarCnpj(c.cnpj)}</div>
      </div>
      <button class="botao-icone" data-fechar aria-label="Fechar">${icone("fechar", 18)}</button>
    </div>
    <div class="gaveta-corpo">
      <div class="robo-numeros">
        <div><b>${pct(prazo.taxa)}</b><span>no prazo em 90 dias</span></div>
        <div><b>${pendencias.length}</b><span>documentos pendentes</span></div>
        <div><b>${certificado === null ? "–" : certificado < 0 ? "Vencido" : `${certificado}d`}</b><span>para o certificado vencer</span></div>
      </div>
      <dl class="campos" style="margin-top:20px">
        <div><dt>Responsável</dt><dd>${esc(nomeUsuario(c.responsavel_id))}</dd></div>
        <div><dt>Atividade</dt><dd>${{ COMERCIO: "Comércio", SERVICOS: "Serviços", INDUSTRIA: "Indústria" }[c.atividade]}</dd></div>
        <div><dt>Funcionários</dt><dd>${c.funcionarios}</dd></div>
        <div><dt>Cliente desde</dt><dd>${dataLonga(c.cliente_desde)}</dd></div>
        ${ehSocio() ? `<div><dt>Honorário</dt><dd>${real(c.honorario)}/mês</dd></div>` : ""}
        <div><dt>Certificado digital</dt><dd>${c.certificado_vence ? dataLonga(c.certificado_vence) : "–"}</dd></div>
      </dl>
      ${pendencias.length ? `<div class="mini-titulo">Documentos que faltam</div><div class="agenda-tipos">${pendencias.map((p) => `<span class="etiqueta alerta">${esc(p.descricao)} · ${p.cobrancas} cobrança${p.cobrancas === 1 ? "" : "s"}</span>`).join("")}</div>` : ""}
      <div class="mini-titulo">Obrigações de ${competencia ? competenciaNome(competencia) : "–"}</div>
      <table class="tabela"><tbody>${atuais.map((o) => { const s = situacao(o); return `<tr><td><span class="sigla">${siglaObrigacao(o.tipo)}</span> ${esc(o.tipo)}</td><td class="num">${dataCurta(o.vencimento)}</td><td class="num"><span class="etiqueta ${s.classe}">${s.texto}</span></td></tr>`; }).join("")}</tbody></table>
      <div class="mini-titulo">Últimos documentos</div>
      <table class="tabela"><tbody>${docs.map((d) => `<tr><td class="empresa"><b>${TIPO_DOC[d.tipo]}</b><small>${quandoFoi(d.recebido_em)}</small></td><td class="num">${d.valor ? realCentavos(d.valor) : "–"}</td><td class="num"><span class="etiqueta ${ETIQUETA_DOC[d.status][0]}">${ETIQUETA_DOC[d.status][1]}</span></td></tr>`).join("") || `<tr><td class="vazio">Nenhum documento recente.</td></tr>`}</tbody></table>
      ${ehSocio() && honorarios.length ? `<div class="mini-titulo">Mensalidades</div><table class="tabela"><tbody>${honorarios.map((h) => `<tr><td>${competenciaNome(h.competencia)}</td><td class="num">${real(h.valor)}</td><td class="num">${h.pago_em ? `<span class="etiqueta ok">Pago ${dataCurta(h.pago_em)}</span>` : h.vencimento < estado.hoje ? `<span class="etiqueta perigo">Em aberto</span>` : `<span class="etiqueta">Vence ${dataCurta(h.vencimento)}</span>`}</td></tr>`).join("")}</tbody></table>` : ""}
    </div>`);
}

/* ------------------------------------------------------------
   TELA 4 · CLIENTES
   ------------------------------------------------------------ */

function telaClientes() {
  const f = estado.filtros.clientes;
  const termo = f.busca.trim().toLowerCase().replace(/[./-]/g, "");
  const faixa = intervalo("90");
  const lista = clientesFiltrados(f).filter((c) => !termo || `${c.razao_social} ${c.cnpj}`.toLowerCase().includes(termo)).map((c) => {
    const obrigacoes = estado.dados.obrigacoes.filter((o) => o.cliente_id === c.id);
    const atencao = motivosAtencao(c, estado.dados.obrigacoes);
    return {
      c,
      prazo: taxaPrazo(obrigacoes, faixa),
      atrasadas: obrigacoes.filter((o) => situacao(o).codigo === "ATRASADA").length,
      pendencias: estado.dados.pendencias.filter((p) => p.cliente_id === c.id && !p.resolvida_em).length,
      certificado: c.certificado_vence ? diasEntre(estado.hoje, c.certificado_vence) : null,
      pontos: atencao.pontos,
    };
  }).sort((a, b) => b.pontos - a.pontos || a.c.nome_fantasia.localeCompare(b.c.nome_fantasia));

  const saudaveis = lista.filter((x) => x.pontos === 0).length;
  const certificados = lista.filter((x) => x.certificado !== null && x.certificado <= 30).length;

  conteudo.innerHTML = cabecalho(
    "Clientes",
    "Empresas atendidas",
    "Cada linha junta o que o escritório precisa saber da empresa. Clique para abrir a ficha.",
    seletor("regime", "Regime", [["", "Todos"], ...Object.entries(REGIME)], f.regime) +
    seletor("responsavel", "Responsável", opcoesResponsavel(), f.responsavel) +
    busca(f.busca),
  ) + `
    <div class="kpis">
      ${kpi({ rotulo: "Empresas", icone: "predio", valor: inteiro(lista.length), detalhe: ehSocio() ? `${realCurto(lista.reduce((s, x) => s + Number(x.c.honorario || 0), 0))} por mês` : "no recorte" })}
      ${kpi({ rotulo: "Sem nenhum alerta", icone: "ok", classe: "ok", valor: inteiro(saudaveis), detalhe: `${pct(saudaveis / (lista.length || 1))} da carteira` })}
      ${kpi({ rotulo: "Certificado vencendo", icone: "escudo", classe: certificados ? "perigo" : "", valor: inteiro(certificados), detalhe: "vencido ou em até 30 dias", dica: "Sem certificado digital válido não dá para entregar declarações nem emitir guias." })}
      ${kpi({ rotulo: "Documentos pendentes", icone: "caixa", valor: inteiro(lista.reduce((s, x) => s + x.pendencias, 0)), detalhe: "o robô cobra a cada 3 dias" })}
    </div>
    <section class="painel" style="margin-top:16px">
      <div class="tabela-caixa"><table class="tabela">
        <thead><tr><th>Empresa</th><th class="esconde-celular">Regime</th><th class="esconde-celular">Responsável</th><th class="num">No prazo</th><th class="num">Atrasadas</th><th class="num esconde-celular">Pendências</th><th class="esconde-celular">Certificado</th>${ehSocio() ? `<th class="num esconde-celular">Honorário</th>` : ""}</tr></thead>
        <tbody>
          ${lista.map((x) => {
            const cor = x.pontos === 0 ? "var(--ok)" : x.pontos < 4 ? "var(--agulha)" : "var(--perigo)";
            const cert = x.certificado === null ? "–" : x.certificado < 0 ? `<span class="etiqueta perigo">Vencido</span>` : x.certificado <= 30 ? `<span class="etiqueta alerta">${x.certificado} dias</span>` : dataCurta(x.c.certificado_vence);
            return `
              <tr class="clicavel" data-cliente="${x.c.id}">
                <td class="empresa"><span class="saude" style="background:${cor}"></span><b style="display:inline">${esc(x.c.nome_fantasia)}</b><small style="display:block;padding-left:17px">${formatarCnpj(x.c.cnpj)}</small></td>
                <td class="esconde-celular">${REGIME[x.c.regime]}</td>
                <td class="esconde-celular">${esc(primeiroNome(x.c.responsavel_id))}</td>
                <td class="num">${x.prazo.total ? pct(x.prazo.taxa) : "–"}</td>
                <td class="num">${x.atrasadas ? `<span class="etiqueta perigo">${x.atrasadas}</span>` : "0"}</td>
                <td class="num esconde-celular">${x.pendencias}</td>
                <td class="esconde-celular">${cert}</td>
                ${ehSocio() ? `<td class="num esconde-celular">${real(x.c.honorario)}</td>` : ""}
              </tr>`;
          }).join("") || `<tr><td colspan="8" class="vazio">Nenhuma empresa encontrada.</td></tr>`}
        </tbody>
      </table></div>
    </section>`;

  ligarFiltros("clientes");
  conteudo.querySelectorAll("[data-cliente]").forEach((linha) => linha.addEventListener("click", () => abrirCliente(Number(linha.dataset.cliente))));
}

/* ------------------------------------------------------------
   TELA 5 · EQUIPE
   ------------------------------------------------------------ */

function telaEquipe() {
  const f = estado.filtros.equipe;
  const faixa = intervalo(f.periodo);
  const pessoas = estado.dados.usuarios.filter((u) => u.perfil !== "SOCIO").map((u) => {
    const minhas = estado.dados.obrigacoes.filter((o) => responsavel(o) === u.id);
    const prazo = taxaPrazo(minhas, faixa);
    const conferidos = estado.dados.documentos.filter((d) => d.conferido_por === u.id && dentro(diaLocal(d.conferido_em), faixa));
    const horas = conferidos.length ? conferidos.reduce((s, d) => s + (new Date(d.conferido_em) - new Date(d.recebido_em)), 0) / conferidos.length / 36e5 : null;
    return {
      u, prazo, conferidos: conferidos.length, horas,
      carteira: estado.dados.clientes.filter((c) => c.responsavel_id === u.id).length,
      atrasadas: minhas.filter((o) => situacao(o).codigo === "ATRASADA").length,
      entregues: minhas.filter((o) => o.status === "ENTREGUE" && dentro(diaLocal(o.entregue_em), faixa)).length,
    };
  });
  const contadores = pessoas.filter((p) => p.u.perfil === "CONTADOR").sort((a, b) => b.prazo.taxa - a.prazo.taxa);
  const geral = taxaPrazo(estado.dados.obrigacoes, faixa);

  conteudo.innerHTML = cabecalho(
    "Equipe",
    "Produtividade da equipe",
    "Entregas, atrasos e conferência de documentos por pessoa. Serve para equilibrar a carteira, não para ranking.",
    seletor("periodo", "Período", [["30", "Últimos 30 dias"], ["90", "Últimos 90 dias"], ["mes", "Este mês"]], f.periodo),
  ) + `
    <div class="kpis">
      ${kpi({ rotulo: "Pessoas", icone: "equipe", valor: inteiro(pessoas.length), detalhe: `${contadores.length} contadores` })}
      ${kpi({ rotulo: "No prazo · escritório", icone: "escudo", classe: "destaque", valor: pct(geral.taxa), detalhe: `${inteiro(geral.noPrazo)} de ${inteiro(geral.total)} entregas` })}
      ${kpi({ rotulo: "Entregas no período", icone: "ok", valor: inteiro(pessoas.reduce((s, p) => s + p.entregues, 0)), detalhe: "guias e declarações" })}
      ${kpi({ rotulo: "Documentos conferidos", icone: "documento", valor: inteiro(pessoas.reduce((s, p) => s + p.conferidos, 0)), detalhe: "depois da leitura da IA" })}
    </div>
    <div class="grade duas">
      <section class="painel">
        <div class="painel-topo"><div><h2>Pessoa a pessoa</h2><p class="painel-sub">Carteira é o número de empresas sob responsabilidade.</p></div></div>
        <div class="tabela-caixa"><table class="tabela">
          <thead><tr><th>Pessoa</th><th class="num">Carteira</th><th class="num">Entregas</th><th class="num">No prazo</th><th class="num">Atrasadas</th><th class="num esconde-celular">Conferidos</th><th class="num esconde-celular">Tempo médio</th></tr></thead>
          <tbody>${pessoas.map((p) => `
            <tr>
              <td><div class="usuario" style="text-align:left"><div class="avatar">${iniciais(p.u.nome)}</div><div class="empresa"><b>${esc(p.u.nome)}</b><small>${p.u.perfil === "ASSISTENTE" ? "Assistente" : SETOR[p.u.setor]}</small></div></div></td>
              <td class="num">${p.carteira || "–"}</td>
              <td class="num">${inteiro(p.entregues)}</td>
              <td class="num">${p.prazo.total ? pct(p.prazo.taxa) : "–"}</td>
              <td class="num">${p.atrasadas ? `<span class="etiqueta perigo">${p.atrasadas}</span>` : "0"}</td>
              <td class="num esconde-celular">${inteiro(p.conferidos)}</td>
              <td class="num esconde-celular">${p.horas === null ? "–" : `${p.horas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`}</td>
            </tr>`).join("")}</tbody>
        </table></div>
      </section>
      <section class="painel">
        <div class="painel-topo"><div><h2>Entregas no prazo</h2><p class="painel-sub">Contadores, no período escolhido.</p></div></div>
        <div class="ranking">${contadores.map((p) => `
          <div class="ranking-item">
            <div class="ranking-nome">${esc(p.u.nome)}<small>${SETOR[p.u.setor]}</small></div>
            <div class="trilho"><i style="width:${p.prazo.taxa * 100}%;background:${p.prazo.taxa >= 0.95 ? "var(--ok)" : p.prazo.taxa >= 0.9 ? "var(--norte)" : "var(--agulha)"}"></i></div>
            <div class="ranking-valor">${pct(p.prazo.taxa)}<small>${inteiro(p.prazo.total)} entregas</small></div>
          </div>`).join("")}</div>
      </section>
    </div>`;

  ligarFiltros("equipe");
}

/* ------------------------------------------------------------
   TELA 6 · ROBOS
   ------------------------------------------------------------ */

function proximoCiclo(chave) {
  const agora = new Date();
  const proximo = new Date(agora);
  if (chave === "rotina_diaria") {
    proximo.setHours(6, 0, 0, 0);
    if (proximo <= agora) proximo.setDate(proximo.getDate() + 1);
    return proximo;
  }
  proximo.setMinutes(5, 0, 0);
  if (proximo <= agora) proximo.setHours(proximo.getHours() + 1);
  while (proximo.getDay() === 0 || proximo.getHours() < 8 || proximo.getHours() > 20) {
    proximo.setHours(proximo.getHours() + 1);
    if (proximo.getHours() < 8) proximo.setHours(8);
  }
  return proximo;
}

function telaRobos() {
  const execucoes = estado.dados.execucoes;
  const mes = intervalo("mes");
  const trinta = intervalo("30");

  const cartao = (chave) => {
    const robo = ROBOS[chave];
    const minhas = execucoes.filter((e) => e.robo === chave);
    const ultima = minhas[0];
    const doMes = minhas.filter((e) => dentro(diaLocal(e.inicio), mes));
    const recentes = minhas.filter((e) => dentro(diaLocal(e.inicio), trinta));
    const sucesso = recentes.length ? recentes.filter((e) => e.status === "OK").length / recentes.length : 1;
    const proximo = proximoCiclo(chave);
    const passos = robo.ia
      ? ["Busca anexos na caixa documentos@ e na pasta de entrada", "Envia cada PDF para a IA ler", "A IA devolve tipo, CNPJ, valor, vencimento e resumo", "Acha a empresa pelo CNPJ e arquiva na pasta dela", "Dúvida? Manda para a fila de revisão"]
      : ["Gera as obrigações do mês pelo regime de cada empresa", "Cria a lista de documentos esperados", "Dá baixa no que chegou pelo robô de IA", "Cobra por e-mail quem não mandou (a cada 3 dias)", "Avisa certificados que vencem em 30 dias"];
    return `
      <section class="painel robo-cartao">
        <div class="robo-cabeca">
          <span class="robo-icone ${robo.ia ? "ia" : ""}">${icone(robo.ia ? "ia" : "robo", 24)}</span>
          <div style="flex:1;min-width:0">
            <h2>${robo.nome} ${robo.ia ? `<span class="etiqueta norte">com IA</span>` : `<span class="etiqueta">sem IA</span>`}</h2>
            <p class="painel-sub"><span class="ponto ${ultima?.status === "ERRO" ? "erro" : "vivo"}" style="display:inline-block;margin-right:6px"></span>${robo.ia ? "De hora em hora, das 8h às 20h, segunda a sábado" : "Todo dia às 6h, antes do escritório abrir"}</p>
          </div>
          ${ehSocio() ? `<button class="botao pequeno" data-rodar="${chave}">${icone("play", 14)}Rodar agora</button>` : ""}
        </div>
        <div class="robo-numeros">
          <div><b>${ultima ? horaMin(ultima.inicio) : "–"}</b><span>último ciclo · ${ultima ? quandoFoi(ultima.inicio) : ""}</span></div>
          <div><b>${proximo.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</b><span>próximo ciclo${proximo.getDate() !== new Date().getDate() ? " · amanhã" : ""}</span></div>
          <div><b>${inteiro(doMes.reduce((s, e) => s + Number(e.minutos_poupados), 0) / 60)} h</b><span>economizadas no mês</span></div>
        </div>
        <div class="kpi-detalhe">${ultima ? esc(ultima.resumo) : ""} · ${pct(sucesso)} dos ciclos sem erro em 30 dias</div>
        <ol class="passos">${passos.map((p) => `<li>${p}</li>`).join("")}</ol>
      </section>`;
  };

  conteudo.innerHTML = cabecalho(
    "Robôs",
    "Robôs trabalhando",
    "Os dois rodam sozinhos na nuvem. Cada ciclo fica registrado aqui, com o que fez e quanto tempo poupou.",
  ) + `
    <div class="robos">${cartao("leitor_documentos")}${cartao("rotina_diaria")}</div>
    <section class="painel" style="margin-top:16px">
      <div class="painel-topo"><div><h2>Ciclos do leitor nos últimos 14 dias</h2><p class="painel-sub">Cada quadrado é uma hora. Quanto mais escuro, mais documentos lidos naquele ciclo. Vermelho é ciclo com erro.</p></div></div>
      ${mapaCiclos()}
    </section>
    <section class="painel" style="margin-top:16px">
      <div class="painel-topo"><div><h2>Diário de bordo</h2><p class="painel-sub">Últimas execuções dos dois robôs.</p></div></div>
      <div class="tabela-caixa"><table class="tabela">
        <thead><tr><th>Quando</th><th>Robô</th><th>O que fez</th><th class="num">Itens</th><th class="num esconde-celular">Tempo poupado</th><th>Situação</th></tr></thead>
        <tbody>${execucoes.slice(0, 15).map((e) => `
          <tr>
            <td class="num">${new Date(e.inicio).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
            <td class="curto">${ROBOS[e.robo].nome}</td>
            <td style="color:var(--texto-2)">${esc(e.resumo || "Rodando…")}</td>
            <td class="num">${inteiro(e.itens)}</td>
            <td class="num esconde-celular">${inteiro(e.minutos_poupados)} min</td>
            <td><span class="etiqueta ${e.status === "OK" ? "ok" : e.status === "ERRO" ? "perigo" : "norte"}">${e.status === "OK" ? "Concluído" : e.status === "ERRO" ? "Erro" : "Rodando"}</span></td>
          </tr>`).join("")}</tbody>
      </table></div>
    </section>`;

  conteudo.querySelectorAll("[data-rodar]").forEach((botao) => botao.addEventListener("click", async () => {
    botao.disabled = true;
    try {
      await api(`/api/robos/${botao.dataset.rodar}/rodar`, { method: "POST" });
      avisar("Robô iniciado. O resultado aparece no diário em instantes.");
      setTimeout(async () => { await carregar(); atualizarStatus(); desenhar(); }, 4000);
    } catch (erro) {
      avisar(erro.message);
      botao.disabled = false;
    }
  }));
}

function mapaCiclos() {
  const horas = Array.from({ length: 13 }, (_, i) => i + 8);
  const dias = Array.from({ length: 14 }, (_, i) => isoDia(somarDias(diaISO(estado.hoje), i - 13))).filter((d) => diaISO(d).getDay() !== 0);
  const indice = new Map();
  estado.dados.execucoes.filter((e) => e.robo === "leitor_documentos").forEach((e) => {
    const d = new Date(e.inicio);
    indice.set(`${isoDia(d)} ${d.getHours()}`, e);
  });
  const maximo = Math.max(...[...indice.values()].map((e) => e.itens), 1);

  return `<div class="mapa">
    <div class="mapa-linha"><span></span>${horas.map((h) => `<span class="mapa-cabeca">${h}h</span>`).join("")}</div>
    ${dias.map((dia) => {
      const d = diaISO(dia);
      return `<div class="mapa-linha"><span>${SEMANA[d.getDay()]} ${dataCurta(dia)}</span>${horas.map((h) => {
        const e = indice.get(`${dia} ${h}`);
        if (!e) return `<span class="mapa-celula" title="${dataCurta(dia)} ${h}h · sem ciclo"></span>`;
        const forca = 0.18 + 0.82 * (e.itens / maximo);
        return `<span class="mapa-celula ${e.status === "ERRO" ? "erro" : ""}" style="background:color-mix(in srgb, var(--norte) ${Math.round(forca * 100)}%, var(--grade))" title="${dataCurta(dia)} ${h}h · ${esc(e.resumo)}"></span>`;
      }).join("")}</div>`;
    }).join("")}
  </div>`;
}

iniciar();
