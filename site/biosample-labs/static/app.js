// BioSample Labs · app do laboratório de análises clínicas.
// Navegação por #/rota. Cada tela é uma função que monta o HTML em #conteudo.

const INSTITUICAO = "BioSample Labs · Unidade Centro";
const estado = { eu: null, catalogo: null, estagio: null, exames: {} };
const conteudo = document.getElementById("conteudo");

const ETAPAS = [
  ["SOLICITADO", "Recepção"],
  ["COLETADO", "Coleta"],
  ["EM_ANALISE", "Análise"],
  ["EM_CONFERENCIA", "Conferência"],
  ["LIBERADO", "Laudo"],
];
const NOME_STATUS = {
  SOLICITADO: "Aguardando coleta",
  COLETADO: "Na fila da bancada",
  EM_ANALISE: "Em análise",
  EM_CONFERENCIA: "Em conferência",
  LIBERADO: "Laudo liberado",
};

const supervisor = () => estado.eu?.perfil === "SUPERVISOR";
const exameInfo = id => estado.exames[id];
const corTubo = exame => estado.catalogo.tubos[exame.tubo]?.tampa || "#999";

// ------------------------------------------------------------
// AVISOS E FOLHA (janela que sobe no celular)
// ------------------------------------------------------------

function toast(texto) {
  const el = document.getElementById("toast");
  el.textContent = texto;
  el.classList.add("ativo");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("ativo"), 3200);
}

const folha = document.getElementById("folha");
folha.querySelector("[data-fechar]").innerHTML = icone("fechar", 20);
folha.querySelector("[data-fechar]").onclick = () => folha.close();
folha.addEventListener("click", e => { if (e.target === folha) folha.close(); });

function abrirFolha(titulo, html) {
  document.getElementById("folha-titulo").textContent = titulo;
  document.getElementById("folha-corpo").innerHTML = html;
  folha.showModal();
  return document.getElementById("folha-corpo");
}

function status(s) {
  return `<span class="status ${s}">${NOME_STATUS[s] || s}</span>`;
}

function tubosDoAtendimento(exames, altura = 30) {
  const vistos = new Set();
  return exames.map(id => exameInfo(id)).filter(Boolean)
    .filter(e => !vistos.has(e.tubo) && vistos.add(e.tubo))
    .map(e => tubo(corTubo(e), altura)).join("");
}

function nomesExames(exames) {
  return exames.map(id => exameInfo(id)?.nome || id).join(" · ");
}

// ------------------------------------------------------------
// MOLDURA: menu lateral, abas do celular, faixa do plantão
// ------------------------------------------------------------

function montarMoldura() {
  const eu = estado.eu;
  const setores = estado.catalogo.setores.map(s => {
    const cor = corTubo(s.exames[0]);
    return `<a href="#/setor/${s.id}" data-rota="setor/${s.id}"><span style="width:19px;display:grid;place-items:center">${tubo(cor, 20)}</span>${s.nome}</a>`;
  }).join("");

  document.getElementById("menu-lateral").innerHTML = `
    <h4>Laboratório</h4>
    <a href="#/painel" data-rota="painel">${icone("painel")}Painel</a>
    <a href="#/pacientes" data-rota="pacientes">${icone("pacientes")}Recepção</a>
    <a href="#/atendimentos" data-rota="atendimentos">${icone("atendimentos")}Atendimentos</a>
    ${supervisor() ? `<a href="#/conferencia" data-rota="conferencia">${icone("conferencia")}Conferência<span class="cont" id="cont-conferencia"></span></a>` : ""}
    <h4>Setores</h4>${setores}
    <h4>Estudo</h4>
    <a href="#/biblioteca" data-rota="biblioteca">${icone("biblioteca")}Biblioteca</a>
    <a href="#/estagio" data-rota="estagio">${icone("estagio")}Estágio e grupos</a>`;

  document.getElementById("quem").innerHTML = `
    <span class="avatar">${iniciais(eu.nome)}</span>
    <div><b>${esc(eu.nome.split(" ")[0])}</b><small>${supervisor() ? "Biomédico responsável" : esc(eu.faculdade || "Estagiário")}</small></div>
    <button title="Sair" id="sair">${icone("sair", 20)}</button>`;
  document.getElementById("sair").onclick = sair;

  document.getElementById("avatar-topo").textContent = iniciais(eu.nome);
  document.getElementById("avatar-topo").onclick = () => { location.hash = "#/mais"; };

  document.getElementById("abas").innerHTML = `
    <a href="#/painel" data-rota="painel">${icone("painel")}Painel</a>
    <a href="#/pacientes" data-rota="pacientes">${icone("pacientes")}Recepção</a>
    <a href="#/novo" aria-label="Novo atendimento"><span class="mais-novo">${icone("mais", 26)}</span></a>
    <a href="#/atendimentos" data-rota="atendimentos">${icone("atendimentos")}Atend.</a>
    <a href="#/mais" data-rota="mais">${icone("menu")}Mais</a>`;

  montarPlantao();
}

function montarPlantao() {
  const { semana, exames_semana } = estado.estagio;
  const grupo = estado.eu.grupo;
  const eu = grupo?.membros.find(m => m.id === estado.eu.id);
  const paciente = grupo?.membros.find(m => m.papel === "PACIENTE");
  const daSemana = exames_semana.map(id => exameInfo(id)?.nome).filter(Boolean);

  let texto = `<span>Semana <b>${semana}</b> do estágio</span>`;

  if (supervisor()) {
    texto += `<span>Exames da semana: <b>${daSemana.join(", ") || "não definidos"}</b></span>`;
  } else if (grupo) {
    const papel = eu?.papel === "PACIENTE" ? "PACIENTE" : "ANALISTA";
    texto += `<span>${esc(grupo.nome)}: hoje você é</span><span class="papel ${papel === "PACIENTE" ? "paciente" : ""}">${papel}</span>`;
    if (papel === "ANALISTA" && paciente) texto += `<span>Paciente: <b>${esc(paciente.nome.split(" ")[0])}</b></span>`;
  } else {
    texto += `<span>Você ainda não está em um grupo. <a href="#/estagio" style="color:#fff;font-weight:700">Montar grupo</a></span>`;
  }

  document.getElementById("plantao").innerHTML = texto;
}

function marcarMenu(rota) {
  const base = rota.split("/")[0];
  const alvo = ["atendimento", "bancada", "laudo"].includes(base) ? "atendimentos" : base === "setor" ? rota : base;
  document.querySelectorAll("[data-rota]").forEach(a => a.classList.toggle("ativo", a.dataset.rota === alvo));
}

async function sair() {
  await api("/api/auth/sair", { method: "POST" }).catch(() => {});
  location.href = PAGINA.entrar;
}

// ------------------------------------------------------------
// PAINEL
// ------------------------------------------------------------

