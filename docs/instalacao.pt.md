# Instalação

## Requisitos

- **Node.js 18+** instalado na máquina

Se você não tem Node.js, instale em [nodejs.org](https://nodejs.org) e volte aqui.

---

## Um comando, isso é tudo

Na raiz do projeto legado que você quer analisar:

```bash
npx wrxn-reversa install
```

O instalador faz tudo isso pra você:

1. Detecta as engines de IA presentes no ambiente (Claude Code, Codex, Cursor, Gemini CLI, Windsurf)
2. Confirma quais engines configurar; instala o pacote completo, sem seleção de times
3. Coleta nome do projeto, idioma e preferências
4. Instala as skills em `.agents/skills/` e cria links por skill ou cópias para Claude Code e Kiro quando selecionados
5. Grava o cartão de roteamento em um bloco com marcas no `AGENTS.md`, no `CLAUDE.md` para Claude Code e nos arquivos de regras das engines.
6. Cria a estrutura `.reversa/` com estado, configuração e plano
7. Gera o manifesto SHA-256 para atualizações seguras no futuro

É tipo um `npm install`, mas para o seu time de agentes de engenharia reversa.

---

## O que é criado no projeto

```
projeto-legado/
├── .reversa/               ← estado, config e contexto da análise
├── .agents/skills/         ← agentes universais (todas as engines)
├── .claude/skills/         ← mirror para Claude Code
├── .claude/rules/reversa.md ← cartão de roteamento do Claude Code (se escolhido)
├── .agents/rules/reversa.md ← cartão de roteamento do OMP e de outros harnesses
├── AGENTS.md               ← bloco de roteamento do Reversa com marcas
├── CLAUDE.md               ← bloco de roteamento do Reversa com marcas (se escolher Claude Code)
└── _reversa_sdd/           ← onde as especificações serão geradas (vazio inicialmente)
```

!!! success "Seus arquivos ficam intactos"
    O instalador cria arquivos novos. Num arquivo de instruções que já existe, ele só adiciona um bloco do Reversa com marcas, e só se você escolher "Merge". Ele nunca apaga os seus arquivos.

---

## Backup antes de começar

!!! warning "Recomendação forte: faça um backup"
    Embora o Reversa nunca modifique seus arquivos, agentes de IA podem cometer erros. Antes de iniciar a análise:

    1. Certifique-se de que todos os arquivos estão commitados no Git
    2. Tenha o repositório no GitHub, GitLab ou Bitbucket
    3. Faça uma cópia local da pasta como segurança extra: `cp -r meu-projeto meu-projeto-backup`

    Se algo inesperado acontecer, `git restore .` resolve.

---

## Instalando em outra engine depois

Se depois quiser adicionar suporte a mais uma engine (por exemplo, você instalou só para Claude Code e agora quer Codex também):

```bash
npx wrxn-reversa add-engine
```

O instalador detecta o que já existe e adiciona só o que falta.

---

## Repositórios de código coordenados a partir de um hub

Um time pode manter as specs, os planos e o estado dos fluxos Reversa num repositório, o hub, e o código em outros repositórios.
Cada repositório de código recebe uma instalação satélite: as skills e as regras dos agentes, sem specs e sem estado de fluxo.

```bash
# No repositório de código
npx wrxn-reversa install --role=satellite

# No hub
npx wrxn-reversa repo add web ../shop-web
npx wrxn-reversa repo list
```

O instalador pergunta o papel do repositório; `standalone` é o padrão e a resposta recomendada.
Um satélite recebe as skills, o cartão do trabalhador nos arquivos de instrução, `.reversa/state.json` com `role: "satellite"`, a política de edição do legado e `.reversa/hooks/`.
Ele não recebe `plan.md`, `hooks.yml`, `setup.json`, `config.toml`, `config.user.toml`, templates do forward nem pasta de specs.
O cartão do trabalhador substitui o cartão de roteamento: nenhum fluxo Reversa começa num satélite.
Num satélite, `.reversa/` é a única pasta do Reversa.

`repo add <id> <caminho>` confere que o caminho é um repositório Git com instalação satélite da mesma versão de pacote do hub.
Ele grava o `.reversa/repositories.json` do hub e o bloco `coordinator` do `.reversa/state.json` do satélite.
O ID tem de 2 a 32 letras minúsculas, dígitos ou hifens e começa com letra; `hub` é reservado.
Um idioma de skills diferente é permitido e informado.
`repo list` informa um satélite com versão diferente, um satélite que mudou de lugar e um satélite com arquivos de skill diferentes do pacote.
`repo remove <id>` remove o registro e o bloco `coordinator` do satélite.
Só o dono altera `.reversa/repositories.json`; os agentes passam ao dono o comando a rodar.

`role set satellite` transforma uma instalação standalone existente em satélite.
O comando é recusado enquanto o repositório tem estado de fluxo: um fluxo ativo, fases concluídas ou uma pasta de saída do Reversa.
`role set standalone` pede confirmação e recomenda manter o satélite.
O hub guarda os registros de despacho das delegações coordenadas em `.reversa/context/delegations/`, que o instalador mantém fora do Git.
