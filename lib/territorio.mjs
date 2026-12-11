import { celula } from "./exportar.mjs";
import { comFala, montarFormulario } from "./montar-formulario.mjs";
import { CATEGORIAS, rotuloCategoria, rotuloCargo, rotuloFaixa } from "./rotulos.mjs";

export const chaveComunidade = (texto) =>
  String(texto ?? "").trim().replace(/\s+/g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const comunidadeDa = (entrevista) =>
  String(entrevista.respostas.comunidade ?? "").trim() ||
  String(entrevista.respostas.assentamento_nome ?? "").trim();

export function diaLocal(iso) {
  const data = new Date(iso);
  return [
    String(data.getFullYear()).padStart(4, "0"),
    String(data.getMonth() + 1).padStart(2, "0"),
    String(data.getDate()).padStart(2, "0"),
  ].join("-");
}

export function mapaDeVisao(banco, entrevistas) {
  const presentes = new Set(entrevistas.map((e) => e.perfil.categoria).filter(Boolean));
  const categorias = [...new Set([...CATEGORIAS.map((c) => c.valor), ...presentes])].filter((c) => presentes.has(c));
  const formularios = entrevistas.map((e) => montarFormulario(banco, e.perfil, e.respostas));
  const linhas = banco.perguntas.filter((p) => p.tipo === "escala").map((pergunta) => {
    const porCategoria = Object.fromEntries(categorias.map((c) => [c, { soma: 0, n: 0 }]));
    entrevistas.forEach((e, indice) => {
      const valor = pergunta.opcoes.indexOf(e.respostas[pergunta.id]) + 1;
      if (!valor || !porCategoria[e.perfil.categoria] || !formularios[indice].some((p) => p.id === pergunta.id)) return;
      porCategoria[e.perfil.categoria].soma += valor;
      porCategoria[e.perfil.categoria].n += 1;
    });
    const celulas = Object.fromEntries(Object.entries(porCategoria).map(([categoria, { soma, n }]) =>
      [categoria, { media: n ? soma / n : null, n }],
    ));
    const totais = Object.values(porCategoria);
    const n = totais.reduce((total, c) => total + c.n, 0);
    const medias = Object.values(celulas).filter((c) => c.n >= 2).map((c) => c.media);
    return {
      pergunta,
      celulas,
      mediaGeral: n ? totais.reduce((total, c) => total + c.soma, 0) / n : null,
      n,
      divergente: medias.length >= 2 && Math.max(...medias) - Math.min(...medias) >= 1.5 - 1e-9,
    };
  });
  return { categorias, linhas };
}

// Uma linha por pergunta aberta, por texto de "Outro" e por fala do "Falar mais"; a de fala só
// aparece quando alguém falou, senão o consolidado ganharia dezenas de cartões vazios.
export function respostasAbertas(banco, entrevistas) {
  const formularios = entrevistas.map((e) => new Set(montarFormulario(banco, e.perfil, e.respostas).map((p) => p.id)));
  const fontes = banco.perguntas.flatMap((p) => [
    ...(p.tipo === "audio" ? [{ pergunta: p, chave: p.id, tipoLinha: "aberta" }] : []),
    ...(p.outro ? [{ pergunta: p, chave: `${p.id}_outro`, tipoLinha: "outro" }] : []),
    ...(comFala(p) ? [{ pergunta: p, chave: `${p.id}_fala`, tipoLinha: "fala" }] : []),
  ]);
  return fontes
    .map(({ pergunta, chave, tipoLinha }) => {
      const falas = [];
      let semTexto = 0;
      entrevistas.forEach((entrevista, indice) => {
        if (!formularios[indice].has(pergunta.id)) return;
        if (tipoLinha === "outro" && ![].concat(entrevista.respostas[pergunta.id] ?? []).includes(pergunta.outro)) return;
        const resposta = entrevista.respostas[chave];
        const texto = String(typeof resposta === "object" ? resposta?.texto ?? "" : resposta ?? "").trim();
        if (texto) {
          const perfil = entrevista.perfil;
          falas.push({
            texto,
            perfil: [rotuloCategoria(perfil.categoria), perfil.cargo ? rotuloCargo(perfil.cargo) : rotuloFaixa(perfil.faixa)]
              .filter(Boolean).join(" · "),
          });
        } else if (resposta?.audioId) semTexto += 1;
      });
      falas.sort((a, b) => a.texto.localeCompare(b.texto, "pt-BR"));
      return { pergunta, chave, tipoLinha, falas, semTexto };
    })
    .filter((linha) => linha.tipoLinha !== "fala" || linha.falas.length || linha.semTexto);
}

export function cobertura(entrevistas) {
  const porChave = new Map();
  for (const entrevista of entrevistas) {
    const rotulo = comunidadeDa(entrevista) || "Sem comunidade";
    const chave = chaveComunidade(comunidadeDa(entrevista));
    if (!porChave.has(chave)) porChave.set(chave, { chave, rotulo });
  }
  const comunidades = [...porChave.values()];
  const linhas = CATEGORIAS.map(({ valor: categoria }) => ({
    categoria,
    contagem: Object.fromEntries(comunidades.map(({ chave }) => [chave,
      entrevistas.filter((e) => e.perfil.categoria === categoria && chaveComunidade(comunidadeDa(e)) === chave).length,
    ])),
  }));
  return { comunidades, linhas };
}

// Uma pasta por território (o município da bateria): a mais recente primeiro e "Sem território" por último.
export function porMunicipio(entrevistas) {
  const pastas = new Map();
  for (const e of entrevistas) {
    const rotulo = String(e.respostas.municipio ?? "").trim();
    const chave = chaveComunidade(rotulo);
    if (!pastas.has(chave)) pastas.set(chave, { chave, rotulo: rotulo || "Sem território", entrevistas: [], recente: "" });
    const pasta = pastas.get(chave);
    pasta.entrevistas.push(e);
    if (e.iniciadaEm > pasta.recente) Object.assign(pasta, { recente: e.iniciadaEm, rotulo: rotulo || "Sem território" });
  }
  return [...pastas.values()]
    .sort((a, b) => (a.chave === "") - (b.chave === "") || b.recente.localeCompare(a.recente))
    .map(({ recente, ...pasta }) => pasta);
}

export function listaDeTerritorios(daEquipe, entrevistas) {
  const lista = new Map();
  const nomes = [...daEquipe, ...porMunicipio(entrevistas).filter((p) => p.chave !== "").map((p) => p.rotulo)];
  for (const nome of nomes.map((n) => String(n ?? "").trim()).filter(Boolean)) {
    if (!lista.has(chaveComunidade(nome))) lista.set(chaveComunidade(nome), nome);
  }
  return [...lista.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function filtrar(entrevistas, filtro) {
  // A chave vazia seleciona quem está sem comunidade (ou município); null ou undefined incluem todas.
  return entrevistas.filter((e) =>
    ["categoria", "faixa", "genero"].every((eixo) => !filtro[eixo] || e.perfil[eixo] === filtro[eixo]) &&
    (filtro.comunidade === undefined || filtro.comunidade === null || chaveComunidade(comunidadeDa(e)) === filtro.comunidade) &&
    (filtro.municipio === undefined || filtro.municipio === null || chaveComunidade(e.respostas.municipio) === filtro.municipio) &&
    (!filtro.entrevistador || e.entrevistador === filtro.entrevistador) &&
    (!filtro.desde || diaLocal(e.iniciadaEm) >= filtro.desde) &&
    (!filtro.ate || diaLocal(e.iniciadaEm) <= filtro.ate),
  );
}

export function csvConsolidado(linhas) {
  const cabecalho = ["pergunta", "opção", "total", "alcance", "%"];
  const dados = linhas.flatMap(({ pergunta, alcance, contagem }) => contagem.map(({ opcao, total }) =>
    [pergunta.texto, opcao, total, alcance, alcance ? Math.round(total / alcance * 100) : 0].map(celula).join(","),
  ));
  return "\uFEFF" + [cabecalho.map(celula).join(","), ...dados].join("\r\n");
}
