# Ajuste fino depois da primeira bateria de campo — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: `subagent-driven-development` (recomendado) ou `executing-plans`.
> Cada tarefa usa checkbox (`- [ ]`). O agente pai commita ao fim de cada tarefa; o executor **não** commita.

**Objetivo:** aplicar os 5 pedidos do cliente: redundâncias, percepção para não produtores, secretarias,
"Falar mais" nas perguntas de marcar e bateria por município.

**Arquitetura:** quase tudo vive no `data/perguntas.json` e na montagem por tag que já existe (`quando`
e `se`). A fala extra segue o padrão do `_outro`: uma chave irmã `<id>_fala` nas respostas, com o
formato da pergunta aberta (`{ audioId, duracao, texto, transcrito, transcritoEm }`). Ela já passa
pela fila de transcrição, pela recuperação de pedaços e pelo ZIP, porque tudo isso usa
`perguntaId`. O município é uma pergunta comum (`municipio`, texto), preenchida pela bateria
aberta no `localStorage` (`bateria-municipio`).

**Tech stack:** Next.js 15 (export estático), `node:test`, Chrome via CDP (`scripts/cdp.mjs`).

**Spec:** `specs/2026-12-11-ajuste-fino-campo.md`. Os caminhos são relativos a `repo/`, branch `master`.

## Restrições globais

- Ids que continuam não mudam. Nenhuma migração de D1: o município e as falas viajam no JSON da
  entrevista.
- Estilo: ES modules, ponto e vírgula, aspas duplas. Mensagens em pt-BR. Comentário só diz **por quê**.
- `lib/enviar.mjs`: cada `import` fica numa linha só (o teste roda o módulo numa VM).
- Sem dependência nova. Commit do agente pai, sem trailer de ferramenta.

## Review Focus

1. Uma entrevista antiga, sem `municipio`, aparece em "Sem município" e pode ser aberta e
   concluída normalmente. Cobre: Tarefa 2 (`porMunicipio`).
2. Uma fala em pergunta condicional some junto quando a condição fecha. Por exemplo,
   `escoamento_obstaculo_fala` sai depois de `escoamento: "Sim, toda"`. Cobre: Tarefa 3.
3. Na entrevista antiga com `trabalho_reconhecido` respondido e `documento_produtor: "Não tenho"`, a
   resposta sai na próxima edição, como manda a regra de órfãs. Cobre: Tarefa 1.
4. Um município digitado com caixa ou espaço diferente (" patos ", "Patos") cai na mesma pasta e no
   mesmo filtro. Cobre: Tarefa 2.
5. Aparelho sem bateria: "Começar entrevista" fica desligado e a tela diz por quê. Cobre: Tarefa 2
   (cenário `26-bateria`).

---

### Tarefa 1: banco de perguntas e secretarias

**Arquivos:** `data/perguntas.json`, `lib/rotulos.mjs`, `test/montar-formulario.test.mjs`,
`test/territorio.test.mjs` (o teste de respostas abertas usa `segmento_produtivo` num agricultor:
mova para o `gestor`).

**Produz:** a pergunta `municipio` (primeira da Identificação, `tipo: "texto"`, texto "Município",
para todos); `secretaria_nome` (Identificação, texto "Qual secretaria?", `quando: { categoria:
["poder_publico"], cargo: ["outra_secretaria"] }`); os valores de cargo abaixo.

- [ ] **Passo 1: testes que falham** em `test/montar-formulario.test.mjs`:
  - o loop de "todo perfil fica entre 23 e 41" passa a ler `CARGOS` de `lib/rotulos.mjs`;
  - `["apoios_necessarios", "aspecto_cooperacao", "aspecto_inovacao", "jovem_estimulo"]` fora do banco;
  - `percepcao_retrato` em `lideranca`, `cooperativa`, `ater`, `instituicao_financeira` e
    `outro_ator`, e fora de agricultor e de prefeito;
  - `gestao_programas` em `prefeito` e `agricultura`, fora de `saude`;
  - `segmento_produtivo` fora de agricultor, dentro de liderança e prefeito;
  - `trabalho_reconhecido` só com `documento_produtor` em `"Sim, ativa"` ou
    `"Tenho, mas está vencida"`;
  - `secretaria_nome` só para `outra_secretaria`;
  - `montarFormulario(...)[0].id === "municipio"` para todo perfil;
  - todo cargo, menos `outra_secretaria`, tem ≥ 1 pergunta da seção "Compromisso da pasta" com o
    seu `cargo`.
