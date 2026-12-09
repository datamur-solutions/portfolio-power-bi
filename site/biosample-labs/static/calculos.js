// Cálculos da bancada: índices hematimétricos, absolutos, LDL... e a leitura
// de cada valor contra a referência (normal, alto, baixo, crítico).
// As fórmulas vêm do catálogo (ex.: "ht / hm * 10").

function avaliarFormula(formula, valores) {
  let faltou = false;
  const expressao = formula.replace(/[a-z_]+/g, nome => {
    const v = Number(valores[nome]);
    if (valores[nome] === undefined || valores[nome] === "" || Number.isNaN(v)) faltou = true;
    return `(${v})`;
  });

  if (faltou || !/^[\d\s().+\-*/]+$/.test(expressao)) return null;

  const resultado = Function(`"use strict"; return (${expressao});`)();
  return Number.isFinite(resultado) ? resultado : null;
}

function numero(valor) {
  if (valor === undefined || valor === null || valor === "") return null;
  const n = Number(String(valor).replace(",", "."));
  return Number.isNaN(n) ? null : n;
}

// Referência pode ser [min, max] ou { F: [min, max], M: [min, max] }.
function referencia(parametro, sexo) {
  const ref = parametro.ref;
  if (!ref) return null;
  return Array.isArray(ref) ? ref : ref[sexo] || ref.F;
}

function textoReferencia(ref, unidade = "", casas) {
  if (!ref) return "—";
  const [min, max] = ref;
  const u = unidade ? " " + unidade : "";
  if (min === null) return `até ${formatar(max, casas)}${u}`;
  if (max === null) return `acima de ${formatar(min, casas)}${u}`;
  return `${formatar(min, casas)} a ${formatar(max, casas)}${u}`;
}

function formatar(valor, casas) {
  if (valor === null || valor === undefined) return "—";
  const n = Number(valor);
  const c = casas ?? (Number.isInteger(n) ? 0 : 2);
  return n.toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c });
}

function leitura(parametro, valor, sexo) {
  const ref = referencia(parametro, sexo);
  const crit = parametro.critico;

  if (valor === null) return { classe: "", bandeira: "" };

  if (crit && ((crit[0] !== null && valor < crit[0]) || (crit[1] !== null && valor > crit[1]))) {
    return { classe: valor < (crit[0] ?? -Infinity) ? "baixo critico" : "alto critico", bandeira: "crítico" };
  }

  if (!ref) return { classe: "", bandeira: "" };
  if (ref[0] !== null && valor < ref[0]) return { classe: "baixo", bandeira: "baixo" };
  if (ref[1] !== null && valor > ref[1]) return { classe: "alto", bandeira: "alto" };
  return { classe: "normal", bandeira: "" };
}

// Posição do valor na régua: a faixa de referência ocupa o meio (25% a 75%).
function posicaoNaRegua(ref, valor) {
  if (!ref || valor === null) return null;
  let [min, max] = ref;
  if (min === null) min = 0;
  if (max === null) max = min * 2 || 1;
  const largura = max - min || 1;
  const pos = 25 + ((valor - min) / largura) * 50;
  return Math.max(2, Math.min(98, pos));
}

function todosValores(exame, valores) {
  const completos = { ...valores };
  for (const p of exame.parametros) {
    if (p.tipo === "calculado") completos[p.id] = avaliarFormula(p.formula, completos);
  }
  return completos;
}

function conferirRegras(exame, valores) {
  const avisos = [];
  for (const regra of exame.regras || []) {
    if (regra.tipo === "soma") {
      const numeros = regra.campos.map(c => numero(valores[c]));
      if (numeros.every(n => n !== null)) {
        const total = numeros.reduce((a, b) => a + b, 0);
        if (Math.abs(total - regra.total) > 0.5) avisos.push(`${regra.mensagem} Hoje soma ${formatar(total, 0)}%.`);
      }
    }
    if (regra.tipo === "limite" && numero(valores[regra.campo]) > regra.max) avisos.push(regra.mensagem);
    if (regra.tipo === "coerencia") {
      const vale = Object.entries(regra.se).every(([k, v]) => valores[k] === v);
      const exigido = valores[regra.exige];
      if (vale && (!exigido || (Array.isArray(exigido) && !exigido.length))) avisos.push(regra.mensagem);
    }
  }
  return avisos;
}
