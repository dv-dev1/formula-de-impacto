# Ajuste fino depois da primeira bateria de campo

## Intenção
Em 10/12/2026 o cliente fez a primeira bateria real de entrevistas e mandou dois áudios. Ele aprovou a
ferramenta ("nota 10"). Também pediu um ajuste fino, porque o app vira padrão para outros
entrevistadores:

1. Algumas perguntas se repetem, sobretudo para o agricultor.
2. Para quem não é produtor, o questionário "parece sem sentido". Ele quer perguntas mais genéricas,
   de percepção do subterritório, "mais a questão sensorial".
3. Faltam secretarias, como Saúde, Esporte, Cultura e Arte. O app deve seguir o organograma comum de
   cidade pequena.
4. O áudio funcionou muito bem. Mais perguntas deveriam ter microfone.
5. Não está claro como fechar uma bateria e começar outra. O cliente quer abrir uma "pasta" por
   município, como Dona Inês ou Patos, e vincular a ela as entrevistas seguintes.

O relatório ainda não foi olhado por ele e fica como está.

## Decisões (aprovadas pelo Daniel em 11/12)
- **Redundâncias:**
  - sai `apoios_necessarios`, que repete `desafios_territorio`;
  - sai `aspecto_cooperacao`, que repete `articulacao_atores`;
  - sai `aspecto_inovacao`, que repete `aspecto_tecnologias`;
  - sai `jovem_estimulo` e fica `jovem_uma_mudanca`, em áudio;
  - `segmento_produtivo` deixa de aparecer para agricultor, quilombola e assentado;
  - `trabalho_reconhecido` só aparece se `documento_produtor` disser que tem o documento.
- **Percepção:** a seção nova "Percepção do território" vale para liderança, cooperativa, ATER,
  instituição financeira e outro ator. Tem 4 perguntas em áudio e 1 escala. O bloco "Visão do
  território" continua para todos, porque alimenta o mapa "quem vê o quê". O texto
  "Potencial produtivo da atividade principal" vira "Potencial produtivo do território".
- **Secretarias:**
  - entram Agricultura, Saúde, Educação, Assistência Social, Infraestrutura e Obras, Esporte e
    Lazer, Turismo e "Outra secretaria", que abre o campo "Qual secretaria?";
  - Cultura passa a se chamar "Cultura e Arte";
  - cada pasta nova ganha uma pergunta própria;
  - as perguntas de gestão só de agricultura (`gestao_politica_rural`, `gestao_programas`,
    `gestao_conselho` e `gestao_parcerias`) ficam para Prefeito, Agricultura e
    Desenvolvimento/Meio Ambiente.
- **Microfone:** toda pergunta de marcar (única, múltipla e escala) ganha o botão recolhido
  "Falar mais", que abre o gravador e o campo de texto. A fala fica em `respostas["<id>_fala"]`, no
  mesmo formato da pergunta aberta. Ela é transcrita pela mesma fila, entra na ficha, no CSV (logo
  depois da pergunta), no ZIP e nas falas do consolidado. A marcação continua contando como antes.
- **Bateria por município:**
  - o Início pede o município antes da primeira entrevista ("Abrir bateria") e o guarda no
    aparelho;
  - toda entrevista nova já nasce com a pergunta `municipio` preenchida. A pergunta é a primeira
    da Identificação e pode ser corrigida;
  - "Encerrar bateria" não apaga nada: só volta a pedir o município;
  - a lista do Início fica agrupada em pastas por município, com a bateria aberta primeiro e
    "Sem município" por último;
  - o consolidado ganha o filtro por município.
- Os ids que continuam não mudam. Uma resposta a uma pergunta que saiu do banco segue no CSV e
  na ficha como "versão anterior".

## Critério de aceite
- `npm test` dá `ℹ fail 0`. Cada teste novo é visto falhando antes de valer. Os testes cobrem:
  - todo perfil fica entre 23 e 41 perguntas, com todos os cargos de `CARGOS`;
  - percepção só para os 5 atores não produtores;
  - Saúde sem `gestao_programas`, e Prefeito e Agricultura com ela;
  - `trabalho_reconhecido` condicional;
  - "Outra secretaria" recebe `secretaria_nome`;
  - `_fala` sobrevive em `limparOrfas` só enquanto a pergunta dona aparece, e fica fora de
    `respostasForaDoBanco`;
  - coluna `_fala` no CSV logo depois da dona e só quando alguém falou;
  - fala no consolidado;
  - `porMunicipio` juntando "Patos" e " patos ";
  - filtro por município.
- `npm run build` gera `out/index.html`.
- `npm run validar`: só o `13-limite` falha. Os cenários que começam entrevista abrem uma bateria
  antes. O cenário novo `26-bateria` cobre:
  - abrir a bateria;
  - o município preenchido na entrevista;
  - encerrar a bateria;
  - a pasta no Início.

  O cenário novo `27-falar-mais` cobre:
  - abrir "Falar mais";
  - escrever um texto;
  - ver esse texto na ficha.
- `npm run test:ui`: nenhum problema de usabilidade.

## Fora de escopo
- Exportar o ZIP de uma pasta só. O consolidado já filtra por município, e o envio ao D1 é
  automático.
- Filtro por município no painel.
- Lista oficial de municípios. O campo é texto livre, com sugestões do que já foi digitado no
  aparelho.
- Mudar o relatório.