- [ ] **Passo 2:** `npm test` mostra esses testes falhando.
- [ ] **Passo 3: `lib/rotulos.mjs` → `CARGOS`, nesta ordem:**
  - `prefeito` "Prefeito(a)";
  - `administracao`;
  - `financas`;
  - `saude` "Secretaria de Saúde";
  - `educacao` "Secretaria de Educação";
  - `assistencia_social` "Secretaria de Assistência Social";
  - `agricultura` "Secretaria de Agricultura";
  - `infraestrutura` "Secretaria de Infraestrutura e Obras";
  - `desenvolvimento_meio_ambiente`;
  - `cultura` "Secretaria de Cultura e Arte";
  - `esporte` "Secretaria de Esporte e Lazer";
  - `turismo` "Secretaria de Turismo";
  - `outra_secretaria` "Outra secretaria".
- [ ] **Passo 4: `data/perguntas.json`**, com `versao` "3":
  - remova os 4 ids e aplique as condições da spec;
  - em `trabalho_reconhecido`, tire a opção "Não temos documento";
  - restrinja as 4 perguntas `gestao_*` com `cargo: ["prefeito", "agricultura",
    "desenvolvimento_meio_ambiente"]`.

  A seção "Percepção do território" vai entre "Território" e "Visão do território", com
  `quando: { categoria: [lideranca, cooperativa, ater, instituicao_financeira, outro_ator] }`:
  - `percepcao_retrato` (áudio): "Como você descreveria este lugar para alguém que nunca esteve aqui?"
  - `percepcao_sentidos` (áudio): "Quando você anda pela comunidade, o que vê, ouve e sente que mais
    chama a sua atenção?"
  - `percepcao_mudanca` (escala): "Comparando com alguns anos atrás, o território hoje está…" com
    as opções Muito pior, Pior, Igual, Melhor, Muito melhor.
  - `percepcao_orgulho` (áudio): "Do que as pessoas daqui mais se orgulham?"
  - `percepcao_preocupacao` (áudio): "O que mais preocupa você quando pensa no futuro deste lugar?"

  Perguntas novas de "Compromisso da pasta" (`unica`, salvo indicação):
  - `agricultura_cobertura`: "A secretaria consegue atender todas as comunidades rurais do
    município?" Opções: Atende todas, Atende a maioria, Atende poucas, Não consegue atender.
  - `saude_acesso` (multipla): "Como a população rural chega aos serviços de saúde?" Opções: Posto
    na própria comunidade, Equipe ou agente visita a comunidade, Precisa ir até a sede, Precisa
    sair do município.
  - `educacao_campo`: "As escolas da zona rural continuam funcionando nas comunidades?" Opções:
    Sim, em todas; Algumas foram fechadas; A maioria foi levada para a sede; Não há escola rural.
  - `assistencia_alcance`: "O CadÚnico e os programas sociais chegam às famílias da zona rural?"
    Opções: Chegam a quase todas, Chegam a parte delas, Chegam a poucas, Não sei avaliar.
  - `infraestrutura_maquinas`: "A secretaria tem máquinas e equipe para atender a zona rural?"
    Opções: Sim, suficientes; Tem, mas não dão conta; Depende de aluguel ou convênio; Não tem.
  - `esporte_espacos`: "Existem espaços de esporte e lazer nas comunidades rurais?" Opções: Na
    maioria das comunidades, Em algumas, Só na sede, Não existem.
  - `turismo_rural`: "O município tem roteiro ou atrativo turístico ligado à zona rural?" Opções:
    Sim, já recebe visitantes; Tem potencial, ainda não organizado; Não tem; Não sei.

  Em `potencial_produtivo`, o texto passa a ser "Potencial produtivo do território".