async function telaPainel() {
  const p = await api("/api/painel");
  const eu = estado.eu;
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const recado = estado.estagio.recado;

  const fluxo = p.esteira.map(({ status: s, total }) => {
    const etapa = ETAPAS.find(e => e[0] === s)[1];
    return `<a href="#/atendimentos?status=${s}"><b>${total}</b><span>${etapa}<small>${NOME_STATUS[s]}</small></span>${icone("seta", 18)}</a>`;
  }).join("");

  const recentes = p.recentes.length
    ? `<ul class="linha-tempo">${p.recentes.map(r => `<li><a href="#/atendimento/${r.atendimento_id}" style="text-decoration:none"><b>${esc(r.paciente)}</b> · ${esc(r.detalhe || r.acao)}</a><small>${esc(r.usuario || "")} · ${quandoFoi(r.criado_em)} · <span class="mono">${r.protocolo}</span></small></li>`).join("")}</ul>`
    : `<div class="vazio" style="padding:18px 0">Nada por aqui ainda. O primeiro atendimento aparece nesta linha do tempo.</div>`;

  const setores = estado.catalogo.setores.map(s => `
    <a class="cartao setor" href="#/setor/${s.id}">
      <div style="display:flex;gap:4px">${[...new Set(s.exames.map(e => e.tubo))].map(t => tubo(estado.catalogo.tubos[t].tampa, 34)).join("")}</div>
      <b>${s.nome}</b><small>${s.resumo}</small>
    </a>`).join("");

  conteudo.innerHTML = `
    <div class="cabeca">
      <div class="titulo"><span class="sobre">Painel do laboratório</span><h1>${saudacao}, ${esc(eu.nome.split(" ")[0])}.</h1>
        <p>${supervisor() ? "Acompanhe os estagiários e confira os laudos que chegaram." : "Cadastre o paciente do dia, solicite os exames e leve as amostras até o laudo."}</p></div>
      <button class="btn primario" data-novo>${icone("mais", 18)}Novo atendimento</button>
    </div>

    <div class="numeros">
      <div class="cartao numero"><span>Pacientes</span><b>${p.pacientes}</b><small>simulados pelos grupos</small></div>
      <div class="cartao numero"><span>Atendimentos</span><b>${p.atendimentos}</b><small>${p.em_andamento} em andamento</small></div>
      <div class="cartao numero"><span>Laudos liberados</span><b>${p.laudos}</b><small>conferidos pelo biomédico responsável</small></div>
      <div class="cartao numero"><span>Em conferência</span><b>${p.aguardando_supervisor}</b><small>aguardando o responsável</small></div>
    </div>

    ${recado ? `<div class="recado"><b>Recado do biomédico responsável</b>${esc(recado)}</div>` : ""}

    <div class="painel-grade">
      <div>
        <div class="secao"><h2>Esteira de hoje</h2><a href="#/atendimentos">Ver todos</a></div>
        <div class="cartao pad"><div class="fluxo">${fluxo}</div></div>
        <div class="secao"><h2>Setores</h2></div>
        <div class="setores">${setores}</div>
      </div>
      <div>
        <div class="secao"><h2>Atividade recente</h2></div>
        <div class="cartao pad">${recentes}</div>
      </div>
    </div>`;

  conteudo.querySelector("[data-novo]").onclick = novoAtendimento;
}

// ------------------------------------------------------------
// RECEPCAO (pacientes)
// ------------------------------------------------------------

async function telaPacientes() {
  let arquivados = false;

  conteudo.innerHTML = `
    <div class="cabeca">
      <div class="titulo"><span class="sobre">Recepção</span><h1>Pacientes</h1>
        <p>Quem faz o papel de paciente é um colega do grupo. O sexo biológico define os valores de referência do laudo.</p></div>
      <button class="btn primario" data-novo-paciente>${icone("mais", 18)}Novo paciente</button>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
      <label class="busca">${icone("busca")}<input class="entrada" type="search" placeholder="Nome ou código PAC-" id="busca"></label>
      <div class="segmento"><button class="ativo" data-arq="0">Ativos</button><button data-arq="1">Arquivados</button></div>
    </div>
    <div class="lista" id="lista"></div>`;

  async function carregar() {
    const busca = document.getElementById("busca").value;
    const lista = await api(`/api/pacientes?busca=${encodeURIComponent(busca)}&arquivados=${arquivados}`);
    document.getElementById("lista").innerHTML = lista.length ? lista.map(p => `
      <div class="cartao item">
        <span class="inicial ${p.sexo}">${iniciais(p.nome)}</span>
        <div><div class="linha1">${esc(p.nome)}</div>
          <div class="linha2"><span class="mono">${p.codigo}</span> · ${p.idade ?? "—"} anos · ${p.sexo === "F" ? "Feminino" : "Masculino"}</div></div>
        <div class="meio linha2" style="display:none">${p.grupo ? esc(p.grupo) : "Sem grupo"}<br>${p.atendimentos} atendimento(s)</div>
        <div class="direita">
          <button class="btn contorno" style="min-height:40px" data-atender="${p.id}">Atender</button>
          <small><button data-arquivar="${p.id}" style="border:0;background:none;color:var(--apagado);font-size:12px;text-decoration:underline">${arquivados ? "Reativar" : "Arquivar"}</button></small>
        </div>
      </div>`).join("")
      : `<div class="cartao vazio">${tubo("#C9822B", 56)}<h3>${arquivados ? "Nenhum paciente arquivado" : "Nenhum paciente ainda"}</h3>
         ${arquivados ? "" : `Cadastre o colega que é o paciente de hoje.<br><button class="btn primario" data-novo-paciente>Cadastrar paciente</button>`}</div>`;

    ligarNovoPaciente();
    document.querySelectorAll("[data-atender]").forEach(b => b.onclick = () => novoAtendimento(Number(b.dataset.atender)));
    document.querySelectorAll("[data-arquivar]").forEach(b => b.onclick = async () => {
      await api(`/api/pacientes/${b.dataset.arquivar}/arquivar`, { method: "POST", body: { arquivar: !arquivados } });
      toast(arquivados ? "Paciente reativado." : "Paciente arquivado.");
      carregar();
    });
  }

  function ligarNovoPaciente() {
    document.querySelectorAll("[data-novo-paciente]").forEach(b => b.onclick = () => novoPaciente(carregar));
  }

  let espera;
  document.getElementById("busca").oninput = () => { clearTimeout(espera); espera = setTimeout(carregar, 250); };
  document.querySelectorAll("[data-arq]").forEach(b => b.onclick = () => {
    arquivados = b.dataset.arq === "1";
    document.querySelectorAll("[data-arq]").forEach(x => x.classList.toggle("ativo", x === b));
    carregar();
  });
  ligarNovoPaciente();
  await carregar();
}

