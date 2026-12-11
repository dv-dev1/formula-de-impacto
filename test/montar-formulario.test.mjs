import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { agruparPorSecao, comFala, idadeForaDaFaixa, limparOrfas, montarFormulario, progresso, respondida, respostasForaDoBanco } from "../lib/montar-formulario.mjs";
import { CARGOS } from "../lib/rotulos.mjs";

const banco = JSON.parse(readFileSync(new URL("../data/perguntas.json", import.meta.url)));
const ids = (perfil, respostas) => montarFormulario(banco, perfil, respostas).map((p) => p.id);

const agricultorJovem = { categoria: "agricultor", faixa: "jovem", genero: "masculino" };
const prefeito = { categoria: "poder_publico", cargo: "prefeito", faixa: "adulto", genero: "masculino" };
const lideranca = { categoria: "lideranca", genero: "feminino" };

test("agricultor jovem recebe a pergunta de permanência no campo", () => {
  assert.ok(ids(agricultorJovem).includes("jovem_permanencia"));
});

test("prefeito não recebe pergunta de juventude nem de produção", () => {
  const doPrefeito = ids(prefeito);
  assert.ok(!doPrefeito.includes("jovem_permanencia"));
  assert.ok(!doPrefeito.includes("escoamento"));
  assert.ok(doPrefeito.includes("gestao_politica_rural"));
});

test("pergunta sem tag `quando` vai para todo perfil", () => {
  for (const perfil of [agricultorJovem, prefeito]) {
    assert.ok(ids(perfil).includes("qualidade_de_vida"), JSON.stringify(perfil));
  }
});

test("condicional de escoamento só abre quando a produção não escoa toda", () => {
  assert.ok(!ids(agricultorJovem, { escoamento: "Sim, toda" }).includes("escoamento_obstaculo"));
  assert.ok(ids(agricultorJovem, { escoamento: "Só uma parte" }).includes("escoamento_obstaculo"));
});

test("condicional fechada antes de responder a pergunta que a governa", () => {
  assert.ok(!ids(agricultorJovem, {}).includes("escoamento_obstaculo"));
});

test("condicional aceita resposta de múltipla escolha", () => {
  const comVenda = ids(agricultorJovem, { destino_producao: "Só venda" });
  assert.ok(comVenda.includes("canais_venda"));
});

test("mulher assentada recebe o bloco de autonomia; homem não", () => {
  const base = { categoria: "assentado", faixa: "adulto" };
  assert.ok(ids({ ...base, genero: "feminino" }).includes("renda_propria"));
  assert.ok(!ids({ ...base, genero: "masculino" }).includes("renda_propria"));
});

// Prende o tamanho de hoje: pergunta nova que estoura a entrevista em campo tem que ser decisão,
// não efeito colateral de editar o JSON.
test("todo perfil fica entre 23 e 41 perguntas", () => {
  const perfis = [];
  for (const categoria of ["agricultor", "quilombola", "assentado"]) {
    for (const faixa of ["jovem", "adulto"]) {
      for (const genero of ["masculino", "feminino"]) perfis.push({ categoria, faixa, genero });
    }
  }
  for (const { valor: cargo } of CARGOS) {
    perfis.push({ categoria: "poder_publico", cargo, faixa: "adulto", genero: "masculino" });
  }
  for (const categoria of ["lideranca", "cooperativa", "ater", "instituicao_financeira", "outro_ator"]) {
    perfis.push({ categoria, genero: "feminino" });
  }
  for (const perfil of perfis) {
    const total = ids(perfil).length;
    assert.ok(total >= 23 && total <= 41, `${JSON.stringify(perfil)} gerou ${total}`);
  }
});

test("ator sem faixa recebe a visão do território e nenhum bloco de produtor ou de jovem", () => {
  const doLider = ids(lideranca);
  assert.ok(doLider.includes("articulacao_atores"));
  assert.ok(doLider.includes("consideracoes_finais"));
  assert.ok(!doLider.includes("jovem_permanencia"));
  assert.ok(!doLider.includes("escoamento"));
});

test("prefeito recebe a articulação entre atores no lugar da conversa entre secretarias", () => {
  assert.ok(ids(prefeito).includes("articulacao_atores"));
  assert.ok(!ids(prefeito).includes("gestao_articulacao"));
});