- [ ] **Passo 5:** `npm test` dá `fail 0`.

### Tarefa 2: bateria por município

**Arquivos:** `lib/territorio.mjs`, `app/page.jsx`, `app/entrevista/page.jsx`,
`app/consolidado/page.jsx`, `app/relatorio/page.jsx`, `test/territorio.test.mjs`,
`scripts/validar.mjs`, `scripts/usabilidade.mjs`, `scripts/capturar-telas.mjs`.

**Consome:** a pergunta `municipio` (Tarefa 1). **Produz:**
- `porMunicipio(entrevistas) → [{ chave, rotulo, entrevistas }]`: a chave usa `chaveComunidade` e o
  rótulo é o texto mais recente com `trim`. As pastas vêm em ordem do `iniciadaEm` mais novo, e a
  chave `""`, com rótulo "Sem município", fica por último.
- `filtrar(..., { municipio })`: `null` ou `undefined` incluem todas, e `""` pega as sem município.

- [ ] **Passo 1: testes que falham** em `test/territorio.test.mjs`:
  - `porMunicipio` junta "Patos" e " patos " numa só pasta;
  - a mais recente vem primeiro;
  - "Sem município" fica por último;
  - `filtrar` pela chave de município.
- [ ] **Passo 2:** veja os testes falharem. Implemente os dois em `lib/territorio.mjs` e veja-os passar.
- [ ] **Passo 3: `app/page.jsx`.**
  - O estado `bateria` lê e grava `localStorage["bateria-municipio"]` com `try/catch`, como o
    `lerLocal`.
  - Sem bateria, o cartão "Em qual município é esta bateria?" mostra o input `aria-label="Município"`,
    com `datalist` das pastas existentes, e o botão "Abrir bateria", desligado se o input estiver
    vazio.
  - Com bateria, o cartão "Bateria em <b>X</b> · N entrevista(s)" tem o botão "Encerrar bateria",
    que pede confirmação com dois toques, como o "Apagar" ("Encerrar mesmo?"). Ele traz a linha
    discreta "Encerrar não apaga nada: as entrevistas ficam na pasta do município."
  - `comecar()` grava `respostas: { municipio: bateria }`. "Começar entrevista" exige
    `completo && bateria`. Sem bateria, a tela mostra "Abra a bateria do município para começar."
  - A lista vira um `<details>` por pasta, com o `<summary>` "Rótulo (N)". Só a pasta da bateria
    aberta começa aberta, e ela vem primeiro.
- [ ] **Passo 4: telas.**
  - `app/entrevista/page.jsx`: as sugestões também valem para `"municipio"`.
  - `app/relatorio/page.jsx`: o cabeçalho mostra `municipio · comunidade · data`.
  - `app/consolidado/page.jsx`: o select "Todos os municípios" usa `porMunicipio(entrevistas)` e
    entra no resumo do recorte ("Município: X").
- [ ] **Passo 5: scripts.** Antes de "Começar entrevista", `abrirEntrevista` (validar), a sequência
  do `usabilidade.mjs` e a do `capturar-telas.mjs` preenchem "Município" com "Patos" e clicam
  "Abrir bateria", se o botão existir. O cenário novo `26-bateria`:
  - abre uma bateria em "Dona Inês" e começa uma entrevista;
  - checa que o campo Município vale "Dona Inês";
  - volta ao Início e checa a pasta "Dona Inês (1)";
  - encerra a bateria com dois toques e checa que o cartão volta a pedir o município, com
    "Começar entrevista" desligado.
- [ ] **Passo 6:** `npm test` dá `fail 0`.

### Tarefa 3: "Falar mais" nas perguntas de marcar

