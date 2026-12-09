// Demonstração estática: responde as chamadas /api/ dentro do navegador,
// com os mesmos formatos do backend. Os dados ficam no localStorage de
// quem está testando e podem ser restaurados a qualquer momento.

(function () {
  const CHAVE = "biosample-demo-v1";
  const SENHA = "biosample2026";
  const fetchOriginal = window.fetch.bind(window);
  let banco = null;
  let catalogo = null;

  // ------------------------------------------------------------
  // DADOS
  // ------------------------------------------------------------

  async function carregar() {
    if (banco) return;
    catalogo = await (await fetchOriginal("static/catalogo_exames.json")).json();
    const salvo = localStorage.getItem(CHAVE);
    if (salvo) { banco = JSON.parse(salvo); return; }

    const inicial = await (await fetchOriginal("static/demo-dados.json")).json();
    // Traz as datas do exemplo para perto de hoje.
    const deslocamento = Date.now() - new Date(inicial.gerado_em).getTime();
    const mover = v => v && /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(new Date(v).getTime() + deslocamento).toISOString() : v;
    for (const tabela of ["atendimentos", "eventos", "pacientes", "grupos"]) {
      inicial[tabela].forEach(linha => Object.keys(linha).forEach(k => { linha[k] = mover(linha[k]); }));
    }
    const inicio = inicial.configuracao.find(c => c.chave === "inicio_estagio");
    if (inicio) inicio.valor = new Date(new Date(inicio.valor).getTime() + deslocamento).toISOString().slice(0, 10);

    banco = { ...inicial, sessao: null };
    salvar();
  }

  function salvar() { localStorage.setItem(CHAVE, JSON.stringify(banco)); }
  const agora = () => new Date().toISOString();
  const proximoId = tabela => Math.max(0, ...banco[tabela].map(l => l.id || 0)) + 1;
  const usuario = id => banco.usuarios.find(u => u.id === id);
  const config = (chave, padrao) => banco.configuracao.find(c => c.chave === chave)?.valor ?? padrao;
  const exame = id => { for (const s of catalogo.setores) for (const e of s.exames) if (e.id === id) return { ...e, setor: s.id }; return null; };

  function erro(status, detail) { return { status, corpo: { detail } }; }
  function eu() { const s = banco.sessao && usuario(banco.sessao); if (!s) throw erro(401, "Sessão expirada."); return s; }

  function idade(nascimento) {
    if (!nascimento) return null;
    const n = new Date(nascimento + "T12:00"), h = new Date();
    return h.getFullYear() - n.getFullYear() - (h < new Date(h.getFullYear(), n.getMonth(), n.getDate()) ? 1 : 0);
  }

  function semana() {
    const inicio = config("inicio_estagio");
    return inicio ? Math.max(1, Math.floor((Date.now() - new Date(inicio + "T00:00")) / 6048e5) + 1) : 1;
  }

  function evento(atendimentoId, acao, detalhe) {
    banco.eventos.push({ id: proximoId("eventos"), atendimento_id: atendimentoId, usuario_id: banco.sessao, acao, detalhe, criado_em: agora() });
  }

  // ------------------------------------------------------------
  // ROTAS (as mesmas do app/main.py)
  // ------------------------------------------------------------

  function grupos() {
    const s = semana();
    return banco.grupos.map(g => {
      const membros = banco.grupo_membros.filter(m => m.grupo_id === g.id).sort((a, b) => a.ordem - b.ordem)
        .map((m, i, todos) => ({ id: m.usuario_id, nome: usuario(m.usuario_id).nome, papel: i === (s - 1) % todos.length ? "PACIENTE" : "ANALISTA" }));
      return { id: g.id, nome: g.nome, faculdade: g.faculdade, membros };
    });
  }

  function listarAtendimentos(q) {
    const busca = (q.get("busca") || "").toLowerCase();
    return banco.atendimentos.map(a => {
      const p = banco.pacientes.find(x => x.id === a.paciente_id);
      const exames = banco.atendimento_exames.filter(e => e.atendimento_id === a.id);
      return { id: a.id, protocolo: a.protocolo, status: a.status, criado_em: a.criado_em, paciente_id: p.id, paciente: p.nome,
               paciente_codigo: p.codigo, sexo: p.sexo, exames: exames.map(e => e.exame), concluidos: exames.filter(e => e.concluido).length };
    })
      .filter(a => !busca || (a.paciente + a.protocolo + a.paciente_codigo).toLowerCase().includes(busca))
      .filter(a => !q.get("status") || a.status === q.get("status"))
      .filter(a => !q.get("data") || a.criado_em.slice(0, 10) === q.get("data"))
      .filter(a => !q.get("setor") || a.exames.some(e => exame(e)?.setor === q.get("setor")))
      .sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  }

  function detalhe(id) {
    const a = banco.atendimentos.find(x => x.id === id);
    if (!a) throw erro(404, "Atendimento não encontrado.");
    const p = banco.pacientes.find(x => x.id === a.paciente_id);
    const nome = uid => usuario(uid)?.nome || null;
    const exames = banco.atendimento_exames.filter(e => e.atendimento_id === id)
      .map(e => ({ exame: e.exame, valores: e.valores, observacao: e.observacao, concluido: e.concluido, atualizado_em: e.atualizado_em, atualizado_por: nome(e.atualizado_por) }));
    return {
      ...a, paciente: p.nome, paciente_codigo: p.codigo, sexo: p.sexo, nascimento: p.nascimento, idade: idade(p.nascimento),
      solicitado_por_nome: nome(a.solicitado_por), coletado_por_nome: nome(a.coletado_por), conferido_por_nome: nome(a.conferido_por),
      exames, analistas: [...new Set(exames.map(e => e.atualizado_por).filter(Boolean))].sort(),
      eventos: banco.eventos.filter(e => e.atendimento_id === id).sort((x, y) => x.criado_em.localeCompare(y.criado_em))
        .map(e => ({ acao: e.acao, detalhe: e.detalhe, criado_em: e.criado_em, usuario: nome(e.usuario_id) })),
    };
  }

  function mudar(id, permitidos, mensagem) {
    const a = banco.atendimentos.find(x => x.id === id);
    if (!a) throw erro(404, "Atendimento não encontrado.");
    if (!permitidos.includes(a.status)) throw erro(409, mensagem);
    return a;
  }

  const rotas = [
    ["POST", /^\/api\/auth\/entrar$/, (_, c) => {
      const u = banco.usuarios.find(x => x.email === (c.email || "").trim().toLowerCase());
      if (!u || c.senha !== (u.senha || SENHA)) throw erro(401, "E-mail ou senha incorretos.");
      if (u.confirmado === false) throw erro(403, "Confirme seu e-mail antes de entrar. Procure o link na caixa de entrada.");
      banco.sessao = u.id; return { ok: true };
    }],
    ["POST", /^\/api\/auth\/cadastro$/, (_, c) => {
      const email = (c.email || "").trim().toLowerCase();
      if ((c.nome || "").trim().split(/\s+/).length < 2) throw erro(400, "Informe nome e sobrenome.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw erro(400, "E-mail inválido.");
      if ((c.senha || "").length < 8 || !/\d/.test(c.senha) || !/[a-z]/i.test(c.senha)) throw erro(400, "A senha precisa de 8 caracteres, com letras e números.");
      if (banco.usuarios.some(u => u.email === email && u.confirmado !== false)) throw erro(409, "Já existe uma conta com este e-mail. Use “Entrar”.");
      banco.usuarios = banco.usuarios.filter(u => u.email !== email);
      banco.usuarios.push({ id: proximoId("usuarios"), nome: c.nome.trim(), email, perfil: "ESTAGIARIO", faculdade: c.faculdade || null, confirmado: false, senha: c.senha });
      return { ok: true, email };
    }],
    ["POST", /^\/api\/auth\/reenviar$/, () => ({ ok: true })],
    ["POST", /^\/api\/auth\/sair$/, () => { banco.sessao = null; salvar(); return { ok: true }; }],
    ["GET", /^\/api\/eu$/, () => {
      const u = eu();
      return { id: u.id, nome: u.nome, email: u.email, perfil: u.perfil, faculdade: u.faculdade, grupo: grupos().find(g => g.membros.some(m => m.id === u.id)) || null };
    }],
    ["GET", /^\/api\/catalogo$/, () => (eu(), catalogo)],
    ["GET", /^\/api\/estagio$/, () => (eu(), { inicio: config("inicio_estagio"), semana: semana(), exames_semana: config("exames_semana", []), recado: config("recado_supervisor", "") })],
    ["PUT", /^\/api\/estagio$/, (_, c) => {
      if (eu().perfil !== "SUPERVISOR") throw erro(403, "Só o biomédico responsável pode fazer isso.");
      const grava = (chave, valor) => { banco.configuracao = banco.configuracao.filter(x => x.chave !== chave).concat({ chave, valor }); };
      grava("inicio_estagio", c.inicio); grava("exames_semana", c.exames_semana || []); grava("recado_supervisor", c.recado || "");
      return { inicio: c.inicio, semana: semana(), exames_semana: c.exames_semana || [], recado: c.recado || "" };
    }],
    ["GET", /^\/api\/grupos$/, () => (eu(), grupos())],
    ["POST", /^\/api\/grupos$/, (_, c) => {
      const u = eu();
      if (!(c.nome || "").trim()) throw erro(400, "Dê um nome ao grupo.");
      const membros = (c.emails || []).map(e => banco.usuarios.find(x => x.email === e.toLowerCase()));
      if (membros.some(m => !m)) throw erro(400, "Algum e-mail não tem conta confirmada.");
      const id = proximoId("grupos");
      banco.grupos.push({ id, nome: c.nome.trim(), faculdade: c.faculdade || null, criado_por: u.id, criado_em: agora() });
      [u, ...membros.filter(m => m.id !== u.id)].forEach((m, ordem) => banco.grupo_membros.push({ grupo_id: id, usuario_id: m.id, ordem }));
      return { id };
    }],
    ["GET", /^\/api\/pacientes$/, q => {
      eu();
      const busca = (q.get("busca") || "").toLowerCase(), arquivados = q.get("arquivados") === "true";
      return banco.pacientes.filter(p => !!p.arquivado === arquivados && (p.nome + p.codigo).toLowerCase().includes(busca))
        .sort((a, b) => b.criado_em.localeCompare(a.criado_em))
        .map(p => ({ ...p, idade: idade(p.nascimento), grupo: banco.grupos.find(g => g.id === p.grupo_id)?.nome || null,
                     atendimentos: banco.atendimentos.filter(a => a.paciente_id === p.id).length }));
    }],
    ["POST", /^\/api\/pacientes$/, (_, c) => {
      const u = eu();
      if ((c.nome || "").trim().length < 3) throw erro(400, "Informe o nome do paciente.");
      if (!["F", "M"].includes(c.sexo)) throw erro(400, "Informe o sexo biológico: ele define os valores de referência.");
      const id = proximoId("pacientes"), codigo = `PAC-${String(banco.pacientes.length + 1).padStart(4, "0")}`;
      banco.pacientes.push({ id, codigo, nome: c.nome.trim(), nascimento: c.nascimento || null, sexo: c.sexo, grupo_id: c.grupo_id || null,
                             observacoes: c.observacoes || null, arquivado: false, criado_por: u.id, criado_em: agora() });
      return { id, codigo };
    }],
    ["POST", /^\/api\/pacientes\/(\d+)\/arquivar$/, (_, c, [id]) => {
      eu(); banco.pacientes.find(p => p.id === +id).arquivado = c.arquivar !== false; return { ok: true };
    }],
    ["GET", /^\/api\/painel$/, () => {
      eu();
      const at = banco.atendimentos;
      const conta = s => at.filter(a => a.status === s).length;
      const recentes = [...banco.eventos].sort((a, b) => b.criado_em.localeCompare(a.criado_em)).slice(0, 8).map(e => {
        const a = at.find(x => x.id === e.atendimento_id);
        return { acao: e.acao, detalhe: e.detalhe, criado_em: e.criado_em, usuario: usuario(e.usuario_id)?.nome, atendimento_id: a.id,
                 protocolo: a.protocolo, paciente: banco.pacientes.find(p => p.id === a.paciente_id).nome };
      });
      return { pacientes: banco.pacientes.filter(p => !p.arquivado).length, atendimentos: at.length, laudos: conta("LIBERADO"),
               em_andamento: at.length - conta("LIBERADO"), aguardando_supervisor: conta("EM_CONFERENCIA"),
               esteira: ["SOLICITADO", "COLETADO", "EM_ANALISE", "EM_CONFERENCIA", "LIBERADO"].map(s => ({ status: s, total: conta(s) })), recentes };
    }],
    ["GET", /^\/api\/atendimentos$/, q => (eu(), listarAtendimentos(q))],
    ["POST", /^\/api\/atendimentos$/, (_, c) => {
      const u = eu();
      if (!c.paciente_id) throw erro(400, "Escolha o paciente.");
      if (!(c.exames || []).length) throw erro(400, "Solicite pelo menos um exame.");
      const id = proximoId("atendimentos");
      const protocolo = `${String(new Date().getFullYear()).slice(2)}-${String(banco.atendimentos.length + 1).padStart(5, "0")}`;
      banco.atendimentos.push({ id, protocolo, paciente_id: c.paciente_id, status: "SOLICITADO", jejum_horas: +c.jejum_horas || null,
                                medicamentos: c.medicamentos || null, observacao: c.observacao || null, solicitado_por: u.id, criado_em: agora() });
      c.exames.forEach(e => banco.atendimento_exames.push({ id: proximoId("atendimento_exames"), atendimento_id: id, exame: e, valores: {}, concluido: false }));
      evento(id, "SOLICITADO", `${c.exames.length} exame(s) solicitado(s)`);
      return { id, protocolo };
    }],
    ["GET", /^\/api\/atendimentos\/(\d+)$/, (_, __, [id]) => (eu(), detalhe(+id))],
    ["POST", /^\/api\/atendimentos\/(\d+)\/coleta$/, (_, __, [id]) => {
      const a = mudar(+id, ["SOLICITADO"], "A coleta deste atendimento já foi registrada.");
      Object.assign(a, { status: "COLETADO", coletado_em: agora(), coletado_por: eu().id });
      evento(a.id, "COLETADO", "Amostras coletadas e etiquetadas"); return { ok: true };
    }],
    ["PUT", /^\/api\/atendimentos\/(\d+)\/exames\/(\w+)$/, (_, c, [id, ex]) => {
      const a = mudar(+id, ["COLETADO", "EM_ANALISE"], "Só dá para lançar resultado depois da coleta e antes da conferência.");
      const info = exame(ex);
      const avisos = conferirRegras(info, c.valores || {});
      if (c.concluido && avisos.length) throw erro(400, avisos[0]);
      const reg = banco.atendimento_exames.find(e => e.atendimento_id === a.id && e.exame === ex);
      Object.assign(reg, { valores: c.valores || {}, observacao: c.observacao || null, concluido: !!c.concluido, atualizado_por: eu().id, atualizado_em: agora() });
      a.status = "EM_ANALISE";
      evento(a.id, "RESULTADO", `${info.nome}: ${c.concluido ? "concluído" : "rascunho salvo"}`); return { ok: true };
    }],
    ["POST", /^\/api\/atendimentos\/(\d+)\/enviar$/, (_, __, [id]) => {
      const a = mudar(+id, ["EM_ANALISE"], "O atendimento não está na bancada.");
      if (banco.atendimento_exames.some(e => e.atendimento_id === a.id && !e.concluido)) throw erro(409, "Conclua todos os exames antes de enviar para conferência.");
      Object.assign(a, { status: "EM_CONFERENCIA", enviado_em: agora() });
      evento(a.id, "EM_CONFERENCIA", "Enviado para conferência do biomédico responsável"); return { ok: true };
    }],
    ["POST", /^\/api\/atendimentos\/(\d+)\/conferencia$/, (_, c, [id]) => {
      if (eu().perfil !== "SUPERVISOR") throw erro(403, "Só o biomédico responsável pode fazer isso.");
      const a = mudar(+id, ["EM_CONFERENCIA"], "O atendimento não está aguardando conferência.");
      if (c.decisao === "DEVOLVER" && !(c.comentario || "").trim()) throw erro(400, "Explique o que precisa ser corrigido.");
      if (c.decisao === "LIBERAR") {
        Object.assign(a, { status: "LIBERADO", conferido_em: agora(), conferido_por: eu().id, comentario_supervisor: c.comentario || null });
        evento(a.id, "LIBERADO", c.comentario || "Laudo liberado");
      } else {
        Object.assign(a, { status: "EM_ANALISE", comentario_supervisor: c.comentario });
        banco.atendimento_exames.filter(e => e.atendimento_id === a.id).forEach(e => { e.concluido = false; });
        evento(a.id, "DEVOLVIDO", c.comentario);
      }
      return { ok: true };
    }],
  ];

  window.fetch = async function (entrada, opcoes = {}) {
    const url = new URL(typeof entrada === "string" ? entrada : entrada.url, location.href);
    if (!url.pathname.includes("/api/")) return fetchOriginal(entrada, opcoes);

    await carregar();
    const caminho = url.pathname.slice(url.pathname.indexOf("/api/"));
    const metodo = (opcoes.method || "GET").toUpperCase();
    const corpo = opcoes.body ? JSON.parse(opcoes.body) : {};

    for (const [m, padrao, acao] of rotas) {
      const achou = m === metodo && caminho.match(padrao);
      if (!achou) continue;
      try {
        const resposta = acao(url.searchParams, corpo, achou.slice(1));
        salvar();
        return new Response(JSON.stringify(resposta), { status: 200, headers: { "Content-Type": "application/json" } });
      } catch (e) {
        if (!e.status) throw e;
        return new Response(JSON.stringify(e.corpo), { status: e.status, headers: { "Content-Type": "application/json" } });
      }
    }
    return new Response(JSON.stringify({ detail: "Rota não existe na demonstração." }), { status: 404 });
  };

  // ------------------------------------------------------------
  // FAIXA DA DEMONSTRACAO
  // ------------------------------------------------------------

  function faixa() {
    const naEntrada = !!document.getElementById("form-entrar");
    const barra = document.createElement("div");
    barra.style.cssText = "position:relative;z-index:50;background:#8A5A00;color:#fff;font:500 12.5px/1.4 Inter,system-ui,sans-serif;padding:6px 12px;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;text-align:center";
    barra.innerHTML = naEntrada
      ? 'Demonstração · entre como <button data-demo="mariana.souza@estagio.biosamplelabs.com.br">estagiária</button> ou <button data-demo="helena.vasconcelos@biosamplelabs.com.br">biomédica responsável</button>'
      : 'Demonstração · dados fictícios <button data-restaurar>Restaurar dados</button>';
    barra.querySelectorAll("button").forEach(b => { b.style.cssText = "border:0;background:#fff;color:#5C3C00;border-radius:6px;padding:3px 9px;font:inherit;font-weight:600;cursor:pointer"; });
    document.body.prepend(barra);

    barra.querySelectorAll("[data-demo]").forEach(b => b.onclick = () => {
      document.querySelector("#form-entrar [name=email]").value = b.dataset.demo;
      document.querySelector("#form-entrar [name=senha]").value = SENHA;
      document.querySelector("#form-entrar [type=submit]").click();
    });
    barra.querySelector("[data-restaurar]")?.addEventListener("click", () => { localStorage.removeItem(CHAVE); location.reload(); });

    if (naEntrada) {
      const enviado = document.getElementById("tela-enviado");
      const simular = document.createElement("button");
      simular.className = "btn contorno bloco";
      simular.style.marginTop = "10px";
      simular.textContent = "Simular clique no link do e-mail";
      simular.onclick = async () => {
        await carregar();
        const email = document.getElementById("email-enviado").textContent;
        const u = banco.usuarios.find(x => x.email === email);
        if (u) { u.confirmado = true; salvar(); }
        location.href = "entrar.html?confirmado=1";
      };
      enviado.querySelector("#reenviar").after(simular);
      const dica = document.createElement("p");
      dica.className = "troca";
      dica.textContent = `Na demonstração, qualquer conta de exemplo entra com a senha ${SENHA}.`;
      document.getElementById("tela-entrar").append(dica);
    }
  }

  document.addEventListener("DOMContentLoaded", faixa);
})();