test("texto de Outra some quando Outra é desmarcada e fica enquanto marcada", () => {
  const marcada = { agregacao_valor: ["Beneficiamento", "Outra"], agregacao_valor_outro: "Mel em sachê" };
  assert.equal(limparOrfas(banco, lideranca, marcada).agregacao_valor_outro, "Mel em sachê");
  const desmarcada = { ...marcada, agregacao_valor: ["Beneficiamento"] };
  assert.ok(!("agregacao_valor_outro" in limparOrfas(banco, lideranca, desmarcada)));
});

test("texto de Outro funciona em escolha única", () => {
  const respostas = { segmento_produtivo: "Outro", segmento_produtivo_outro: "Pesca artesanal" };
  assert.equal(limparOrfas(banco, lideranca, respostas).segmento_produtivo_outro, "Pesca artesanal");
  const trocada = { ...respostas, segmento_produtivo: "Turismo" };
  assert.ok(!("segmento_produtivo_outro" in limparOrfas(banco, lideranca, trocada)));
});

test("ids do banco são únicos e toda condicional aponta para pergunta existente", () => {
  const todos = banco.perguntas.map((p) => p.id);
  assert.equal(new Set(todos).size, todos.length);
  for (const pergunta of banco.perguntas) {
    if (pergunta.se) assert.ok(todos.includes(pergunta.se.pergunta), pergunta.id);
  }
});

test("toda opção de uma condicional existe na pergunta que a governa", () => {
  for (const pergunta of banco.perguntas.filter((p) => p.se)) {
    const governante = banco.perguntas.find((p) => p.id === pergunta.se.pergunta);
    for (const valor of pergunta.se.responder) {
      assert.ok(governante.opcoes.includes(valor), `${pergunta.id} espera "${valor}"`);
    }
  }
});

test("resposta órfã sai quando a condição que a abriu deixa de valer", () => {
  const respostas = { escoamento: "Só uma parte", escoamento_obstaculo: ["Estrada ruim"] };
  const limpas = limparOrfas(banco, agricultorJovem, { ...respostas, escoamento: "Sim, toda" });
  assert.ok(!("escoamento_obstaculo" in limpas));
  assert.equal(limpas.escoamento, "Sim, toda");
});

test("seções saem agrupadas e na ordem do banco", () => {
  const secoes = agruparPorSecao(montarFormulario(banco, agricultorJovem));
  assert.equal(secoes[0].nome, "Identificação");
  assert.equal(new Set(secoes.map((s) => s.nome)).size, secoes.length);
});

test("progresso conta áudio gravado como resposta e texto vazio como pendência", () => {
  const perguntas = montarFormulario(banco, agricultorJovem);
  assert.deepEqual(progresso(perguntas, {}), { feitas: 0, total: perguntas.length });
  const parcial = { nome: "  ", idade: 19, jovem_uma_mudanca: { audioId: "a1" }, desafios_territorio: [] };
  assert.equal(progresso(perguntas, parcial).feitas, 2);
});

test("resposta aberta só digitada conta como respondida, sem áudio nenhum", () => {
  const pergunta = { id: "melhoria_renda", tipo: "audio" };
  assert.equal(respondida(pergunta, { texto: "Precisaria de estrada melhor." }), true);
  assert.equal(respondida(pergunta, { audioId: "a1" }), true);
  assert.equal(respondida(pergunta, { texto: "   " }), false);
  assert.equal(respondida(pergunta, {}), false);
});

test("progresso conta a pergunta aberta respondida por escrito", () => {
  const perguntas = [
    { id: "melhoria_renda", tipo: "audio" },
    { id: "nome", tipo: "texto" },
  ];
  assert.deepEqual(progresso(perguntas, { melhoria_renda: { texto: "Estrada." } }), { feitas: 1, total: 2 });
});

test("limparOrfas mantém resposta de pergunta que saiu do banco numa versão nova", () => {
  const respostas = limparOrfas(banco, agricultorJovem, { nome: "João", pergunta_antiga: "Sim" });
  assert.equal(respostas.pergunta_antiga, "Sim");
});

test("idade acima de 29 com faixa jovem, ou até 29 com faixa adulto, pede conferência", () => {
  const adulto = { ...agricultorJovem, faixa: "adulto" };
  assert.equal(idadeForaDaFaixa(agricultorJovem, { idade: "34" }), true);
  assert.equal(idadeForaDaFaixa(agricultorJovem, { idade: "29" }), false);
  assert.equal(idadeForaDaFaixa(adulto, { idade: "29" }), true);
  assert.equal(idadeForaDaFaixa(adulto, { idade: "30" }), false);
});