function formPaciente() {
  return `
    <form id="form-paciente" class="grade-campos">
      <div id="msg-paciente"></div>
      <label class="campo"><span>Nome do paciente</span><input class="entrada" name="nome" required autocomplete="off"></label>
      <div class="grade-campos duas">
        <label class="campo"><span>Data de nascimento</span><input class="entrada" type="date" name="nascimento"></label>
        <div class="campo"><span>Sexo biológico</span>
          <div class="opcoes"><label><input type="radio" name="sexo" value="F"><span>Feminino</span></label><label><input type="radio" name="sexo" value="M"><span>Masculino</span></label></div>
          <small>Define a faixa de referência.</small></div>
      </div>
      <label class="campo"><span>Observações da recepção</span><textarea class="entrada" name="observacoes" placeholder="Ex.: em uso de anticoncepcional, jejum de 10 h"></textarea></label>
      <button class="btn primario bloco" type="submit">Salvar ficha</button>
    </form>`;
}

function novoPaciente(depois) {
  const corpo = abrirFolha("Ficha de cadastro do paciente", formPaciente());
  corpo.querySelector("form").onsubmit = async e => {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(e.target));
    if (estado.eu.grupo) dados.grupo_id = estado.eu.grupo.id;
    try {
      const novo = await api("/api/pacientes", { method: "POST", body: dados });
      folha.close();
      toast(`Paciente ${novo.codigo} cadastrado.`);
      depois?.(novo);
    } catch (erro) {
      corpo.querySelector("#msg-paciente").innerHTML = `<div class="aviso erro">${esc(erro.message)}</div>`;
    }
  };
}

// ------------------------------------------------------------
// NOVO ATENDIMENTO (requisição de exames)
// ------------------------------------------------------------

async function novoAtendimento(pacienteId) {
  const pacientes = await api("/api/pacientes");

  if (!pacientes.length) {
    toast("Cadastre o paciente primeiro.");
    return novoPaciente(p => novoAtendimento(p.id));
  }

  const daSemana = new Set(estado.estagio.exames_semana);
  const opcoesPaciente = pacientes.map(p => `<option value="${p.id}" ${p.id === pacienteId ? "selected" : ""}>${esc(p.nome)} · ${p.codigo}</option>`).join("");
  const grupos = estado.catalogo.setores.map(s => `
    <fieldset><legend>${tubo(corTubo(s.exames[0]), 18)}${s.nome}</legend>
      ${s.exames.map(e => `<label><input type="checkbox" name="exames" value="${e.id}">${tubo(corTubo(e), 26)}<span><b style="font-weight:600">${e.nome}</b><br><small style="color:var(--apagado)">${estado.catalogo.tubos[e.tubo].nome} · ${estado.catalogo.tubos[e.tubo].amostra}</small></span>${daSemana.has(e.id) ? '<span class="semana">da semana</span>' : ""}</label>`).join("")}
    </fieldset>`).join("");

  const corpo = abrirFolha("Novo atendimento", `
    <form class="grade-campos">
      <div id="msg-atend"></div>
      <label class="campo"><span>Paciente</span><select class="entrada" name="paciente_id" required>${opcoesPaciente}</select></label>
      <div class="grade-campos duas">
        <label class="campo"><span>Jejum (horas)</span><input class="entrada" name="jejum_horas" inputmode="numeric" placeholder="8"></label>
        <label class="campo"><span>Medicamentos em uso</span><input class="entrada" name="medicamentos" placeholder="Nenhum"></label>
      </div>
      <div class="campo"><span>Exames solicitados</span><div class="selecao-exames">${grupos}</div></div>
      <label class="campo"><span>Observação</span><textarea class="entrada" name="observacao"></textarea></label>
      <button class="btn primario bloco" type="submit">Abrir atendimento</button>
    </form>`);

  corpo.querySelector("form").onsubmit = async e => {
    e.preventDefault();
    const form = new FormData(e.target);
    const dados = Object.fromEntries(form);
    dados.exames = form.getAll("exames");
    dados.paciente_id = Number(dados.paciente_id);
    try {
      const novo = await api("/api/atendimentos", { method: "POST", body: dados });
      folha.close();
      toast(`Protocolo ${novo.protocolo} aberto.`);
      location.hash = `#/atendimento/${novo.id}`;
    } catch (erro) {
      corpo.querySelector("#msg-atend").innerHTML = `<div class="aviso erro">${esc(erro.message)}</div>`;
      corpo.scrollTop = 0;
    }
  };
}

// ------------------------------------------------------------
// LISTA DE ATENDIMENTOS
// ------------------------------------------------------------

function itemAtendimento(a) {
  const pct = Math.round((a.concluidos / a.exames.length) * 100);
  return `
    <a class="cartao item" href="#/atendimento/${a.id}">
      <span class="inicial ${a.sexo}">${iniciais(a.paciente)}</span>
      <div><div class="linha1">${esc(a.paciente)}</div>
        <div class="linha2"><span class="mono">${a.protocolo}</span> · ${dataHora(a.criado_em)}</div>
        <div class="tubos">${tubosDoAtendimento(a.exames, 24)}</div></div>
      <div class="meio linha2" style="display:none">${esc(nomesExames(a.exames))}<br><small>${a.concluidos} de ${a.exames.length} exame(s) concluído(s) · ${pct}%</small></div>
      <div class="direita">${status(a.status)}<small>${a.exames.length} exame(s)</small></div>
    </a>`;
}

async function telaAtendimentos(params, titulo) {
  const filtros = { busca: "", status: params.get("status") || "", setor: params.get("setor") || "", data: "" };

  conteudo.innerHTML = `
    <div class="cabeca">
      <div class="titulo"><span class="sobre">${titulo ? "Biomédico responsável" : "Laboratório"}</span><h1>${titulo || "Atendimentos"}</h1>
        <p>${titulo ? "Laudos enviados pelos grupos esperando sua conferência." : "Cada atendimento é uma requisição: da recepção ao laudo."}</p></div>
      ${titulo ? "" : `<button class="btn primario" data-novo>${icone("mais", 18)}Novo atendimento</button>`}
    </div>
    ${titulo ? "" : `
    <div style="display:grid;gap:10px;margin-bottom:16px">
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <label class="busca">${icone("busca")}<input class="entrada" type="search" placeholder="Paciente, PAC- ou protocolo" id="busca"></label>
        <input class="entrada" type="date" id="data" style="flex:0 1 190px">
        <select class="entrada" id="setor" style="flex:0 1 210px"><option value="">Todos os setores</option>${estado.catalogo.setores.map(s => `<option value="${s.id}" ${s.id === filtros.setor ? "selected" : ""}>${s.nome}</option>`).join("")}</select>
      </div>
      <div class="fichas">${[["", "Todos"], ...ETAPAS.map(([s]) => [s, NOME_STATUS[s]])].map(([s, n]) => `<button class="ficha ${s === filtros.status ? "ativo" : ""}" data-status="${s}">${n}</button>`).join("")}</div>
    </div>`}
    <div class="lista" id="lista"></div>`;

  async function carregar() {
    const qs = new URLSearchParams(filtros).toString();
    const lista = await api(`/api/atendimentos?${qs}`);
    document.getElementById("lista").innerHTML = lista.length ? lista.map(itemAtendimento).join("")
      : `<div class="cartao vazio">${tubo("#7B5EA7", 56, .2)}<h3>${titulo ? "Nada para conferir agora" : "Nenhum atendimento encontrado"}</h3>${titulo ? "Quando um grupo enviar um laudo, ele aparece aqui." : "Abra o primeiro atendimento a partir do paciente cadastrado na recepção."}</div>`;
  }

  if (!titulo) {
    conteudo.querySelector("[data-novo]").onclick = () => novoAtendimento();
    let espera;
    document.getElementById("busca").oninput = e => { filtros.busca = e.target.value; clearTimeout(espera); espera = setTimeout(carregar, 250); };
    document.getElementById("data").onchange = e => { filtros.data = e.target.value; carregar(); };
    document.getElementById("setor").onchange = e => { filtros.setor = e.target.value; carregar(); };
    document.querySelectorAll("[data-status]").forEach(b => b.onclick = () => {
      filtros.status = b.dataset.status;
      document.querySelectorAll("[data-status]").forEach(x => x.classList.toggle("ativo", x === b));
      carregar();
    });
  }
  await carregar();
}

