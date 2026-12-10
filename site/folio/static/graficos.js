/* Graficos em SVG puro: sem biblioteca, mudam de cor junto com o tema. */

function escalaBonita(maximo) {
  if (maximo <= 0) return 1;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  const passo = [1, 2, 2.5, 5, 10].find((p) => p * potencia * 4 >= maximo) * potencia;
  return passo * 4;
}

/*
  Colunas empilhadas com linha opcional (eixo da direita em %).
  config = { rotulos, series: [{ nome, cor, valores }], linha: { valores, cor }, altura }
*/
function graficoColunas(config) {
  const largura = config.largura || 720;
  const altura = config.altura || 240;
  const margem = { topo: 16, direita: config.linha ? 40 : 8, baixo: 28, esquerda: config.semEixo ? 0 : 34 };
  const areaL = largura - margem.esquerda - margem.direita;
  const areaA = altura - margem.topo - margem.baixo;
  const n = config.rotulos.length;
  const totais = config.rotulos.map((_, i) => config.series.reduce((s, serie) => s + serie.valores[i], 0));
  const teto = escalaBonita(Math.max(...totais, 1));
  const passo = areaL / n;
  const larguraBarra = Math.min(34, passo * 0.56);
  const y = (v) => margem.topo + areaA - (v / teto) * areaA;

  let svg = `<svg class="grafico" viewBox="0 0 ${largura} ${altura}" role="img">`;

  for (let i = 0; i <= 4; i++) {
    const valor = (teto / 4) * i;
    svg += `<line class="eixo" x1="${margem.esquerda}" x2="${largura - margem.direita}" y1="${y(valor)}" y2="${y(valor)}"/>`;
    if (!config.semEixo) svg += `<text x="${margem.esquerda - 8}" y="${y(valor) + 4}" text-anchor="end">${inteiro(valor)}</text>`;
    if (config.linha) {
      svg += `<text x="${largura - margem.direita + 8}" y="${y(valor) + 4}">${25 * i}%</text>`;
    }
  }

  config.rotulos.forEach((rotulo, i) => {
    const x = margem.esquerda + passo * i + (passo - larguraBarra) / 2;
    let base = 0;
    let dica = rotulo;
    svg += `<g class="coluna">`;
    config.series.forEach((serie, s) => {
      const valor = serie.valores[i];
      if (valor > 0) {
        const topo = y(base + valor);
        const alturaBarra = y(base) - topo;
        const raio = s === config.series.length - 1 || config.series.slice(s + 1).every((o) => !o.valores[i]) ? 4 : 0;
        svg += `<path class="barra" fill="${serie.cor}" d="${caminhoBarra(x, topo, larguraBarra, alturaBarra, raio)}"/>`;
      }
      base += valor;
      dica += ` · ${serie.nome}: ${inteiro(valor)}`;
    });
    svg += `<rect x="${margem.esquerda + passo * i}" y="${margem.topo}" width="${passo}" height="${areaA}" fill="transparent"><title>${esc(dica)}</title></rect>`;
    svg += `</g>`;
    if (n <= 16 || i % 2 === 0) {
      svg += `<text x="${x + larguraBarra / 2}" y="${altura - 8}" text-anchor="middle">${esc(rotulo)}</text>`;
    }
  });

  if (config.linha) {
    const pontos = config.linha.valores
      .map((v, i) => (v === null ? null : [margem.esquerda + passo * i + passo / 2, margem.topo + areaA - v * areaA]))
      .filter(Boolean);
    svg += `<polyline fill="none" stroke="${config.linha.cor}" stroke-width="2.5" stroke-linejoin="round" points="${pontos.map((p) => p.join(",")).join(" ")}"/>`;
    pontos.forEach(([px, py]) => {
      svg += `<circle cx="${px}" cy="${py}" r="3.5" fill="var(--cartao)" stroke="${config.linha.cor}" stroke-width="2"/>`;
    });
  }

  return svg + "</svg>";
}

function caminhoBarra(x, y, l, a, r) {
  r = Math.min(r, a, l / 2);
  if (!r) return `M${x},${y}h${l}v${a}h${-l}z`;
  return `M${x},${y + a}V${y + r}Q${x},${y} ${x + r},${y}H${x + l - r}Q${x + l},${y} ${x + l},${y + r}V${y + a}z`;
}

/* Linha de area pequena para dentro dos cartoes */
function sparkline(valores, cor = "var(--norte)", largura = 120, altura = 34) {
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores, minimo + 1e-9);
  const passo = largura / Math.max(valores.length - 1, 1);
  const pontos = valores.map((v, i) => `${(i * passo).toFixed(1)},${(altura - 3 - ((v - minimo) / (maximo - minimo || 1)) * (altura - 8)).toFixed(1)}`);
  return `<svg width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" aria-hidden="true">
    <polygon points="0,${altura} ${pontos.join(" ")} ${largura},${altura}" fill="${cor}" opacity=".12"/>
    <polyline points="${pontos.join(" ")}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
}

/* Areas sobrepostas que ocupam o pe do cartao (sem eixo, rotulos discretos) */
function graficoArea(config) {
  const largura = 640;
  const altura = config.altura || 170;
  const baixo = 22;
  const area = altura - baixo;
  const n = config.rotulos.length;
  const minimo = config.minimo ?? 0;
  const teto = config.minimo !== undefined ? 100 : Math.max(...config.series.flatMap((s) => s.valores), 1) * 1.12;
  const x = (i) => (i / (n - 1)) * largura;
  const y = (v) => area - ((Math.max(v, minimo) - minimo) / (teto - minimo)) * area * 0.86;

  const curva = (valores) => valores.map((v, i) => {
    if (!i) return `M${x(0)},${y(v)}`;
    const xa = x(i - 1); const xb = x(i); const meio = (xa + xb) / 2;
    return `C${meio},${y(valores[i - 1])} ${meio},${y(v)} ${xb},${y(v)}`;
  }).join("");

  let svg = `<svg class="grafico" viewBox="0 0 ${largura} ${altura}" preserveAspectRatio="none" role="img">`;
  config.series.forEach((serie) => {
    svg += `<path d="${curva(serie.valores)}L${largura},${area}L0,${area}Z" fill="${serie.cor}" opacity="${serie.opacidade ?? 0.35}"/>`;
    svg += `<path d="${curva(serie.valores)}" fill="none" stroke="${serie.cor}" stroke-width="2"/>`;
    serie.valores.forEach((v, i) => {
      svg += `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="var(--cartao)" stroke="${serie.cor}" stroke-width="1.6"><title>${esc(config.rotulos[i])} · ${esc(serie.nome)}: ${inteiro(v)}${config.sufixo || ""}</title></circle>`;
    });
  });
  svg += `<rect x="0" y="${area}" width="${largura}" height="${baixo}" fill="var(--cartao-2)"/>`;
  config.rotulos.forEach((rotulo, i) => {
    if (i % 2) return;
    const ancora = i === 0 ? "start" : i === n - 1 ? "end" : "middle";
    svg += `<text x="${x(i) + (i === 0 ? 6 : i === n - 1 ? -6 : 0)}" y="${altura - 7}" text-anchor="${ancora}">${esc(rotulo)}</text>`;
  });
  return svg + "</svg>";
}