test("sem idade ou poder público não gera aviso de faixa", () => {
  assert.equal(idadeForaDaFaixa(agricultorJovem, {}), false);
  assert.equal(idadeForaDaFaixa(prefeito, { idade: "25" }), false);
});

test("ator que entrou sem faixa não recebe aviso de idade", () => {
  assert.equal(idadeForaDaFaixa(lideranca, { idade: "25" }), false);
});


test("respostas de perguntas removidas conservam id e valor fora do banco", () => {
  const respostas = { nome: "João", maiores_faltas: ["Água", "Estrada"], fala_antiga: { audioId: "a1", texto: "Crédito" } };
  assert.deepEqual(respostasForaDoBanco(banco, respostas), [
    { id: "maiores_faltas", valor: ["Água", "Estrada"] },
    { id: "fala_antiga", valor: respostas.fala_antiga },
  ]);
  assert.deepEqual(respostasForaDoBanco(banco, { nome: "João" }), []);
  assert.deepEqual(respostasForaDoBanco(banco, {}), []);
  assert.deepEqual(respostasForaDoBanco(banco, { segmento_produtivo: ["Outro"], segmento_produtivo_outro: "pesca" }), []);
});

test("integridade do banco: tipos, opções, outro, máximo e ids válidos", () => {
  const copia = structuredClone(banco);
  const tipos = new Set(["texto", "numero", "unica", "escala", "multipla", "audio"]);
  const ids = copia.perguntas.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, "ids repetidos");
  for (const pergunta of copia.perguntas) {
    assert.ok(tipos.has(pergunta.tipo), `${pergunta.id}: tipo desconhecido`);
    if (pergunta.outro !== undefined) assert.ok(pergunta.opcoes?.includes(pergunta.outro), `${pergunta.id}: outro fora das opções`);
    if (pergunta.maximo !== undefined) assert.ok(pergunta.maximo < pergunta.opcoes?.length, `${pergunta.id}: máximo não menor que opções`);
    if (pergunta.tipo === "escala") assert.equal(pergunta.opcoes?.length, 5, `${pergunta.id}: escala sem cinco opções`);
    if (["unica", "multipla"].includes(pergunta.tipo)) assert.ok(pergunta.opcoes?.length >= 2, `${pergunta.id}: menos de duas opções`);
  }
});

const naoProdutores = ["lideranca", "cooperativa", "ater", "instituicao_financeira", "outro_ator"];
const secretario = (cargo) => ({ categoria: "poder_publico", cargo, faixa: "adulto", genero: "feminino" });

test("perguntas redundantes saíram do banco", () => {
  const todos = banco.perguntas.map((p) => p.id);
  for (const id of ["apoios_necessarios", "aspecto_cooperacao", "aspecto_inovacao", "jovem_estimulo"]) {
    assert.ok(!todos.includes(id), id);
  }
});

test("percepção do território vai só para quem não é produtor nem poder público", () => {
  for (const categoria of naoProdutores) assert.ok(ids({ categoria, genero: "feminino" }).includes("percepcao_retrato"), categoria);
  assert.ok(!ids(agricultorJovem).includes("percepcao_retrato"));
  assert.ok(!ids(prefeito).includes("percepcao_retrato"));
});

test("gestão de programas rurais vai para prefeito e agricultura, não para saúde", () => {
  assert.ok(ids(prefeito).includes("gestao_programas"));
  assert.ok(ids(secretario("agricultura")).includes("gestao_programas"));
  assert.ok(!ids(secretario("saude")).includes("gestao_programas"));
  assert.ok(ids(secretario("saude")).includes("gestao_gargalo"));
});

test("segmento produtivo não repete a atividade de quem já disse que produz", () => {
  assert.ok(!ids(agricultorJovem).includes("segmento_produtivo"));
  assert.ok(ids(lideranca).includes("segmento_produtivo"));
  assert.ok(ids(prefeito).includes("segmento_produtivo"));
});

