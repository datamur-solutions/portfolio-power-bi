/*
  DEMONSTRACAO SEM SERVIDOR
  Responde as chamadas /api/ dentro do navegador, com os dados
  de demo-dados.json. As datas andam junto com o dia de hoje e
  o que o visitante faz (entregar, conferir, enviar PDF) fica
  guardado so neste navegador.
*/
(() => {
  const CHAVE = "folio-demo-v1";
  const CONTA = "folio-demo-conta";
  const fetchOriginal = window.fetch.bind(window);
  let base = null;

  window.PERFIS_DEMO = [
    { titulo: "Sócio", nome: "Augusto Ferraz", email: "augusto.ferraz@foliocontabil.com.br" },
    { titulo: "Contadora", nome: "Renata Lopes", email: "renata.lopes@foliocontabil.com.br" },
  ];

  const ler = (chave, padrao) => { try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; } };
  const gravar = (chave, valor) => { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* sem armazenamento */ } };
  const mudancas = () => ler(CHAVE, { entregues: {}, conferidos: {}, documentos: [], execucoes: [] });
  const resposta = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  function hojeLocal() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  /* Leva todas as datas para perto de hoje, mantendo a distancia entre elas */
  function deslocar(dados) {
    const dias = Math.round((new Date(hojeLocal()) - new Date(dados.hoje)) / 864e5);
    const ms = dias * 864e5;
    const data = /^\d{4}-\d{2}-\d{2}$/;
    const momento = /^\d{4}-\d{2}-\d{2}T/;
    const mover = (v) => {
      if (typeof v !== "string") return v;
      if (momento.test(v)) return new Date(new Date(v).getTime() + ms).toISOString();
      if (data.test(v)) return new Date(new Date(v + "T12:00:00Z").getTime() + ms).toISOString().slice(0, 10);
      return v;
    };
    const percorrer = (x) => {
      if (Array.isArray(x)) return x.map(percorrer);
      if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === "campos" ? v : percorrer(v)]));
      return mover(x);
    };
    const novo = percorrer(dados);
    /* competencia continua sendo primeiro dia do mes */
    for (const lista of [novo.obrigacoes, novo.honorarios, novo.pendencias, novo.documentos]) {
      lista.forEach((item) => { if (item.competencia) item.competencia = item.competencia.slice(0, 8) + "01"; });
    }
    return novo;
  }

  async function carregarBase() {
    if (!base) {
      const r = await fetchOriginal("static/demo-dados.json");
      base = deslocar(await r.json());
    }
    return base;
  }

  function conta() {
    return ler(CONTA, null);
  }

  async function montarDados() {
    const d = structuredClone(await carregarBase());
    const m = mudancas();
    const agora = new Date().toISOString();
    d.documentos = d.documentos.filter((x) => x.recebido_em <= agora);
    d.execucoes = d.execucoes.filter((x) => x.inicio <= agora);
    d.obrigacoes.forEach((o) => { if (m.entregues[o.id]) Object.assign(o, m.entregues[o.id]); });
    d.documentos.forEach((x) => { if (m.conferidos[x.id]) Object.assign(x, m.conferidos[x.id]); });
    d.documentos = [...m.documentos.map((x) => Object.assign(x, m.conferidos[x.id] || {})), ...d.documentos];
    d.execucoes = [...m.execucoes, ...d.execucoes];
    d.atualizado_em = agora;
    if (conta()?.perfil !== "SOCIO") {
      d.clientes.forEach((c) => { c.honorario = null; });
      d.honorarios = [];
    }
    delete d.contas;
    return d;
  }

  function tipoPeloNome(nome) {
    const n = nome.toLowerCase();
    if (/boleto/.test(n)) return "BOLETO";
    if (/extrato/.test(n)) return "EXTRATO";
    if (/holerite|folha/.test(n)) return "HOLERITE";
    if (/das|darf|guia|fgts/.test(n)) return "GUIA";
    if (/servi|nfs/.test(n)) return "NFSE";
    if (/recibo/.test(n)) return "RECIBO";
    return "NFE";
  }

  const RESUMO = {
    NFE: "Nota fiscal de compra de mercadorias, emitida por Distribuidora Norte.",
    NFSE: "Nota de serviço de manutenção emitida para a empresa.",
    BOLETO: "Boleto de energia elétrica com vencimento no dia 20.",
    EXTRATO: "Extrato bancário do mês da conta movimento.",
    HOLERITE: "Holerites da folha do mês, 6 funcionários.",
    GUIA: "Guia de imposto da competência do mês anterior.",
    RECIBO: "Recibo de pagamento de aluguel.",
  };

  async function responder(caminho, opcoes) {
    const metodo = (opcoes.method || "GET").toUpperCase();
    const corpo = typeof opcoes.body === "string" ? JSON.parse(opcoes.body) : null;
    const d = await carregarBase();

    if (caminho === "/api/auth/entrar") {
      const achada = d.contas.find((c) => c.email === String(corpo.email || "").trim().toLowerCase());
      if (!achada || corpo.senha !== "folio2026") return resposta({ detail: "E-mail ou senha incorretos." }, 401);
      gravar(CONTA, achada);
      return resposta({ ok: true });
    }
    if (caminho === "/api/auth/sair") { localStorage.removeItem(CONTA); return resposta({ ok: true }); }
    if (!conta()) return resposta({ detail: "Sessão expirada. Entre novamente." }, 401);
    if (caminho === "/api/eu") return resposta(conta());
    if (caminho === "/api/dados") return resposta(await montarDados());

    const m = mudancas();
    let achado;

    if ((achado = caminho.match(/^\/api\/obrigacoes\/(\d+)\/entregar$/))) {
      const id = Number(achado[1]);
      m.entregues[id] = { id, status: "ENTREGUE", entregue_em: new Date().toISOString(), entregue_por: conta().id };
      gravar(CHAVE, m);
      return resposta(m.entregues[id]);
    }

    if ((achado = caminho.match(/^\/api\/documentos\/(\d+)\/conferir$/))) {
      const id = Number(achado[1]);
      m.conferidos[id] = { id, status: "CONFERIDO", cliente_id: corpo.cliente_id, tipo: corpo.tipo, valor: corpo.valor, conferido_em: new Date().toISOString(), conferido_por: conta().id };
      gravar(CHAVE, m);
      return resposta(m.conferidos[id]);
    }

    if (caminho === "/api/documentos/enviar" && metodo === "POST") {
      const arquivo = opcoes.body.get("arquivo");
      await espera(2600);
      const tipo = tipoPeloNome(arquivo.name);
      const cliente = d.clientes[Math.floor(Math.random() * d.clientes.length)];
      const hoje = hojeLocal();
      const vence = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
      const documento = {
        id: 900000 + m.documentos.length + 1, cliente_id: cliente.id, arquivo: arquivo.name, origem: "UPLOAD", tipo,
        cnpj_emitente: "12345678000195", valor: ["EXTRATO"].includes(tipo) ? null : Math.round(Math.random() * 480000) / 100 + 90,
        vencimento: ["BOLETO", "GUIA"].includes(tipo) ? vence : null, competencia: hoje.slice(0, 8) + "01",
        resumo: RESUMO[tipo], campos: { numero: String(Math.floor(Math.random() * 90000) + 10000), cnpj_destinatario: cliente.cnpj },
        confianca: 0.94, status: "PRONTO", lido_por: "IA", recebido_em: new Date().toISOString(), conferido_em: null, conferido_por: null,
      };
      m.documentos.unshift(documento);
      gravar(CHAVE, m);
      return resposta(documento);
    }

    if ((achado = caminho.match(/^\/api\/robos\/(\w+)\/rodar$/))) {
      if (conta().perfil !== "SOCIO") return resposta({ detail: "Só o sócio pode fazer isso." }, 403);
      const ia = achado[1] === "leitor_documentos";
      const agora = new Date();
      m.execucoes.unshift({
        id: 800000 + m.execucoes.length + 1, robo: achado[1], inicio: agora.toISOString(), fim: new Date(agora.getTime() + 40000).toISOString(),
        status: "OK", itens: ia ? 0 : 12, minutos_poupados: ia ? 0 : 42,
        resumo: ia ? "Nenhum documento novo na caixa documentos@" : "0 obrigações criadas, 5 pendências baixadas, 6 clientes cobrados, 2 certificados vencendo",
      });
      gravar(CHAVE, m);
      return resposta({ ok: true });
    }

    return resposta({ detail: "Não disponível na demonstração." }, 404);
  }

  window.fetch = (entrada, opcoes = {}) => {
    const url = typeof entrada === "string" ? entrada : entrada.url;
    const caminho = new URL(url, location.href).pathname.replace(/^.*?(\/api\/)/, "/api/");
    if (!/\/api\//.test(url)) return fetchOriginal(entrada, opcoes);
    return responder(caminho, opcoes).catch((erro) => resposta({ detail: erro.message }, 500));
  };
})();