// ------------------------------------------------------------
// ATENDIMENTO (esteira, amostras, exames, linha do tempo)
// ------------------------------------------------------------

function esteira(statusAtual) {
  const atual = ETAPAS.findIndex(e => e[0] === statusAtual);
  return `<div class="esteira">${ETAPAS.map(([, nome], i) =>
    `<div class="etapa ${i < atual || statusAtual === "LIBERADO" ? "feita" : i === atual ? "agora" : ""}">${nome}</div>`).join("")}</div>`;
}

async function telaAtendimento(id) {
  const a = await api(`/api/atendimentos/${id}`);
  const exames = a.exames.map(e => ({ ...e, info: exameInfo(e.exame) }));
  const porTubo = {};
  exames.forEach(e => { (porTubo[e.info.tubo] ||= []).push(e.info.nome); });

  const etiquetas = Object.entries(porTubo).map(([t, nomes]) => {
    const info = estado.catalogo.tubos[t];
    return `<div style="display:flex;gap:10px;align-items:flex-end">${tubo(info.tampa, 58, a.status === "SOLICITADO" ? .05 : .6)}
      <div class="etiqueta"><b>${a.protocolo}</b>${codigoBarras(a.protocolo + t, 112, 22)}<span>${esc(a.paciente.split(" ")[0].toUpperCase())} · ${info.nome}</span><span style="color:#8E968F">${nomes.join(", ")}</span></div></div>`;
  }).join("");

  const podeLancar = ["COLETADO", "EM_ANALISE"].includes(a.status);
  const listaExames = exames.map(e => `
    <a class="cartao item" ${podeLancar || e.concluido ? `href="#/bancada/${a.id}/${e.exame}"` : ""} style="${podeLancar ? "" : "cursor:default"}">
      ${tubo(corTubo(e.info), 36)}
      <div><div class="linha1">${e.info.nome}</div><div class="linha2">${e.info.setor_nome} · ${e.atualizado_por ? "por " + esc(e.atualizado_por.split(" ")[0]) : "sem resultado ainda"}</div></div>
      <div class="direita">${e.concluido ? '<span class="status LIBERADO">Concluído</span>' : Object.keys(e.valores || {}).length ? '<span class="status EM_ANALISE">Rascunho</span>' : '<span class="status">Pendente</span>'}
        ${podeLancar ? `<small>${e.concluido ? "Revisar" : "Lançar resultado"} →</small>` : ""}</div>
    </a>`).join("");

  const acoes = [];
  if (a.status === "SOLICITADO") acoes.push(`<button class="btn primario" data-acao="coleta">Registrar coleta</button>`);
  if (a.status === "EM_ANALISE") acoes.push(`<button class="btn primario" data-acao="enviar" ${exames.every(e => e.concluido) ? "" : "disabled"}>Enviar para conferência</button>`);
  if (a.status === "EM_CONFERENCIA" && supervisor()) acoes.push(`<a class="btn contorno" href="#/laudo/${a.id}">Prévia do laudo</a><button class="btn contorno" data-acao="devolver">Devolver</button><button class="btn primario" data-acao="liberar">Liberar laudo</button>`);
  if (a.status === "EM_CONFERENCIA" && !supervisor()) acoes.push(`<a class="btn contorno" href="#/laudo/${a.id}">Ver prévia do laudo</a>`);
  if (a.status === "LIBERADO") acoes.push(`<a class="btn ambar" href="#/laudo/${a.id}">${icone("imprimir", 18)}Abrir laudo</a>`);

  const comentario = a.comentario_supervisor && a.status !== "LIBERADO"
    ? `<div class="aviso info">Biomédico responsável: ${esc(a.comentario_supervisor)}</div>` : "";

  conteudo.innerHTML = `
    <a href="#/atendimentos" class="nao-imprime" style="display:inline-flex;align-items:center;gap:4px;text-decoration:none;color:var(--suave);font-weight:600;margin-bottom:8px">${icone("voltar", 18)}Atendimentos</a>
    <div class="cabeca">
      <div class="titulo"><span class="sobre mono">Protocolo ${a.protocolo}</span><h1>${esc(a.paciente)}</h1>
        <p><span class="mono">${a.paciente_codigo}</span> · ${a.idade ?? "—"} anos · ${a.sexo === "F" ? "Feminino" : "Masculino"} · jejum ${a.jejum_horas ?? "—"} h${a.medicamentos ? " · " + esc(a.medicamentos) : ""}</p></div>
      ${status(a.status)}
    </div>
    ${esteira(a.status)}
    ${comentario}
    <div class="painel-grade">
      <div>
        <div class="secao" style="margin-top:6px"><h2>Exames</h2></div>
        <div class="lista">${listaExames}</div>
        <div class="secao"><h2>Amostras</h2><small style="color:var(--suave)">${a.coletado_em ? "Coletadas " + dataHora(a.coletado_em) + " por " + esc(a.coletado_por_nome?.split(" ")[0] || "") : "Ainda não coletadas"}</small></div>
        <div class="cartao pad" style="display:flex;gap:18px;flex-wrap:wrap">${etiquetas}</div>
      </div>
      <div>
        <div class="secao" style="margin-top:6px"><h2>Linha do tempo</h2></div>
        <div class="cartao pad"><ul class="linha-tempo">${a.eventos.map(ev => `<li><b>${esc(ev.detalhe || ev.acao)}</b><small>${esc(ev.usuario || "")} · ${dataHora(ev.criado_em)}</small></li>`).join("")}</ul></div>
        ${a.observacao ? `<div class="secao"><h2>Observação</h2></div><div class="cartao pad">${esc(a.observacao)}</div>` : ""}
      </div>
    </div>
    ${acoes.length ? `<div class="barra-acoes">${acoes.join("")}</div>` : ""}`;

  const executar = async (caminho, corpo, mensagem) => {
    try {
      await api(caminho, { method: "POST", body: corpo });
      toast(mensagem);
      folha.open && folha.close();
      telaAtendimento(id);
    } catch (erro) { toast(erro.message); }
  };

  conteudo.querySelectorAll("[data-acao]").forEach(b => b.onclick = () => {
    const acao = b.dataset.acao;
    if (acao === "coleta") executar(`/api/atendimentos/${id}/coleta`, {}, "Coleta registrada. Amostras na fila da bancada.");
    if (acao === "enviar") executar(`/api/atendimentos/${id}/enviar`, {}, "Enviado para conferência.");
    if (acao === "liberar") executar(`/api/atendimentos/${id}/conferencia`, { decisao: "LIBERAR" }, "Laudo liberado.");
    if (acao === "devolver") {
      const corpo = abrirFolha("Devolver para a bancada", `
        <div class="grade-campos"><label class="campo"><span>O que o grupo precisa corrigir?</span><textarea class="entrada" id="comentario" placeholder="Ex.: rever a contagem diferencial, soma não fecha com a lâmina"></textarea></label>
        <button class="btn primario bloco" id="confirmar-devolver">Devolver</button></div>`);
      corpo.querySelector("#confirmar-devolver").onclick = () =>
        executar(`/api/atendimentos/${id}/conferencia`, { decisao: "DEVOLVER", comentario: corpo.querySelector("#comentario").value }, "Devolvido para a bancada.");
    }
  });
}