test("reconhecimento no documento só aparece para quem tem o documento", () => {
  const mulher = { categoria: "agricultor", faixa: "adulto", genero: "feminino" };
  assert.ok(!ids(mulher).includes("trabalho_reconhecido"));
  assert.ok(!ids(mulher, { documento_produtor: "Não tenho" }).includes("trabalho_reconhecido"));
  assert.ok(ids(mulher, { documento_produtor: "Sim, ativa" }).includes("trabalho_reconhecido"));
  assert.ok(ids(mulher, { documento_produtor: "Tenho, mas está vencida" }).includes("trabalho_reconhecido"));
});

test("outra secretaria pede o nome da pasta; as conhecidas não", () => {
  assert.ok(ids(secretario("outra_secretaria")).includes("secretaria_nome"));
  assert.ok(!ids(prefeito).includes("secretaria_nome"));
});

test("município é a primeira pergunta de todo perfil", () => {
  for (const perfil of [agricultorJovem, prefeito, lideranca, secretario("esporte")]) {
    assert.equal(montarFormulario(banco, perfil)[0].id, "municipio", JSON.stringify(perfil));
  }
});

test("toda pasta conhecida tem pergunta própria no compromisso da pasta", () => {
  for (const { valor: cargo } of CARGOS.filter((c) => c.valor !== "outra_secretaria")) {
    const daPasta = banco.perguntas.filter((p) => p.secao === "Compromisso da pasta" && p.quando?.cargo?.includes(cargo));
    assert.ok(daPasta.length >= 1, cargo);
  }
});

test("só pergunta de marcar tem o Falar mais", () => {
  assert.equal(comFala({ tipo: "unica" }), true);
  assert.equal(comFala({ tipo: "multipla" }), true);
  assert.equal(comFala({ tipo: "escala" }), true);
  for (const tipo of ["texto", "numero", "audio"]) assert.equal(comFala({ tipo }), false, tipo);
});

test("fala de pergunta de marcar fica enquanto a pergunta aparece e sai junto com ela", () => {
  const fala = { audioId: "f1", texto: "Falta água no verão" };
  const comVida = limparOrfas(banco, agricultorJovem, { qualidade_de_vida: "Ruim", qualidade_de_vida_fala: fala });
  assert.deepEqual(comVida.qualidade_de_vida_fala, fala);
  const fechada = limparOrfas(banco, agricultorJovem, {
    escoamento: "Sim, toda", escoamento_obstaculo: ["Estrada ruim"], escoamento_obstaculo_fala: fala,
  });
  assert.ok(!("escoamento_obstaculo_fala" in fechada));
});

test("fala de pergunta de marcar não conta como resposta de versão anterior", () => {
  assert.deepEqual(respostasForaDoBanco(banco, { qualidade_de_vida_fala: { texto: "Melhorou" } }), []);
});

// Entrevistas do banco versão 2 (campo de 10/12/2026): o perfil não muda durante a entrevista,
// então resposta a pergunta que hoje não cabe no perfil só pode ter vindo do banco antigo.
test("editar entrevista do banco antigo não apaga resposta que o banco novo deixou de perguntar ao perfil", () => {
  const agricultor = { categoria: "agricultor", faixa: "adulto", genero: "masculino" };
  const antiga = { nome: "João", segmento_produtivo: "Outro", segmento_produtivo_outro: "Mel", apoios_necessarios: ["Crédito"] };
  const editada = limparOrfas(banco, agricultor, { ...antiga, municipio: "Patos" });
  assert.equal(editada.segmento_produtivo, "Outro");
  assert.equal(editada.segmento_produtivo_outro, "Mel");
  assert.deepEqual(editada.apoios_necessarios, ["Crédito"]);
  const cultura = { categoria: "poder_publico", cargo: "cultura", faixa: "adulto", genero: "feminino" };
  assert.deepEqual(limparOrfas(banco, cultura, { gestao_programas: ["PNAE"], municipio: "Patos" }).gestao_programas, ["PNAE"]);
});

test("ficha lista como versão anterior a resposta que o banco novo deixou de perguntar ao perfil", () => {
  const agricultor = { categoria: "agricultor", faixa: "adulto", genero: "masculino" };
  const respostas = { nome: "João", segmento_produtivo: "Outro", segmento_produtivo_outro: "Mel" };
  assert.deepEqual(respostasForaDoBanco(banco, respostas, agricultor).map((r) => r.id), ["segmento_produtivo", "segmento_produtivo_outro"]);
  assert.deepEqual(respostasForaDoBanco(banco, respostas, lideranca), []);
});