**Arquivos:** `lib/montar-formulario.mjs`, `lib/exportar.mjs`, `lib/territorio.mjs`,
`components/Resposta.jsx`, `app/entrevista/page.jsx`, `app/relatorio/page.jsx`,
`app/consolidado/page.jsx`, `test/montar-formulario.test.mjs`, `test/exportar.test.mjs`,
`test/territorio.test.mjs`, `scripts/validar.mjs`.

**Produz:** `export const comFala = (pergunta) => ["unica", "multipla", "escala"].includes(pergunta.tipo)`
em `lib/montar-formulario.mjs`. As linhas de `respostasAbertas` ganham `chave` (a chave em
`respostas`) e `tipoLinha: "aberta" | "outro" | "fala"`.

- [ ] **Passo 1: testes que falham.**
  - `limparOrfas` mantém `qualidade_de_vida_fala` e tira `escoamento_obstaculo_fala` quando
    `escoamento` vira "Sim, toda".
  - `respostasForaDoBanco` não lista `qualidade_de_vida_fala`.
  - `montarCsv` põe `qualidade_de_vida_fala` logo depois de `qualidade_de_vida`, com o texto, e
    não cria a coluna quando ninguém falou.
  - `respostasAbertas` traz a linha `chave: "qualidade_de_vida_fala"`, `tipoLinha: "fala"`, com a
    fala e o perfil, e conta o áudio sem texto em `semTexto`.
  - Uma fala de pergunta que não aparece no formulário fica fora.
  - O teste atual do `segmento_produtivo` passa a buscar por `chave`.
- [ ] **Passo 2:** veja os testes falharem. Implemente nos 3 libs e veja-os passar.
  - No CSV, a coluna `<id>_fala` entra só se alguma entrevista tiver a chave.
  - No consolidado, linhas de fala vazias não entram em `respostasAbertas`.
- [ ] **Passo 3: `components/Resposta.jsx`.**
  - O bloco gravador + textarea + aviso de transcrição vira o componente local
    `Aberta({ entrevistaId, perguntaId, rotulo, valor, aoMudar })`. A pergunta `audio` usa esse
    componente.
  - Em `comFala(pergunta)`, o botão `secundario` "Falar mais" (`Icone microfone`,
    `aria-expanded`) mostra o `Aberta`, com `perguntaId` igual a `<id>_fala`. O valor vem da prop
    nova `fala`.
  - O bloco começa aberto se já existe fala. Fechar só esconde e não apaga nada.
- [ ] **Passo 4: telas.**
  - `app/entrevista/page.jsx` passa `fala={respostas[`${id}_fala`]}`.
  - `app/relatorio/page.jsx` mostra "Comentário falado" com `ValorResposta` (pergunta
    `{ id: "<id>_fala", tipo: "audio" }`) quando a fala está respondida.
  - `app/consolidado/page.jsx` usa `key={chave}`. O título ganha " — Outro" ou
    " — comentário falado" conforme o `tipoLinha`.
- [ ] **Passo 5: cenário `27-falar-mais`** em `scripts/validar.mjs`:
  - em agricultor adulto, clica o primeiro "Falar mais";
  - escreve "Falta água no verão" no textarea que aparece;
  - conclui e checa o texto na ficha.
- [ ] **Passo 6:** `npm test` dá `fail 0`.

### Tarefa 4: verificação integrada e publicação

- [ ] `npm test` (`fail 0`) e `npm run build` (`out/index.html`).
- [ ] `node scripts/servir.mjs 3417`, depois `BASE_URL=http://localhost:3417 npm run validar`: só o
  `13-limite` falha. Também `npm run test:ui`, sem problemas.
- [ ] README: atualize a contagem de perfis e testes, e explique a bateria e o "Falar mais" em
  2 linhas.
- [ ] Review do branch inteiro (`superpowers:requesting-code-review`, revisor em Opus).
- [ ] Commit e push no `master`. Prévia: `npx wrangler pages deploy out --project-name=formula-de-impacto
  --branch=ajuste-fino`. A produção (`npm run deploy`) só sai com o ok do Daniel.