// ------------------------------------------------------------
// BANCADA (lançamento de resultados com régua de referência)
// ------------------------------------------------------------

function campoParametro(p, valor, sexo) {
  if (p.tipo === "opcao") {
    const fora = p.normal && valor && valor !== p.normal;
    return `<div class="param largo ${fora ? "alto" : ""}" data-param="${p.id}">
      <div class="nome">${p.nome}${fora ? '<span class="bandeira alto">alterado</span>' : ""}</div>
      <div class="opcoes">${p.opcoes.map(o => `<label><input type="radio" name="${p.id}" value="${esc(o)}" ${o === valor ? "checked" : ""}><span>${esc(o)}</span></label>`).join("")}</div></div>`;
  }

  if (p.tipo === "multipla") {
    const marcados = new Set(valor || []);
    return `<div class="param largo" data-param="${p.id}"><div class="nome">${p.nome}<small>Marque tudo o que foi visto na lâmina</small></div>
      <div class="opcoes">${p.opcoes.map(o => `<label><input type="checkbox" name="${p.id}" value="${esc(o)}" ${marcados.has(o) ? "checked" : ""}><span>${esc(o)}</span></label>`).join("")}</div></div>`;
  }

  if (p.tipo === "antibiograma") {
    const atual = valor || {};
    return `<div class="param largo" data-param="${p.id}"><div class="nome">${p.nome}<small>S sensível · I intermediário · R resistente</small></div>
      <div class="tsa">${p.antibioticos.map((ab, i) => `<div class="linha"><span>${ab}</span><div class="opcoes">${p.opcoes.map(o =>
        `<label><input type="radio" name="${p.id}__${i}" value="${o}" ${atual[ab] === o ? "checked" : ""}><span>${o}</span></label>`).join("")}</div></div>`).join("")}</div></div>`;
  }

  if (p.tipo === "texto") {
    return `<div class="param largo" data-param="${p.id}"><div class="nome">${p.nome}</div>
      <textarea class="entrada" name="${p.id}">${esc(valor || "")}</textarea></div>`;
  }

  const ref = referencia(p, sexo);
  const entrada = p.tipo === "calculado"
    ? `<div class="calc mono" data-calc="${p.id}">—</div>`
    : `<input class="entrada" name="${p.id}" inputmode="decimal" autocomplete="off" value="${valor === undefined || valor === null ? "" : String(valor).replace(".", ",")}" placeholder="—">`;

  return `<div class="param" data-param="${p.id}">
    <div class="nome">${p.nome} <span class="bandeira" data-bandeira></span><small>${p.tipo === "calculado" ? "calculado · " : ""}${p.dica || textoReferencia(ref, p.unidade, p.casas)}</small></div>
    <div class="valor">${entrada}<span class="unid">${p.unidade || "&nbsp;"}</span></div>
    <div class="regua-linha">${ref ? `<div class="regua"><span class="faixa" style="left:25%;right:25%"></span><span class="ponto" style="display:none"></span></div>
      <div class="regua-rotulo"><span>${ref[0] === null ? "" : formatar(ref[0], p.casas)}</span><span>${ref[1] === null ? "" : formatar(ref[1], p.casas)}</span></div>` : ""}</div>
  </div>`;
}

function lerFormulario(exame, form) {
  const valores = {};
  for (const p of exame.parametros) {
    if (p.tipo === "calculado") continue;
    if (p.tipo === "multipla") {
      valores[p.id] = [...form.querySelectorAll(`[name="${p.id}"]:checked`)].map(i => i.value);
    } else if (p.tipo === "antibiograma") {
      const tsa = {};
      p.antibioticos.forEach((ab, i) => {
        const marcado = form.querySelector(`[name="${p.id}__${i}"]:checked`);
        if (marcado) tsa[ab] = marcado.value;
      });
      valores[p.id] = tsa;
    } else if (p.tipo === "opcao") {
      const marcado = form.querySelector(`[name="${p.id}"]:checked`);
      if (marcado) valores[p.id] = marcado.value;
    } else {
      const campo = form.querySelector(`[name="${p.id}"]`);
      if (campo && campo.value.trim() !== "") valores[p.id] = p.tipo === "numero" ? campo.value.replace(",", ".") : campo.value;
    }
  }
  return valores;
}

function atualizarLeituras(exame, form, sexo) {
  const valores = todosValores(exame, lerFormulario(exame, form));

  for (const p of exame.parametros) {
    const linha = form.querySelector(`[data-param="${p.id}"]`);
    if (!linha || !["numero", "calculado"].includes(p.tipo)) continue;

    const valor = numero(valores[p.id]);
    const l = leitura(p, valor, sexo);
    linha.className = `param ${l.classe}`;

    if (p.tipo === "calculado") linha.querySelector("[data-calc]").textContent = valor === null ? "—" : formatar(valor, p.casas);
    const bandeira = linha.querySelector("[data-bandeira]");
    bandeira.textContent = l.bandeira;
    bandeira.className = `bandeira ${l.bandeira ? l.classe.split(" ").pop() === "critico" ? "critico" : l.classe : ""}`;

    const ponto = linha.querySelector(".ponto");
    const pos = posicaoNaRegua(referencia(p, sexo), valor);
    if (ponto) { ponto.style.display = pos === null ? "none" : ""; ponto.style.left = pos + "%"; }
  }

  const avisos = conferirRegras(exame, valores);
  form.querySelector("#avisos").innerHTML = avisos.map(a => `<div class="aviso erro">${esc(a)}</div>`).join("");
  return avisos;
}

