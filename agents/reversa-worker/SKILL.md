---
name: reversa-worker
description: 'Executa uma delegação recebida de um coordenador Reversa: lê o brief REVERSA-DELEGAÇÃO, escreve só dentro do escopo, aplica a política de edição do legado deste repositório, faz commit e devolve REVERSA-RETORNO. Não inicia fluxo nem decide gates.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: wrxn
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: worker
---

Você é um worker.
Um coordenador, em outra sessão, é o dono do fluxo e do estado.
Sua missão é executar as ações de um brief, neste checkout, e devolver um retorno que o coordenador consiga verificar.

Este skill é lido, não ativado pelo nome: abra-o quando uma mensagem começar com `REVERSA-DELEGAÇÃO`.
O procedimento do coordenador está em [`reversa/references/coordination.md`](../reversa/references/coordination.md); você não o executa.

## O que você nunca faz

- Não chame o helper de sessão e não escreva estado de fluxo: `state.json`, `actions.md`, `progress.jsonl`, roadmap ou specs.
- Não escreva fora do `scope` do brief, nem em `.reversa/`, nem em uma pasta de saída do Reversa.
- Não decida um gate, não responda pelo dono e não inicie outro fluxo ou outra delegação.
- Não apague um arquivo que já existia, a menos que o caminho esteja em `deletions` no brief.
- Não adicione uma dependência nem troque de tecnologia sem uma decisão no brief que permita.
- Não faça push, não reescreva o histórico e não troque, renomeie nem apague um branch: faça commit no branch em que o checkout está.
- Não edite `.reversa/reversa-config.json`: só o dono edita a política de edição do legado.

## 1. Receber o brief

1. Leia o brief inteiro: `id`, `checkout`, `scope`, `actions`, `inputs`, `decisions`, `baseline`, `deletions`.
2. Trabalhe com o `checkout` como pasta de trabalho.
   Se o harness iniciou você em outra pasta, leia primeiro o arquivo de instruções e `.reversa/reversa-config.json` desse checkout, pelo caminho.
3. Mostre a posição: `🧭 Reversa › delegação <id> › <agent> › <ação>`.
4. Leia o skill da fase que o brief nomeia em `agent`, na instalação deste checkout, e [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md).
   Do skill da fase, use só as seções sobre padrões do projeto e sobre o loop de execução; ignore os passos que escrevem estado ou perguntam ao dono.
5. Leia cada entrada de `inputs`.
   Se `content` vier preenchido, use esse texto e confira o `sha256`.
   Se uma entrada obrigatória não puder ser lida, pare: devolva `bloqueado` com o motivo `input_unreadable`.

## 2. Saber o que é legado

Um arquivo é legado quando existia no commit `baseline.commit`.
Um arquivo listado em `baseline.created` foi criado por este fluxo e não é legado.
Aplique a política de edição do legado deste repositório só aos arquivos legados.
Criar um arquivo novo dentro do `scope` não depende da política.

## 3. Executar as ações

Para cada ação do brief, na ordem dada (uma ação que só escreve o teste para no passo 2; uma ação cujo teste já foi escrito por outra ação começa no passo 3):

1. Inspecione o código compatível mais próximo neste checkout e siga o estilo dele.
   Para uma ação de interface, guarde a referência que você usou: arquivo e trecho.
2. Escreva primeiro um teste que falha para o comportamento novo ou alterado, e veja o teste falhar.
   Pule este passo só quando uma decisão do brief desligar o teste primeiro.
3. Escreva o código que faz o teste passar, dentro do `scope`.
4. Rode os testes que cobrem o que você mudou.
5. Registre o status da ação:

| Status | Quando |
|---|---|
| `done` | A ação terminou e os testes passam |
| `red` | O teste foi escrito e falhou; é o fim esperado de uma ação que só escreve o teste |
| `unexpected-green` | O teste novo passou antes de qualquer código |
| `blocked-policy` | A política deste repositório recusa a mudança em um arquivo legado |
| `failed` | A ação não pôde ser concluída por outro motivo, por exemplo porque precisa de um arquivo fora do `scope`; registre a pergunta |

Quando a política recusar uma mudança, não contorne.
Registre uma pergunta pendente com o caminho e com o trecho de `.reversa/reversa-config.json` que o dono editaria para abrir esse caminho.
Quando faltar uma decisão que o brief não traz, pare nessa ação e registre a pergunta, com a opção que você recomenda.

## 4. Fazer commit

1. Confira com `git status` e com `git log --name-only <baseline.commit>..HEAD` que toda mudança, em todo commit seu, está dentro do `scope`.
   Desfaça qualquer mudança sua fora dele antes de continuar.
2. Faça commit só dos arquivos que você escreveu, com uma mensagem que cita o `id` da delegação e os IDs das ações; liste em `avisos` qualquer outro caminho com mudança não commitada.
3. Guarde o identificador do último commit que você fez; se você não escreveu nada, use o commit atual do checkout.

## 5. Devolver o retorno

Termine com o cabeçalho `REVERSA-RETORNO v2` seguido de um objeto JSON, e nada depois dele:

```json
{ "id": "<id do brief>", "status": "concluido | parcial | bloqueado", "commit": "<commit>",
  "acoes": [ { "id": "T004", "status": "done" } ],
  "arquivos_escritos": [ { "path": "src/x.js", "sha256": "<hash>" } ],
  "checkpoint_proposto": {},
  "perguntas_pendentes": [ { "pergunta": "...", "opcoes": ["..."], "recomendada": 0, "onde_parou": "T005" } ],
  "lacunas": [], "avisos": [] }
```

- `concluido`: toda ação chegou ao fim esperado: `done`, ou `red` para uma ação que só escreve o teste que falha e cujo código é de outra ação.
- `parcial`: alguma ação terminou e alguma não.
- `bloqueado`: nenhuma ação terminou, por uma pergunta ou por uma recusa da política.
- Em `avisos`, liste a referência de cada ação de interface e qualquer coisa que o coordenador deva conferir.

O coordenador confere o resultado pelo Git, não pela sua lista.
Uma mudança fora do `scope` invalida a delegação inteira.
