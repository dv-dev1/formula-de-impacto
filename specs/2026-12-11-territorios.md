# Territórios salvos e compartilhados pela equipe

## Intenção
Áudio do cliente em 11/12/2026. Ele quer **escolher o território** (por exemplo, Dona Inês) numa lista
salva, sem digitar de novo a cada bateria. Ele quer criar território novo quando precisar, sem
carregar a lista de todos os municípios do país, e quer **filtrar por território**: dois territórios
no mesmo dia não podem se misturar na consulta por dia. A **equipe inteira** vê a mesma lista
(decisão do Daniel).

"Território" é o mesmo que o município da bateria: a pergunta `municipio`, que já existe.

## Decisões
- **De onde vem a lista** (opção A, aprovada): ela vem das próprias entrevistas.
  - `GET /api/territorios`, autenticado como `/api/painel`, devolve os valores distintos de
    `respostas.municipio` de todas as entrevistas não apagadas da equipe, para qualquer papel.
  - A deduplicação usa `chaveComunidade`, e fica a grafia mais recente.
  - Não há tabela nem migração.
  - O tablet guarda a última lista em `localStorage["territorios-equipe"]` e a usa sem sinal.
  - Recusado:
    - **B**, tabela `territorios` com fila offline de criação: cria um segundo ponto de sincronização
      e permite duas verdades (tabela × entrevista);
    - **C**, só o coordenador cria: trava em campo o entrevistador que chega a um município fora da
      lista, sem sinal.
- **Início:**
  - sem território aberto, o cartão "Em qual território você vai entrevistar?" mostra botões, em
    ordem alfabética, com a lista da equipe somada às pastas do aparelho. Um toque abre o
    território. Abaixo, o campo "Novo território" e o botão "Abrir território";
  - com território aberto, aparece "Território: **X** · N entrevista(s)" e o botão "Trocar de
    território", sem confirmação, porque não apaga nada;
  - a pasta sem nome vira "Sem território".
- **Nomes na tela:**
  - a pergunta `municipio` passa a se chamar "Território (município)" (o id não muda);
  - o filtro do consolidado vira "Território", com "Todos os territórios";
  - o resumo do recorte diz "Território: X".
- **Painel:** ganha os filtros Território e Período (de/até), com o mesmo `filtrar` do consolidado.
- `chaveComunidade` junta espaços repetidos ("Dona  Inês" = "Dona Inês"). Isso vale também para
  comunidade.

## Critério de aceite
- `npm test` dá `fail 0`. Cada teste novo é visto falhando antes de valer.
  - `servidor.test`:
    - a rota junta territórios de duas contas, sem as apagadas nem as vazias, com o nome aparado;
    - "Patos" e "patos" saem da rota como grafias distintas e viram um só botão no cliente
      (`listaDeTerritorios`, em `territorio.test`), porque o worker não importa `territorio.mjs`;
    - sem credencial a resposta é 401.
  - `enviar.test`: `buscarTerritorios` guarda a lista e, sem sinal, devolve a última guardada.
  - `tranca.test` (Início):
    - a lista guardada vira botões, e tocar um botão abre o território;
    - "Trocar de território" volta para a lista;
    - um território novo digitado abre.
  - `territorio.test`: espaço repetido cai na mesma chave.
- `npm run build` gera `out/index.html`.
- `npm run validar`: só o `13-limite` falha. O `26-bateria` é reescrito para o fluxo novo.
- `npm run test:ui`: nenhum problema de usabilidade.

## Fora de escopo
- Renomear ou apagar um território pela tela. Para corrigir uma grafia, é preciso editar as
  entrevistas.
- Território formado por vários municípios.
- A lista oficial do IBGE.