async function telaBancada(id, exameId) {
  const a = await api(`/api/atendimentos/${id}`);
  const exame = exameInfo(exameId);
  const registro = a.exames.find(e => e.exame === exameId);
  const valores = registro?.valores || {};
  const editavel = ["COLETADO", "EM_ANALISE"].includes(a.status);

  const grupos = {};
  exame.parametros.forEach(p => { (grupos[p.grupo || "Resultado"] ||= []).push(p); });
  const blocos = Object.entries(grupos).map(([nome, ps]) => `
    <section class="grupo-param"><h3>${nome}</h3>
      <div class="cartao">${ps.map(p => campoParametro(p, valores[p.id], a.sexo)).join("")}</div></section>`);

  conteudo.innerHTML = `
    <a href="#/atendimento/${id}" style="display:inline-flex;align-items:center;gap:4px;text-decoration:none;color:var(--suave);font-weight:600;margin-bottom:8px">${icone("voltar", 18)}${esc(a.paciente)} · ${a.protocolo}</a>
    <div class="cabeca">
      <div class="titulo"><span class="sobre">${exame.setor_nome} · bancada</span><h1>${exame.nome}</h1>
        <p>${estado.catalogo.tubos[exame.tubo].nome} · ${estado.catalogo.tubos[exame.tubo].amostra} · referência para ${a.sexo === "F" ? "sexo feminino" : "sexo masculino"}, adulto.</p></div>
      ${tubo(corTubo(exame), 64)}
    </div>
    <form id="form-bancada" ${editavel ? "" : "inert"}>
      <div id="avisos"></div>
      <div class="${blocos.length > 1 ? "bancada-grade" : ""}">${blocos.join("")}</div>
      <label class="campo" style="margin-top:6px"><span>Observações do analista</span><textarea class="entrada" name="__obs">${esc(registro?.observacao || "")}</textarea></label>
      ${editavel ? `<div class="barra-acoes"><button class="btn contorno" type="button" data-salvar="rascunho">Salvar rascunho</button><button class="btn primario" type="submit">Concluir exame</button></div>` : ""}
    </form>`;

  const form = document.getElementById("form-bancada");
  form.addEventListener("input", () => atualizarLeituras(exame, form, a.sexo));
  form.addEventListener("change", () => atualizarLeituras(exame, form, a.sexo));
  atualizarLeituras(exame, form, a.sexo);

  const salvar = async concluido => {
    const avisos = atualizarLeituras(exame, form, a.sexo);
    if (concluido && avisos.length) { toast("Corrija os avisos antes de concluir."); return; }
    try {
      await api(`/api/atendimentos/${id}/exames/${exameId}`, {
        method: "PUT",
        body: { valores: lerFormulario(exame, form), observacao: form.querySelector("[name=__obs]").value, concluido },
      });
      toast(concluido ? `${exame.nome} concluído.` : "Rascunho salvo.");
      if (concluido) location.hash = `#/atendimento/${id}`;
    } catch (erro) { toast(erro.message); }
  };

  form.onsubmit = e => { e.preventDefault(); salvar(true); };
  form.querySelector("[data-salvar]")?.addEventListener("click", () => salvar(false));
}

// ------------------------------------------------------------
// LAUDO DIDATICO
// ------------------------------------------------------------

function valorLaudo(p, valor) {
  if (valor === undefined || valor === null || valor === "" || (Array.isArray(valor) && !valor.length)) return "—";
  if (p.tipo === "multipla") return valor.join("; ");
  if (p.tipo === "antibiograma") return p.antibioticos.filter(ab => valor[ab]).map(ab => `${ab}: <b>${valor[ab]}</b>`).join("<br>");
  if (["numero", "calculado"].includes(p.tipo)) return formatar(valor, p.casas);
  return esc(valor);
}

async function telaLaudo(id) {
  const a = await api(`/api/atendimentos/${id}`);
  const liberado = a.status === "LIBERADO";

  const secoes = a.exames.map(reg => {
    const exame = exameInfo(reg.exame);
    const valores = todosValores(exame, reg.valores || {});
    const linhas = exame.parametros.map(p => {
      const v = valores[p.id];
      const l = ["numero", "calculado"].includes(p.tipo) ? leitura(p, numero(v), a.sexo)
        : p.tipo === "opcao" && p.normal && v && v !== p.normal ? { classe: "alto", bandeira: "alterado" } : { classe: "", bandeira: "" };
      const ref = p.tipo === "opcao" ? (p.normal ? esc(p.normal) : "—") : textoReferencia(referencia(p, a.sexo), p.unidade, p.casas);
      const largo = ["texto", "antibiograma", "multipla"].includes(p.tipo);
      return largo
        ? `<tr><td colspan="3">${p.nome}<br><span style="color:var(--suave)">${valorLaudo(p, v)}</span></td></tr>`
        : `<tr><td>${p.nome}</td><td class="r">${valorLaudo(p, v)} ${p.unidade || ""}${l.bandeira ? `<span class="bandeira ${l.classe.split(" ").pop()}">${l.bandeira}</span>` : ""}</td><td class="ref">${ref}</td></tr>`;
    }).join("");
    return `<h3>${exame.nome}</h3><div class="material">Material: ${estado.catalogo.tubos[exame.tubo].amostra} · ${exame.setor_nome}</div>
      <table><tr><th>Parâmetro</th><th style="text-align:right">Resultado</th><th style="text-align:right">Referência</th></tr>${linhas}</table>
      ${reg.observacao ? `<p style="font-size:13px;margin:8px 0 0"><b>Obs.:</b> ${esc(reg.observacao)}</p>` : ""}`;
  }).join("");

  conteudo.innerHTML = `
    <div class="cabeca nao-imprime">
      <div class="titulo"><span class="sobre">${liberado ? "Laudo liberado" : "Prévia do laudo"}</span><h1>Laudo</h1></div>
      <div style="display:flex;gap:8px"><a class="btn contorno" href="#/atendimento/${id}">${icone("voltar", 18)}Voltar</a>${liberado ? `<button class="btn primario" onclick="print()">${icone("imprimir", 18)}Imprimir / PDF</button>` : ""}</div>
    </div>
    ${liberado ? "" : `<div class="aviso info nao-imprime">O laudo só vale para impressão depois da conferência do biomédico responsável.</div>`}
    <article class="laudo">
      <div class="timbre">
        <div><h2>Laboratório de Análises Clínicas</h2><small>${INSTITUICAO} · estágio supervisionado</small></div>
        <div style="text-align:right">${codigoBarras(a.protocolo, 120, 28)}<div class="mono" style="font-size:12px">${a.protocolo}</div></div>
      </div>
      <div class="dados">
        <div><span>Paciente</span>${esc(a.paciente)}</div>
        <div><span>Código</span><span class="mono" style="font-size:13.5px;letter-spacing:0;text-transform:none;color:inherit">${a.paciente_codigo}</span></div>
        <div><span>Idade · sexo</span>${a.idade ?? "—"} anos · ${a.sexo}</div>
        <div><span>Coleta</span>${dataHora(a.coletado_em)}</div>
      </div>
      ${secoes}
      <div class="assinaturas">
        <div>Analistas: ${a.analistas.map(esc).join(", ") || "—"}</div>
        <div>Conferido por: ${liberado ? esc(a.conferido_por_nome) + " · " + dataHora(a.conferido_em) : "aguardando conferência"}</div>
      </div>
      <div class="rodape"><span>Documento gerado no BioSample Labs para fins de estágio.</span><span>Sem validade clínica.</span></div>
    </article>`;
}

