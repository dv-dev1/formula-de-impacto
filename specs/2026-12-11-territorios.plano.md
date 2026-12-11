# Territórios salvos e compartilhados — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: `subagent-driven-development` ou `executing-plans`. Checkbox (`- [ ]`) por passo.

**Objetivo:** a equipe escolhe o território numa lista compartilhada, tirada das entrevistas do D1 e
guardada no tablet para uso sem sinal, e filtra por território no consolidado e no painel.

**Arquitetura:**
- A rota `GET /api/territorios` devolve os municípios distintos (com `trim`) das entrevistas não
  apagadas da equipe.
- O cliente junta essa lista com as pastas do aparelho e deduplica pela `chaveComunidade`.
- Sem tabela e sem migração.
- A chave da bateria continua sendo `localStorage["bateria-municipio"]`, então uma bateria aberta
  sobrevive à atualização.

**Tech stack:** Next.js 15 estático, Pages Functions, D1, `node:test` + `node:sqlite`, Chrome via CDP.

**Spec:** `specs/2026-12-11-territorios.md`. Os caminhos são relativos a `repo/`, branch `master`.

## Restrições globais
- O worker (`functions/`) não importa `lib/territorio.mjs` nem `lib/exportar.mjs`, porque eles puxam
  JSZip e IndexedDB. A deduplicação por chave fica no cliente.
- `lib/enviar.mjs`: cada `import` numa linha só.
- Textos da tela:
  - "Em qual território você vai entrevistar?"
  - "Novo território"
  - "Abrir território"
  - "Território: X · N entrevista(s)"
  - "Trocar de território"
  - "Escolha o território para começar"
  - "Sem território"
  - "Território (município)", na pergunta
  - "Território" e "Todos os territórios", no filtro
- Sem dependência nova. Commit do agente pai, sem trailer de ferramenta.

## Review Focus
1. Aparelho novo, sem sinal e sem cache: a lista mostra só as pastas locais (pode estar vazia), e
   "Novo território" abre normalmente. Cobre: Task 2 (teste do Início com `buscarTerritorios` falhando).
2. A rota responde HTML ou erro (portal de wifi): `buscarTerritorios` devolve o cache e não quebra.
   Cobre: Task 1.
3. Grafias "Dona Inês" e "dona ines" vindas de tablets diferentes aparecem como um só botão.
   Cobre: Task 1 (`listaDeTerritorios`).
4. Bateria aberta antes da atualização continua aberta depois, com a mesma chave. Cobre: Task 2.
5. Uma lista longa no celular estreito quebra em linhas sem estourar a tela. Cobre: Task 4
   (`test:ui`).

---

### Task 1: rota de territórios, cache no tablet e junção da lista

**Arquivos:**
- Criar `functions/api/territorios.js`.
- Modificar `lib/enviar.mjs` e `lib/territorio.mjs`.
- Testes: `test/servidor.test.mjs`, `test/enviar.test.mjs` e `test/territorio.test.mjs`.

**Produz:**
- `onRequestGet({ request, env })`, que responde `{ territorios: string[] }`, em ordem do
  `recebida_em` mais novo. Responde 401 sem credencial válida e 503 sem `env.DB`. Usa
  `autenticar` e `responder` de `lib/sincronizar.mjs`, e
  `json_extract(dados, '$.respostas.municipio')`.
- `buscarTerritorios(): Promise<string[]>` em `lib/enviar.mjs`. Sem conta ou sem sinal, devolve o
  cache. Com sucesso, grava `localStorage["territorios-equipe"]` (JSON) e devolve a lista. Se der
  erro ou a resposta não trouxer um array `territorios`, devolve o cache. Sem cache, devolve `[]`.
- `listaDeTerritorios(daEquipe: string[], entrevistas) → string[]` em `lib/territorio.mjs`. Junta a
  lista da equipe com os rótulos das pastas de `porMunicipio` (menos a pasta `""`), deduplica pela
  `chaveComunidade` mantendo a 1ª grafia, ignora vazios e ordena com `localeCompare(…, "pt-BR")`.
- `chaveComunidade` passa a juntar espaços internos (`/\s+/g → " "`).

- [ ] **Step 1: testes que falham.**
  - `servidor.test`: "territórios juntam as contas e deixam de fora apagadas e vazias".
    - A conta A envia entrevistas com município "Patos", " Dona Inês " e "".
    - A conta B envia "patos" e "Serra Branca". Depois a B apaga a de "Serra Branca".
    - Assert: `new Set(territorios)` é igual a `{"Patos", "Dona Inês", "patos"}`.
  - `servidor.test`: "territórios exigem credencial", com status 401.
  - `enviar.test`: "buscarTerritorios guarda a lista e sem sinal devolve a guardada".
    - O `fetch` devolve `{ territorios: ["Patos"] }`.
    - Depois `navigator.onLine = false` e um `fetch` que lança erro.
    - Assert: as duas chamadas devolvem `["Patos"]`.
  - `enviar.test`: "buscarTerritorios ignora resposta sem lista". O `fetch` devolve HTML com status
    200, e o retorno é o cache.
  - `territorio.test`: `listaDeTerritorios(["dona ines", "Patos"], [entrevista com municipio "Dona
    Inês"], …)` devolve `["dona ines", "Patos"]`. Com a lista vazia e só as entrevistas, devolve os
    rótulos das pastas.
  - `territorio.test`: `chaveComunidade("Dona  Inês") === chaveComunidade("dona inês")`.