// ------------------------------------------------------------
// SETOR
// ------------------------------------------------------------

async function telaSetor(setorId) {
  const setor = estado.catalogo.setores.find(s => s.id === setorId);
  const fila = (await api(`/api/atendimentos?setor=${setorId}`)).filter(a => ["COLETADO", "EM_ANALISE"].includes(a.status));
  const daSemana = new Set(estado.estagio.exames_semana);

  conteudo.innerHTML = `
    <div class="cabeca"><div class="titulo"><span class="sobre">Setor laboratorial</span><h1>${setor.nome}</h1><p>${setor.resumo}</p></div></div>
    <div class="secao" style="margin-top:0"><h2>Fila da bancada</h2><span style="color:var(--suave);font-size:14px">${fila.length} atendimento(s)</span></div>
    <div class="lista">${fila.length ? fila.map(itemAtendimento).join("") : `<div class="cartao vazio" style="padding:22px">Nenhuma amostra esperando neste setor.</div>`}</div>
    <div class="secao"><h2>Exames do setor</h2></div>
    <div class="lista">${setor.exames.map(e => `
      <details class="cartao" style="padding:4px 16px">
        <summary style="display:flex;gap:12px;align-items:center;padding:12px 0;cursor:pointer;list-style:none">${tubo(corTubo(e), 34)}<span style="flex:1"><b>${e.nome}</b><br><small style="color:var(--suave)">${estado.catalogo.tubos[e.tubo].nome} · ${e.parametros.length} parâmetros · ~${e.prazo_min} min de bancada</small></span>${daSemana.has(e.id) ? '<span class="status EM_ANALISE">da semana</span>' : ""}</summary>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:12px">${e.parametros.map(p => `<tr style="border-top:1px solid var(--linha)"><td style="padding:8px 0">${p.nome}${p.tipo === "calculado" ? ` <small class="mono" style="color:var(--ambar)">= ${p.formula}</small>` : ""}</td><td class="mono" style="text-align:right;color:var(--suave);font-size:12.5px">${["numero", "calculado"].includes(p.tipo) ? (p.ref && !Array.isArray(p.ref) ? `F ${textoReferencia(p.ref.F, "", p.casas)} · M ${textoReferencia(p.ref.M, "", p.casas)}` : textoReferencia(p.ref, "", p.casas)) + " " + (p.unidade || "") : p.tipo === "opcao" ? p.opcoes.slice(0, 3).join(" / ") + (p.opcoes.length > 3 ? "…" : "") : ""}</td></tr>`).join("")}</table>
      </details>`).join("")}</div>`;
}

// ------------------------------------------------------------
// BIBLIOTECA
// ------------------------------------------------------------

function telaBiblioteca() {
  const tubos = Object.entries(estado.catalogo.tubos).map(([id, t]) => {
    const exames = estado.catalogo.setores.flatMap(s => s.exames).filter(e => e.tubo === id).map(e => e.nome);
    return `<div class="cartao pad" style="display:flex;gap:14px;align-items:center">${tubo(t.tampa, 60)}<div><b>${t.nome}</b><div style="color:var(--suave);font-size:14px">${t.amostra}</div><small style="color:var(--apagado)">${exames.join(", ")}</small></div></div>`;
  }).join("");

  const linhas = estado.catalogo.setores.flatMap(s => s.exames.flatMap(e => e.parametros
    .filter(p => p.ref)
    .map(p => ({ setor: s.nome, exame: e.nome, nome: p.nome, ref: p.ref, unidade: p.unidade }))));

  conteudo.innerHTML = `
    <div class="cabeca"><div class="titulo"><span class="sobre">Estudo</span><h1>Biblioteca</h1><p>Valores de referência didáticos (adulto) e o guia de tubos de coleta usado no laboratório.</p></div></div>
    <div class="secao" style="margin-top:0"><h2>Qual tubo usar</h2></div>
    <div class="setores" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${tubos}</div>
    <div class="secao"><h2>Valores de referência</h2></div>
    <label class="busca" style="display:block;margin-bottom:12px">${icone("busca")}<input class="entrada" type="search" id="busca-ref" placeholder="Hemoglobina, TGO, glicose…"></label>
    <div class="cartao" style="overflow:hidden"><table style="width:100%;border-collapse:collapse;font-size:14px" id="tabela-ref"></table></div>`;

  const desenhar = termo => {
    const t = termo.trim().toLowerCase();
    document.getElementById("tabela-ref").innerHTML = linhas
      .filter(l => !t || (l.nome + l.exame + l.setor).toLowerCase().includes(t))
      .map(l => `<tr style="border-top:1px solid var(--linha)"><td style="padding:10px 14px"><b style="font-weight:600">${l.nome}</b><br><small style="color:var(--apagado)">${l.exame}</small></td>
        <td class="mono" style="padding:10px 14px;text-align:right;font-size:12.5px;color:var(--suave)">${Array.isArray(l.ref) ? textoReferencia(l.ref, l.unidade) : `F ${textoReferencia(l.ref.F)}<br>M ${textoReferencia(l.ref.M)} ${l.unidade}`}</td></tr>`).join("");
  };
  document.getElementById("busca-ref").oninput = e => desenhar(e.target.value);
  desenhar("");
}

// ------------------------------------------------------------
// ESTAGIO E GRUPOS
// ------------------------------------------------------------

async function telaEstagio() {
  const grupos = await api("/api/grupos");
  const e = estado.estagio;
  const todosExames = estado.catalogo.setores.flatMap(s => s.exames);

  const cartaoGrupo = g => `
    <div class="cartao pad">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><h2>${esc(g.nome)}</h2><small style="color:var(--apagado)">${esc(g.faculdade || "")}</small></div>
      <ul style="list-style:none;padding:0;margin:12px 0 0;display:grid;gap:8px">${g.membros.map(m => `
        <li style="display:flex;align-items:center;gap:10px"><span class="avatar" style="width:32px;height:32px;font-size:12px;${m.papel === "PACIENTE" ? "background:#F3D6CF" : ""}">${iniciais(m.nome)}</span>${esc(m.nome)}
          <span class="status ${m.papel === "PACIENTE" ? "SOLICITADO" : "COLETADO"}" style="margin-left:auto">${m.papel === "PACIENTE" ? "paciente" : "analista"}</span></li>`).join("")}</ul>
    </div>`;

  conteudo.innerHTML = `
    <div class="cabeca"><div class="titulo"><span class="sobre">Estágio</span><h1>Semana ${e.semana}</h1>
      <p>O papel de paciente roda sozinho a cada semana. Ninguém precisa lembrar de quem é a vez.</p></div>
      ${supervisor() ? "" : `<button class="btn primario" id="novo-grupo">${icone("mais", 18)}Montar grupo</button>`}</div>
    ${supervisor() ? `
      <div class="cartao pad" style="margin-bottom:18px"><h2>Configurar a semana</h2>
        <form id="form-estagio" class="grade-campos" style="margin-top:14px">
          <div class="grade-campos duas">
            <label class="campo"><span>Início do estágio</span><input class="entrada" type="date" name="inicio" value="${e.inicio || ""}"></label>
            <label class="campo"><span>Recado para os estagiários</span><input class="entrada" name="recado" value="${esc(e.recado || "")}" placeholder="Ex.: tragam jaleco e óculos na quinta"></label>
          </div>
          <div class="campo"><span>Exames liberados nesta semana</span><div class="opcoes">${todosExames.map(x => `<label><input type="checkbox" name="exames_semana" value="${x.id}" ${e.exames_semana.includes(x.id) ? "checked" : ""}><span>${x.nome}</span></label>`).join("")}</div></div>
          <button class="btn primario" type="submit" style="justify-self:start">Salvar semana</button>
        </form></div>` : ""}
    <div class="secao" style="margin-top:0"><h2>Grupos</h2></div>
    <div class="setores" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">${grupos.map(cartaoGrupo).join("") || `<div class="cartao vazio">Nenhum grupo montado ainda.</div>`}</div>`;

  document.getElementById("form-estagio")?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const form = new FormData(ev.target);
    estado.estagio = await api("/api/estagio", { method: "PUT", body: { inicio: form.get("inicio") || null, recado: form.get("recado"), exames_semana: form.getAll("exames_semana") } });
    montarPlantao();
    toast("Semana atualizada para os estagiários.");
    telaEstagio();
  });

  document.getElementById("novo-grupo")?.addEventListener("click", () => {
    const corpo = abrirFolha("Montar grupo", `
      <form class="grade-campos"><div id="msg-grupo"></div>
        <label class="campo"><span>Nome do grupo</span><input class="entrada" name="nome" placeholder="Grupo 3" required></label>
        <label class="campo"><span>Faculdade</span><input class="entrada" name="faculdade" value="${esc(estado.eu.faculdade || "")}"></label>
        <label class="campo"><span>E-mail dos colegas</span><textarea class="entrada" name="emails" placeholder="um por linha"></textarea><small>Eles precisam já ter conta confirmada.</small></label>
        <button class="btn primario bloco" type="submit">Criar grupo</button></form>`);
    corpo.querySelector("form").onsubmit = async ev => {
      ev.preventDefault();
      const dados = Object.fromEntries(new FormData(ev.target));
      dados.emails = dados.emails.split(/[\s,;]+/).filter(Boolean);
      try {
        await api("/api/grupos", { method: "POST", body: dados });
        folha.close();
        estado.eu = await api("/api/eu");
        montarPlantao();
        toast("Grupo criado.");
        telaEstagio();
      } catch (erro) { corpo.querySelector("#msg-grupo").innerHTML = `<div class="aviso erro">${esc(erro.message)}</div>`; }
    };
  });
}

// ------------------------------------------------------------
// MAIS (menu do celular)
// ------------------------------------------------------------

function telaMais() {
  const eu = estado.eu;
  const link = (href, ic, texto, extra = "") => `<a class="cartao item" href="${href}" style="grid-template-columns:auto 1fr auto">${ic}<div class="linha1">${texto}</div>${extra || icone("seta", 18)}</a>`;

  conteudo.innerHTML = `
    <div class="cartao pad" style="display:flex;gap:14px;align-items:center;margin-bottom:18px">
      <span class="avatar" style="width:52px;height:52px;font-size:18px">${iniciais(eu.nome)}</span>
      <div style="min-width:0"><b style="font-size:17px">${esc(eu.nome)}</b><div style="color:var(--suave);font-size:14px;overflow-wrap:anywhere">${esc(eu.email)}</div><small style="color:var(--apagado)">${supervisor() ? "Biomédico responsável" : esc(eu.faculdade || "Estagiário")}</small></div>
    </div>
    <div class="lista">
      ${supervisor() ? link("#/conferencia", icone("conferencia"), "Conferência de laudos") : ""}
      ${link("#/estagio", icone("estagio"), "Estágio e grupos")}
      ${link("#/biblioteca", icone("biblioteca"), "Biblioteca")}
    </div>
    <div class="secao"><h2>Setores</h2></div>
    <div class="lista">${estado.catalogo.setores.map(s => link(`#/setor/${s.id}`, tubo(corTubo(s.exames[0]), 30), s.nome)).join("")}</div>
    <button class="btn contorno bloco" style="margin-top:22px" id="sair-mais">${icone("sair", 18)}Sair</button>`;
  document.getElementById("sair-mais").onclick = sair;
}

// ------------------------------------------------------------
// ROTEADOR
// ------------------------------------------------------------

async function rotear() {
  const [caminho, query] = (location.hash.slice(2) || "painel").split("?");
  const partes = caminho.split("/");
  const params = new URLSearchParams(query || "");

  if (caminho === "novo") {
    history.replaceState(null, "", "#/atendimentos");
    marcarMenu("atendimentos");
    await telaAtendimentos(params);
    return novoAtendimento();
  }

  marcarMenu(caminho);
  window.scrollTo(0, 0);

  try {
    if (partes[0] === "painel") await telaPainel();
    else if (partes[0] === "pacientes") await telaPacientes();
    else if (partes[0] === "atendimentos") await telaAtendimentos(params);
    else if (partes[0] === "conferencia") await telaAtendimentos(new URLSearchParams("status=EM_CONFERENCIA"), "Conferência");
    else if (partes[0] === "atendimento") await telaAtendimento(partes[1]);
    else if (partes[0] === "bancada") await telaBancada(partes[1], partes[2]);
    else if (partes[0] === "laudo") await telaLaudo(partes[1]);
    else if (partes[0] === "setor") await telaSetor(partes[1]);
    else if (partes[0] === "biblioteca") telaBiblioteca();
    else if (partes[0] === "estagio") await telaEstagio();
    else if (partes[0] === "mais") telaMais();
    else location.hash = "#/painel";
  } catch (erro) {
    conteudo.innerHTML = `<div class="cartao vazio"><h3>Não deu para abrir esta tela</h3>${esc(erro.message)}<br><a class="btn contorno" href="#/painel">Voltar ao painel</a></div>`;
  }

  if (supervisor()) {
    const fila = await api("/api/atendimentos?status=EM_CONFERENCIA").catch(() => []);
    const cont = document.getElementById("cont-conferencia");
    if (cont) cont.textContent = fila.length || "";
  }
}

async function iniciar() {
  [estado.eu, estado.catalogo, estado.estagio] = await Promise.all([api("/api/eu"), api("/api/catalogo"), api("/api/estagio")]);
  estado.catalogo.setores.forEach(s => s.exames.forEach(e => { estado.exames[e.id] = { ...e, setor: s.id, setor_nome: s.nome }; }));
  montarMoldura();
  window.addEventListener("hashchange", rotear);
  rotear();
}

iniciar();