- [ ] **Step 2:** `npm test` mostra esses testes falhando pelo motivo certo.
- [ ] **Step 3:** implemente os 4 itens do bloco Produz.
- [ ] **Step 4:** `npm test` dá `fail 0`.
- [ ] **Step 5:** commit
  `feat: rota de territórios da equipe e lista guardada no tablet`, com as linhas Por quê,
  Recusado e Olhe da decisão A.

### Task 2: escolher o território no Início e mudar os nomes na tela

**Arquivos:** `app/page.jsx`, `data/perguntas.json` (texto da pergunta `municipio`),
`lib/territorio.mjs` (rótulo "Sem território"), `app/consolidado/page.jsx`, `scripts/cdp.mjs`,
`scripts/validar.mjs`, `scripts/usabilidade.mjs`, `scripts/capturar-telas.mjs`,
`test/tranca.test.mjs` e `test/territorio.test.mjs`.

**Consome:** `buscarTerritorios` e `listaDeTerritorios` (Task 1).

**Produz:** o comando `abrirTerritorio(nome = "Patos")` em `scripts/cdp.mjs`, que substitui o
`abrirBateria`. Ele toca o botão com o nome, se existir. Senão, preenche "Novo território" e toca
"Abrir território".

- [ ] **Step 1: testes que falham.**
  - `tranca.test`: o contexto do Início ganha `buscarTerritorios` (falso, que devolve uma
    lista) e `listaDeTerritorios`. O teste atual da bateria é reescrito:
    - com `buscarTerritorios → ["Dona Inês", "Patos"]`, existem os botões "Dona Inês" e "Patos";
    - "Escolha o território para começar" está desligado;
    - tocar "Patos" grava `armazem["bateria-municipio"] === "Patos"`, e o texto mostra
      "Território: Patos · 0 entrevista(s)";
    - "Trocar de território" remove a chave e volta a mostrar os botões;
    - digitar " Serra Branca " em "Novo território" e tocar "Abrir território" grava
      "Serra Branca".
  - `tranca.test`: com `armazem["bateria-municipio"] = "Patos"` antes do efeito, a tela já abre com
    "Território: Patos". Acrescente a opção `local` ao `tela()` para semear o armazém.
  - `territorio.test`: o rótulo da pasta vazia é "Sem território".
- [ ] **Step 2:** veja os testes falharem.
- [ ] **Step 3: tela.**
  - `app/page.jsx` passa a usar os textos das Restrições.
  - Os botões são `className="opcao"` dentro de `className="opcoes"`, como no componente
    `Escolha`.
  - A pergunta `municipio` passa a se chamar "Território (município)".
  - No consolidado, o filtro vira "Território" / "Todos os territórios", e o resumo diz
    "Território: X".
- [ ] **Step 4: scripts.**
  - Troque `abrirBateria` por `abrirTerritorio` nos 3 scripts.
  - O `26-bateria` vira `26-territorio`:
    - sem território, o botão de começar está desligado;
    - "Novo território" → "Dona Inês" → abre;
    - a entrevista nasce com "Dona Inês";
    - o Início mostra "Dona Inês (1)";
    - "Trocar de território" mostra o botão "Dona Inês";
    - tocar nele abre de novo.
- [ ] **Step 5:** `npm test` dá `fail 0`, e depois commit `feat: escolher o território numa lista no Início`.

### Task 3: filtros de território e período no painel

**Arquivos:** `app/painel/page.jsx` e `test/painel-telas.test.mjs`. Leia esse teste antes:
ele já renderiza o painel.

**Consome:** `filtrar(entrevistas, { municipio, desde, ate })` e `porMunicipio` de
`lib/territorio.mjs`.

- [ ] **Step 1: teste que falha** em `painel-telas.test`. Com 2 entrevistas em "Patos" e 1 em "Dona
  Inês", no mesmo dia:
  - escolher "Patos" no select "Território" deixa o total em 2;
  - "Período: de" depois do dia deixa o total em 0.
- [ ] **Step 2:** veja o teste falhar.
- [ ] **Step 3: implementação.**
  - O estado `filtro = { municipio: null, desde: "", ate: "" }`.
  - O resumo é calculado sobre `filtrar(...)`.
  - Os 3 controles vão dentro do `.filtros-territorio` que já existe, com os mesmos rótulos do
    consolidado.
  - Valem para "Meu painel" e para "Equipe".
- [ ] **Step 4:** `npm test` dá `fail 0`, e depois commit `feat: painel filtra por território e período`.

### Task 4: verificação, revisão e publicação

- [ ] `npm test`, depois `npm run build` (deve gerar `out/index.html`).
- [ ] `npx wrangler pages dev out --port 8788` e Chrome com microfone falso, depois `validar`: só o
  `13-limite` falha. Também `test:ui`, sem problemas.
- [ ] README: descreva o território numa frase.
- [ ] Registro da decisão:
  - crie `ARCHITECTURE.md` na raiz do workspace, com as forças aprovadas;
  - crie `decisions/2026-12-11-territory-list-from-interviews.md`.
- [ ] Revisão do branch inteiro, com revisor em Opus. Corrija Critical e Important com TDD.
- [ ] Push no `master`, prévia `--branch=territorios`, smoke `26-territorio` na prévia, depois
  `npm run deploy` e smoke na produção.
- [ ] Atualize `current-state.md` e `session-log.md`.
