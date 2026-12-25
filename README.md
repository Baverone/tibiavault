# TibiaVault

> Chamava-se **Calculadora de Experiência do Tibia** (`calculadora-tibia`) até
> 15/09/2026; passou a TibiaVault, a par do `riftvault` e do `mtgvault`
> (decisão do André). Repositório `Baverone/tibiavault`, pasta local
> `C:\Users\Catarina\tibiavault`. O GitHub redirecciona o nome antigo.

Aplicação web para acompanhar o progresso de XP de dois personagens —
**Baverone** (Royal Paladin) e **Bluey The Cat** (Exalted Monk) — com
recolha diária automática do guildstats.eu, gráfico de progressão com
período à escolha, previsão de níveis com janela simétrica, timers de hunt
sempre visíveis, calculadora de varinhas de treino, a contagem dos dias até
os dois poderem partilhar XP, e páginas de utilitários
com os spots livres do Celesta, a stamina e as flechas.

> **Setembro de 2026 — a casca comum.** A app era uma página só, com uma fila
> de três separadores no topo e uma segunda fila dentro do terceiro. Passou a
> ter a mesma casca do `mtgvault` e do `riftvault`: barra lateral fixa agrupada
> por secções (a mesma num painel ☰ no telemóvel), cabeçalho de página com
> migalhas, e um endereço por página. Ver [A casca](#a-casca-a-identidade-comum-baverone)
> mais abaixo.

> **Setembro de 2026 — grande limpeza.** A app tinha 6 personagens em 3
> equipas, uma calculadora de hunt, uma checklist de Quests & Bosses, um
> tracker de Soul Cores, um registo de modificadores do Tibiadrome, input
> manual de XP e uma aba "Equipa" inteira já desligada da navegação mas ainda
> no repositório. Saíram todos: 1139 linhas de código que nada importava, mais
> as funcionalidades que existiam e não se usavam. O que ficou é o que se usa
> mesmo. Ver o histórico do git se alguma delas fizer falta.

## Duas armadilhas a não pisar

Não há `CLAUDE.md` neste repositório — este README faz esse papel. As duas
coisas que já causaram confusão e não podem voltar a acontecer:

1. **O site corre no GitHub Pages, em `https://tibia.baverone.com/`**
   (domínio próprio). Saiu do Vercel a 24/09/2026 — decisão do André, tudo
   no GitHub; quem publica é o workflow
   [`pages.yml`](.github/workflows/pages.yml), em cada push para o `main` que
   mexa no código. Confirmado a 25/10/2026: o site responde com
   `server: GitHub.com`. Até essa data este ponto ainda dizia «corre no
   Vercel», o que já era falso há um mês. O `vite.config.ts` **não tem**
   `base` e não pode passar a ter: com o domínio próprio o site é servido a
   partir da raiz (`/assets/...`), e um `base: '/tibiavault/'` parte-o.
2. **O prefixo `'calculadora-hunt:'` do `localStorage`
   (`src/storage/huntPlannerStorage.ts`) não se muda sem migração testada.**
   É a chave sob a qual os inputs da calculadora de hunt já estão guardados
   nos dispositivos do André. Mudar o prefixo sem ler a chave antiga e
   escrever na nova (com teste a provar isso) apaga esses dados aos olhos da
   app.

## Ligação ao GitHub

O repositório é público e serve de base de dados só-leitura: a app lê
`data/scraped-history/<personagem>.json` diretamente do
`raw.githubusercontent.com`. O par utilizador/repositório está em
[`src/config.ts`](src/config.ts) (`GITHUB_REPO`).

## Histórico dos skills (20/11/2026)

Pedido do André: os skills escritos nas **Varinhas de treino** ficam gravados,
para ver a evolução e comparar os eventos. O botão **«Gravar leitura»** escreve
em `data/skills-history/<personagem>.json`; os eventos (nome, início, fim) vão
para `data/skills-history/eventos.json`. A secção **Evolução dos skills** mostra
um gráfico por skill, com os eventos sombreados, e o ritmo em níveis por dia
dentro e fora dos eventos. Desenho:
[`docs/superpowers/specs/2026-11-20-historico-skills-design.md`](docs/superpowers/specs/2026-11-20-historico-skills-design.md).

- **Quem grava é o browser**, pela API de conteúdos do GitHub, com uma chave
  *fine-grained* do André (só o `Baverone/tibiavault`, **Contents: Read and
  write**), colada uma vez em cada aparelho e guardada só no `localStorage`
  (`tibiavault:github-token`). Nunca vai para o repositório.
- **A chave pode morrer** (regenerada ou apagada no GitHub: deixa de servir em
  todos os aparelhos). Desde 16/12/2026 o campo da chave pergunta ao GitHub se
  ela vale, ao abrir a página e antes de a guardar (`checkToken`); com a chave
  recusada, o histórico lê-se sem ela (o repositório é público); e cada leitura
  fica primeiro no aparelho (`tibiavault:skills-pendentes:<personagem>:<hora>`,
  `storage/pendingReadings.ts`) e só sai de lá quando o GitHub a confirma.
  Antes, a leitura perdia-se e o histórico aparecia vazio.
- **Lê-se pela API** (`api.github.com`), não pelo `raw.githubusercontent.com`:
  o raw guarda cache e a leitura acabada de gravar «desaparecia».
- A tarefa `tibia-push` nunca escreve nesta pasta, e o `git pull --rebase
  --autostash` dela junta os commits do browser sem conflito.
- No Treino há também o **objetivo por varinhas**: escreve-se quantas Lasting
  Exercise se quer gastar e a calculadora diz o skill com que se fica (sem
  evento e com Double Skill), em vez do nível objetivo.

## Resumo mensal e anual (22/12/2026)

Página «Resumo» (`#resumo`): um cartão por personagem, do mês ou do ano, ao jeito do «Ano no Tibia» do
GuildStats. As contas estão em `src/domain/resumo.ts` e saem das leituras diárias, por isso os períodos
novos aparecem sozinhos. As mortes gravam-se em `data/scraped-history/mortes/` (`scripts/lib/mortes.mjs`,
na recolha diária) porque a ficha do Tibia só mostra 30 dias; antes de 22/11/2026 são um mínimo, tirado
dos dias em que a XP desceu.

## Bestiary: Soul Cores e Echo Wardens (25/12/2026)

Página «Bestiary» (`#bestiary`), ao jeito do Cyclopedia do jogo. Pedido do André: em cada criatura, um visto à
esquerda (Soul Core) e outro à direita (Echo Warden), para cada personagem, e a lista das Soul Cores a comprar para o
Monk — primeiro as que o Paladin também não tem.

- **Igual ao cliente** (pedido do André, 25/12): 5 × 3 quadros por página, pergaminhos das classes, triângulos nos cantos
  da moldura, criaturas pela ordem do jogo (`ordem` = raceId, em `data/bestiary-fontes/ordem.json`; 46 das mais
  recentes não o têm e ficam no fim). As peças estão em `src/assets/tibia-ui` (origem no `ORIGEM.md` de lá). O que o jogo não tem
  (personagem, filtros, chave) fica fora da janela.
- **O catálogo** (fixo): `src/data/bestiary/catalogo.json`, gerado por `node scripts/bestiary/gerarCatalogo.mjs` a
  partir da `mathiasbynens/tibia-json` (retrato da TibiaWiki) e da TibiaData (imagens). Correr outra vez quando um
  update trouxer criaturas. `data/bestiary-fontes/looks.json` são os outfits (do opentibiabr/canary) para as criaturas
  sem imagem oficial; sem nenhuma das duas aparece a inicial.
- **Os vistos**: `data/bestiary/<personagem>.json`, gravados pelo browser com a chave do GitHub, 2,5 s depois do último
  clique. Até o GitHub confirmar, cada visto fica no aparelho (`tibiavault:bestiary-fila:…`, uma entrada por visto).
- **A Soul Core guarda-se pelo nome do item**, o Echo pela criatura: Butterfly, Horse e Nomad têm variantes com a mesma
  core. Só as Common e Uncommon têm Echo Warden; o total de charm points (8722) está num teste.

## Bosses e Bosstiary (22/11/2026)

Página «Bosses» (`#bosses`): a rota de bosses de hoje, solo e team, e o Bosstiary de cada personagem.
Pedido do André: bosses solo que dropam bom equipamento, bosses só para o Bosstiary, e uma rotação
de team à parte, tudo interativo no site. Desenho em
`docs/superpowers/specs/2026-11-22-bosses-design.md`, plano em `docs/superpowers/plans/2026-11-22-bosses.md`.

- **O catálogo** (fixo): `src/data/bosses/catalogo.json`, gerado por
  `node scripts/bosses/gerarCatalogo.mjs` a partir das pesquisas em `data/bosses-fontes/` (solo e team,
  22/11/2026) e dos blocos da rota em `scripts/bosses/blocos.mjs`. Um boss sem bloco faz o gerador
  falhar com o nome. Para acrescentar bosses (um update novo): juntá-los à fonte, dar-lhes um bloco,
  regenerar, `npm test`.
- **O estado** de cada personagem: `data/bosstiary/<royal-paladin|exalted-monk>.json`, gravado pelo
  browser na API de conteúdos do GitHub com a mesma chave dos skills (`storage/githubContents.ts`, que
  passou a ser comum). Só guarda kills, última kill e o que ele mudou à mão; as alterações aplicam-se
  como diferenças, em fila, 2 s depois do último clique.
- **O boosted** vem da TibiaData (`storage/boostedBoss.ts`); uma kill nele conta 3.
- **Estimativas marcadas:** os níveis solo (quase todos os do Monk) e os tempos não têm fonte; aparecem
  com «~». As regras do Bosstiary (kills e pontos) estão confirmadas; o bónus de loot é a fórmula de 2022.
- **Sem cooldowns** (22/11/2026, pedido do André): a rota não conta cooldowns, o jogo já os mostra.
- **Raros** (22/11/2026): os bosses de spawn raro que contam para o Bosstiary (65 a 22/11), com a chance
  de hoje do GuildStats (`https://guildstats.eu/bosses?world=Celesta`). O GuildStats só se lê no Chrome
  do André (regra de 21/10 do ai-pc: nada de fetch nem headless), por isso
  a tarefa `tibia-raros-chrome` do ai-pc (11:10, reserva 13:45; 22/11/2026 o André subiu o limite do
  GuildStats para 3 páginas por dia + 1 de reserva) abre a página no Chrome dele, tira as linhas por
  JavaScript e corre `node scripts/bosses/lerRaros.mjs --linhas <linhas.json>`, que grava
  `data/bosses-raros/celesta.json` só quando a previsão muda; commita sem push e o `tibia-push` envia.
  `lerRaros.mjs <página.html>` aceita também uma página guardada. A ficha de cada raro (classe do Bosstiary e local, da TibiaWiki) está em `data/bosses-fontes/raros.json`,
  feita por `node scripts/bosses/fontesRaros.mjs`; quando o `lerRaros` disser `semFicha`, corre-se esse
  script e o gerador do catálogo.

## Como correr o projeto

```bash
npm install
npm run dev
```

Abre o URL indicado pelo Vite (normalmente http://localhost:5173).

Outros comandos:

```bash
npm run build     # build de produção (inclui verificação de tipos TypeScript)
npm run preview   # serve o build de produção localmente
npm run lint      # linter (oxlint)
npm test          # testes dos scripts .mjs e do domínio .ts (node --test, sem rede)
```

Os testes cobrem a lógica pura dos scripts — o parser da tabela do guildstats
e o cálculo das janelas livres do Celesta — e, desde setembro de 2026, também
o domínio TypeScript da app, com fixtures locais e sem um único pedido de rede:
o resumo do Início (`homeSummary.test.ts`) e a **navegação**
(`navigation/pages.test.ts`, que é o que garante que nenhuma página fica fora
do menu, que nenhum atalho aponta para lado nenhum e que os separadores antigos
guardados no browser não voltam a abrir um ecrã vazio).

Os módulos que os testes alcançam escrevem os imports locais **com extensão**
(`'./experienceTable.ts'`): o `node --test` corre sem passo de build e exige-a,
e o Vite resolve-a na mesma. Pela mesma razão o `IconName` vive num `.ts`
(`components/shell/iconPaths.ts`) e não no `.tsx` do componente — o
`tsconfig.node.json` não sabe de JSX.

O `npm test` corre com `--experimental-strip-types`, que é o que permite ao
`node --test` executar um `.test.ts` sem passo de build nem dependências
novas. Os ficheiros `src/**/*.test.ts` saem do `tsconfig.app.json` (que não
tem os tipos do Node) e entram no `tsconfig.node.json` — é a única razão por
que os dois tsconfig se tocam. Componentes React continuam sem testes: aí a
verificação é o `tsc` do `npm run build`.

## Stack

- **React + Vite + TypeScript** — arranque e HMR rápidos, tipos para manter os
  cálculos (níveis, XP, hunt) com contratos claros à medida que o projeto crescer.
- **Recharts** para os gráficos de XP.
- **Cada página tem endereço** (`#inicio`, `#baverone`, `#celesta`, …). Sem
  hash nenhum, abre onde ficou da última vez (`src/storage/activeTab.ts`): quem
  a abre no telemóvel antes de ir caçar abre-a para ver a mesma coisa que viu
  ontem. O id guardado é confrontado com as páginas que existem hoje, para um
  separador antigo guardado no browser não deixar ninguém num ecrã vazio. Sem
  `localStorage` (janela privada) abre no Início. As secções da página de uma
  personagem também têm endereço (`#bluey/treino`; o antigo `#treino` sozinho
  abre a personagem onde se estava) — `parseRoute` em `navigation/pages.ts`.
  Cada página põe o seu título no separador («Stamina · TibiaVault»).
- Sem backend próprio: persistência local via `localStorage` (os campos das
  calculadoras, o filtro de spots) + um repositório GitHub público como "base
  de dados" partilhada só-leitura (histórico recolhido automaticamente — ver
  secção abaixo).
- Sem framework CSS — `src/styles/tokens.css` (as variáveis),
  `src/styles/shell.css` (a casca) e `src/styles/theme.css` (os componentes
  desta app). Sem assets oficiais do Tibia.
- **Os gráficos carregam à parte.** O Recharts sozinho eram dois terços do
  JavaScript da app e estava no caminho crítico de quem só quer ver os timers.
  Tanto o `CharacterPage` como o `HomePage` o importam com `React.lazy` — o
  arranque fica nos ~270 KB (84 KB gzipped) e o Recharts vai num pedaço à parte.

## A casca: a identidade comum Baverone

Pedido do André (24/09/2026): o tibiavault passa a usar **a mesma casca** do
`mtgvault` e do `riftvault`. A referência é o
`mtgvault/site_shell.py`; aqui é React, mas os nomes de classe, os tamanhos e
os cortes de media query são os mesmos.

- **Barra lateral fixa** à esquerda a partir dos 900 px, agrupada por secções,
  com o link `← baverone.com` no topo e o logótipo quadrado com a inicial na
  cor do projeto (verde `#38d39f`). No telemóvel, **a mesma navegação** num
  painel que abre no botão ☰.
- **Cabeçalho de página** com migalhas, título, subtítulo e área de ações.
- **Nada de filas de botões com scroll lateral.** As páginas compridas (as das
  personagens) têm um índice vertical que no telemóvel vira um `<select>`; os
  onze botões de Loyalty do treino de skills passaram a um seletor curto.
- **Ícones SVG em linha** (`src/components/shell/iconPaths.ts`), traço 1.8,
  `currentColor` — nunca emojis na navegação. Um emoji é desenhado pelo
  sistema, tem cor própria e não acende com o rótulo quando o item fica ativo.
- **Zero scroll horizontal a 1440 e a 390 px**, medido num Chrome a sério (ver
  "Como se mede o layout", abaixo).
- Textos explicativos longos vivem num `<details>` **"Como ler esta página"**,
  no rodapé (`src/pages/ajuda.tsx`), e não à frente dos números.

Quem manda na navegação é `src/navigation/pages.ts` — uma página nova é uma
linha nessa lista, e é essa mesma lista que os testes usam para garantir que
não há páginas fora do menu nem atalhos partidos.

## Telemóvel

O ecrã de referência é um telemóvel de 390 px — é aí que a app se abre para ver
se dá para caçar. O corte da casca fica nos 899 px (barra lateral → painel ☰) e
há um segundo aos 560 px para o que é desta app. Alvos de toque de 40 px
mínimos em tudo o que se carrega.

## Recolha automática diária de XP

**A recolha corre no PC, não no GitHub Actions.**

O guildstats.eu responde `403` a todos os IPs dos runners do GitHub. Entre
21 e 31 de agosto de 2026 o workflow correu todos os dias, ficou **verde**
todos os dias e não recolheu um único dia: as 3 tentativas levavam 403, o
script tratava isso como falha transitória e saía com código 0. Dez dias de
XP perdidos sem um único sinal. Do IP de casa o guildstats responde
normalmente — daí a mudança.

### O que corre onde

*Tabela revista na auditoria de 11/11/2026: a anterior ainda falava do
Agendador de Tarefas de hora a hora e de 5 em 5 minutos, que já não existe.*

| Onde | O quê | Quando |
| --- | --- | --- |
| ai-pc, tarefa `tibia-xp` | [`scripts/scrape-experience.mjs`](scripts/scrape-experience.mjs) — Baverone pelos highscores (TibiaData) — **commit sem push** | 10:05, 13:05, 20:05 |
| ai-pc, tarefa `tibia-xp-chrome` | XP do Bluey lida no guildstats.eu pelo Chrome do André — **commit sem push** | 10:30, 13:30 |
| ai-pc, tarefa `tibia-push` | [`scripts/push-hunts.ps1`](scripts/push-hunts.ps1) — a **única porta de saída** para o GitHub | 10:20, 13:20, 20:20 |
| ai-pc, tarefa `tibia-site` | confirma que https://tibia.baverone.com/ está de pé | 10:40, 20:40 |
| GitHub Actions | [`scrape-experience.yml`](.github/workflows/scrape-experience.yml) — só o alarme de frescura | 1×/dia (12:00 UTC) |
| GitHub Actions | [`pages.yml`](.github/workflows/pages.yml) — lint, testes, tipos e build; só publica se tudo passar | em cada push de código |

O `scrape-xp-local.ps1` e a tarefa `\CalculadoraTibia-RecolhaXP` do Agendador
estão **desligados**; as tarefas `tibia-celesta`/`tibia-reservas` (Discord)
estão arquivadas desde 15/09/2026.

Só o `push-hunts.ps1` faz push. Desde 11/11/2026 o commit dele só leva os
ficheiros das hunts (nada do que outra sessão deixe em staging), só publica a
partir do `main`, e falha alto se o `--autostash` não conseguir repor as
alterações locais (antes dizia «publicado» com marcas de conflito na árvore).

### Como funciona a recolha

Até 14/10/2026 os dois vinham do histórico do guildstats.eu
(`include/character/tab.php`), que passou a exigir browser (challenge do
Cloudflare). Desde 21/10/2026 cada um tem a sua fonte (`source` em
[`scripts/lib/trackedPlayers.mjs`](scripts/lib/trackedPlayers.mjs)):

| Boneco | Fonte | Código |
| --- | --- | --- |
| Baverone | highscores oficiais do Celesta, pela API do TibiaData | [`tibiaDataHighscores.mjs`](scripts/lib/tibiaDataHighscores.mjs) |
| Bluey The Cat | tabela Experience do guildstats (`/character/<nome>#experience`), lida **no Chrome do André** pela tarefa `tibia-xp-chrome` do ai-pc — está abaixo do top 1000, por isso não aparece nos highscores | [`chromeReading.mjs`](scripts/lib/chromeReading.mjs) (aqui não faz pedido nenhum) |

**O guildstats só se lê pelo Chrome do André** (decisão de 21/10/2026): no
máximo 2 páginas por dia, e qualquer desafio do Cloudflare faz parar a leitura
desse dia. Nada de fetch, headless nem cabeçalhos — por isso o
`guildstatsCharacter.mjs` (o fetch com User-Agent honesto da manhã de 21/10)
ficou no repositório com os testes do parser, mas já ninguém o chama. A tarefa
do ai-pc lê às 10:30 (reserva às 13:30) a tabela dos dois bonecos — a do
Baverone é a reserva dos highscores — e junta ao histórico com o `mergeRows`
de `guildstatsHistory.mjs`; faz commit, o push é do `tibia-push`.

1. Os highscores dão uma leitura por dia, depois do server save das 09:00 de
   Lisboa; a leitura de D+1 é a linha de D, e um dia que falhe fica em buraco.
   A tabela do guildstats traz ~30 dias com a mesma convenção (a coluna
   «When» é a data da linha), por isso preenche buracos dentro dessa janela.
2. Só acrescenta datas que ainda não estão em
   `data/scraped-history/<personagem>.json` — nunca apaga nem sobrescreve.
   Cada linha nova leva `source` (`highscores` ou `guildstats`).
3. Na tabela do guildstats, cada linha tem de bater com a fórmula do nível, e
   os dias que já estão no ficheiro com origem no guildstats têm de ser iguais
   aos lidos; se não baterem, nada desse boneco é gravado. Um dia guardado com
   `source: 'highscores'` que o guildstats dá diferente é só aviso — a linha D
   dos highscores apanha jogo de D+1 — e não impede a reserva do Baverone de
   tapar os dias em falta (28/10/2026; o 20, 23 e 24/10 divergem para sempre).
   Fica bloqueado só se nenhum dia em comum bater.
   **Desde 12/11/2026 o guildstats passa à frente no Baverone** (decisão do
   André). A página dele é lida todos os dias e, quando dá a um dia dos
   highscores **menos ou igual** XP, esse dia é substituído pelo do guildstats.
   Há três condições:
   - pelo menos um dia em comum tem de bater, para provar que a leitura está
     alinhada;
   - a linha nova guarda o valor antigo em `substituiu`;
   - com o guildstats a dar **mais** XP, fica o valor dos highscores.

   É a única exceção ao «nunca reescreve». Os highscores continuam a ser a
   rede: se a página do Baverone falhar, fica o valor deles e a tarefa não fica
   vermelha. Na leitura de 03/11 isto teria mudado 4 de 30 dias (20, 23, 24 e
   28/10), com os highscores entre 60 mil e 4,2 milhões de XP acima. O código
   está no `junta.mjs` e no `run.py` da tarefa `tibia-xp-chrome` do ai-pc.
4. Cada personagem é independente, mas a corrida só sai 0 se todos os de
   fonte automática forem recolhidos; um que falhe sai 1, com o nome e o motivo.
5. *(12/11/2026)* Cada linha dos highscores guarda `snapshotAt`, a hora a que
   o tibia.com fez a lista (hora da resposta da API menos `highscore_age`).
   Uma resposta sem essas duas horas, com idade negativa, ou que diga ser do
   futuro, não entra; um nível que não bata com a fórmula também não (era só
   aviso). Falham como temporários, e a corrida seguinte tenta outra vez.
6. *(12/11/2026)* O histórico grava-se de uma vez (ficheiro temporário,
   forçado para o disco, e troca), por isso um corte de luz nunca deixa um
   JSON a meio. E quem escreve (o `tibia-xp` e o `junta.mjs` do
   `tibia-xp-chrome`) lê-junta-grava dentro de um trinco,
   `data/scraped-history/<id>.json.lock`: o segundo espera até 30 s e, se não
   abrir, falha como temporário em vez de apagar o dia do primeiro. Um trinco
   com mais de 10 min cujo processo dono (o `pid` da marca) já não existe sai,
   mas só depois de quem o
   tira o prender com `<id>.json.lock.recuperar` e confirmar que é mesmo esse
   (nunca o de outro). Se uma recolha disser que há uma recuperação presa, e
   nenhuma estiver a correr, apaga-se esse ficheiro e o `.lock`. Os `.lock*`
   e `.tmp` estão no `.gitignore`.

### O alarme

[`scripts/check-history-freshness.mjs`](scripts/check-history-freshness.mjs)
é o que impede isto de voltar a acontecer. A pergunta que interessa não é
"o pedido correu bem?" mas **"há quantos dias é que não entra XP nova?"** —
e é essa que ele mede, com 3 dias de folga (o guildstats publica o dia
anterior, e um dia perdido recupera-se sozinho).

Desde 11/11/2026 só contam linhas com uma data que existe e XP inteira
\>= 0, e um último dia **no futuro** é vermelho — antes, uma linha com
`date: "x"` dava idade `NaN` e o boneco passava como «ok».

Corre no fim do workflow diário e faz o job ficar **vermelho** quando o
histórico está mesmo a ficar para trás — venha isso do guildstats mudar
outra vez, do PC desligado ou da tarefa agendada apagada. O vermelho é o
único sinal que chega ao mail.

Para o correr à mão:

```bash
node scripts/check-history-freshness.mjs
```

O workflow já não tenta a recolha: corre só este alarme.

### O mesmo alarme, para as janelas de hunt (setembro de 2026)

[`scripts/check-hunts-freshness.mjs`](scripts/check-hunts-freshness.mjs) faz
a mesma pergunta ao `data/celesta-hunts.json`. Até aqui esse ficheiro não
tinha rede de segurança nenhuma: se a tarefa que lê o Discord parasse, o
painel dizia "há 9 horas" e mais nada — zero mail, zero vermelho. A mesma
falha de agosto, noutro ficheiro.

O que muda em relação à XP é o **horário**. A tarefa corre de hora a hora
entre as 08:03 e as 23:03, mais uma vez às 00:03; entre as 00:30 e as 08:00
o ficheiro envelhece porque ninguém o escreve, e às 08:00 tem legitimamente
~8h. Por isso o alarme não conta tempo de relógio: conta os **minutos de
horário** decorridos desde o `generatedAt`. **Quatro horas de horário** sem
dados novos são quatro corridas falhadas seguidas — é o limiar, e é
`--max-idade-horas`. Fora do horário não há alarme nenhum: um aviso que toca
todas as noites é um aviso que se ignora.

*Desde que a recolha do Discord foi desligada (15/09/2026) este alarme já
não corre no workflow diário nem no `tibia-push`; fica para quando as janelas
voltarem.* À mão: `node scripts/check-hunts-freshness.mjs`.

A **decisão está duplicada** em `src/domain/celestaHunts.ts`
(`isCollectionStalled`), porque é a app que pinta o painel de vermelho e os
scripts não têm passo de build para importar TypeScript. Como a fórmula da
experiência: se um lado mudar, o outro tem de mudar também. O lado
TypeScript é o que tem testes (`src/domain/celestaHunts.test.ts`), incluindo
o caso das 08:00 e o do horário de inverno.

### Como a app lê isto

A app (`src/storage/sharedHistory.ts`) busca este JSON diretamente do
GitHub (`raw.githubusercontent.com`) ao carregar, e volta a buscá-lo ao
regressar a um separador escondido há mais de meia hora. Uma falha de rede ou
do GitHub aparece como erro com «Tentar outra vez» — só um 404 é «ainda não há
histórico» (11/11/2026). Linhas com data impossível ou XP negativa ficam de
fora. **Isto só funciona depois de definires
`GITHUB_REPO` em [`src/config.ts`](src/config.ts)** com o teu
`utilizador/repositório`.

Já não há input manual de XP. Enquanto a recolha esteve parada em silêncio,
escrever o valor à mão era a única forma de a app mostrar algo atual;
resolvida a recolha, passava a ser só mais um sítio de onde podiam sair
números diferentes. A fonte é uma só, e se estiver atrasada a app diz.

## Fonte de verdade da experiência

A fórmula oficial do Tibia está implementada em
[`src/domain/experienceTable.ts`](src/domain/experienceTable.ts):

```
exp(level) = round((50/3) * (level^3 - 6*level^2 + 17*level - 12))
```

É usada diretamente (em vez de uma tabela estática) para que qualquer nível —
incluindo acima de 3500 — funcione automaticamente. A tabela estática de
níveis 1–3500 que existia como dataset de referência foi apagada: pesava
216 KB, viajava em cada clone e nada no código a importava.

A mesma fórmula está copiada em
[`scripts/lib/guildstatsHistory.mjs`](scripts/lib/guildstatsHistory.mjs), para
os scripts continuarem a ser ficheiros Node soltos sem passo de build. Se um
lado mudar, o outro tem de mudar também.

## Estrutura do projeto

```
data/
  scraped-history/        # <personagem>.json — histórico recolhido pelo robô
  celesta-hunts.json      # janelas livres dos spots, escritas a partir do Discord
scripts/
  lib/
    guildstatsHistory.mjs # histórico do guildstats (parado) + load/save/merge
    guildstatsHistory.test.mjs # parser da tabela, com HTML de fixture
    tibiaDataHighscores.mjs  # recolha pelos highscores (Baverone) + runCollection
    guildstatsCharacter.mjs  # fetch da página de personagem (parado desde 21/10)
    chromeReading.mjs     # fonte do Bluey: a tarefa tibia-xp-chrome do ai-pc
    fixtures/             # páginas reais do guildstats, cortadas, para os testes
    trackedPlayers.mjs    # quem é rastreado e para que pasta
  scrape-experience.mjs   # recolha diária (corre no PC)
  scrape-xp-local.ps1     # corre o scraper + commit (DESLIGADO; a recolha é a tarefa tibia-xp do ai-pc)
  check-history-freshness.mjs  # alarme: falha se o histórico tiver 3+ dias de atraso
  check-hunts-freshness.mjs    # alarme: falha se as janelas de hunt estiverem paradas 4h+ de horário
  push-hunts.ps1          # única porta de saída para o GitHub (tarefa tibia-push do ai-pc, 3×/dia)
  celesta/
    prompt-local.md       # o que o Claude Code faz em cada corrida (Discord -> reservas)
    run-celesta-local.ps1 # lanca o Claude Code local e regista a corrida (tarefa agendada)
    instalar-tarefa.ps1   # regista a tarefa no Agendador (correr uma vez)
    escrever-hunts.mjs    # reservas -> data/ e public/celesta-hunts.json
    gaps.mjs              # reservas -> janelas livres
    gaps.test.mjs         # casos da meia-noite, sobreposições, formato do bot
    runs.jsonl            # uma linha por corrida (estado, duracao, custo) - nao vai para o git
.github/workflows/
  scrape-experience.yml   # só o alarme de frescura (desde 28/10/2026 não recolhe nem faz commit)
src/
  config.ts               # GITHUB_REPO e o estado da recolha do Celesta
  constants/players.ts    # os dois bonecos — manter igual a scripts/lib/trackedPlayers.mjs
  navigation/pages.ts     # A NAVEGAÇÃO: secções, páginas, atalhos, âncoras
  pages/                  # uma página por entrada do menu (+ ajuda.tsx)
  components/shell/       # a casca comum: barra lateral, cabeçalho, ícones, índice
  components/             # UI por área (xp, charts, hunt, timers, skillTraining, ...)
  domain/                 # cálculos puros, sem React
  hooks/                  # estado com ciclo de vida (relógios, fetch, rota)
  storage/                # localStorage e fetch do histórico partilhado
  styles/                 # tokens.css + shell.css + theme.css
```

### Como se mede o layout

O "zero scroll horizontal" não é uma opinião: mede-se com um Chrome a sério,
pelo DevTools Protocol, em `C:\Users\Catarina\Desktop\ai-pc\work\rebrand-tibia\foto.mjs`
(o mesmo caminho do riftvault e do mtgvault). Com o `npm run dev` de pé:

```bash
node foto.mjs http://localhost:5199/ <pasta> alvos-depois-desktop.json
node foto.mjs http://localhost:5199/ <pasta> alvos-depois-telemovel.json
```

Tira a captura de página inteira de cada página a 1440 e a 390 px e compara o
`scrollWidth` com o `clientWidth` — mais: procura contentores com conteúdo
escondido para o lado, que é o que o `scrollWidth` do documento não apanha
quando alguém põe um `overflow-x: auto` a meio.

## Onde adicionar novas funcionalidades

- **Nova lógica de cálculo** (ex: tempo até um nível X, taxa média de XP/h):
  adiciona uma função pura em `src/domain/`. Não depende de React, por isso é
  fácil de testar e reutilizar.
- **Página nova**: uma linha em `src/navigation/pages.ts` e um componente em
  `src/pages/`. A barra lateral, as migalhas e o título saem daí sozinhos.
- **Comparação entre os dois bonecos**: usa `useAllCharacters` (um efeito só,
  os dois históricos em paralelo) — nunca um `useCharacterState` dentro de um
  `map`, que seria um hook dentro de um ciclo.
- **Gráfico de curva de XP por nível**: `domain/experienceTable.ts` já expõe
  `experienceForLevel`; um novo componente em `components/charts/` pode gerar
  os pontos diretamente a partir daí.
- **Novo boneco**: acrescenta-o em `src/constants/players.ts` (com `slug`, que
  é o id da página) **e** em `src/navigation/pages.ts` **e** em
  `scripts/lib/trackedPlayers.mjs`. Se o esqueceres no último, a app pede um
  ficheiro que o robô nunca escreve; se o esqueceres no do meio, ele existe mas
  não há como lá chegar. O `pages.test.ts` apanha o segundo caso.
- **Persistência diferente** (ex: backend, IndexedDB): só os ficheiros em
  `src/storage/` precisam de mudar — o resto da app não sabe onde os dados
  são guardados.

## Spots livres do Celesta

> **A recolha está desligada desde 15/09/2026**, por ordem do André («tira a
> pesquisa de hunts pelo discord, para já não quero a funcionar»). As tarefas
> `tibia-celesta` e `tibia-reservas` ficaram sem horário e desativadas. O
> código fica todo onde está — o «para já» dele é para respeitar nos dois
> sentidos — e a página diz-o, com calma, num aviso próprio
> (`CELESTA_COLLECTION_OFF_SINCE`, em `src/config.ts`).
>
> Por causa disso, o vermelho de «Dados parados há Xh — a recolha do Discord
> pode ter parado» está **calado** nesta página (`collectionOff`): essa frase é
> para uma avaria, e aqui não há nenhuma. Um aviso que grita por uma coisa que
> está certa é um aviso que se aprende a ignorar.

Página própria (`#celesta`), no painel
`src/components/hunt/CelestaHuntsPanel.tsx`, alimentada por
`data/celesta-hunts.json`. As janelas não trazem data: são
"HH:MM - HH:MM" numa volta de 24h que começa no `referenceTime` (o footer do
summary do bot, em hora de Berlim).

**"Livre agora" (setembro de 2026).** O painel mostrava as janelas e mais
nada, e a pergunta que se faz ao abrir isto no telemóvel antes de ir caçar é
outra: *dá para entrar já?* Responder a isso a olho obrigava a comparar o
relógio com uma lista de intervalos onde "00:00 - 02:04" era de amanhã e não
de há duas horas. Agora há uma linha "Livres agora" no topo e um estado por
spot ("livre agora, até às 17:00" / "ocupado, livre às 20:00").

A conta está em `spotAvailability` (`src/domain/celestaHunts.ts`) e é
deliberadamente ignorante de fusos: os minutos decorridos saem do
`generatedAt`, que é um instante absoluto, e comparam-se com o desvio de cada
janela dentro da mesma volta de 24h. Custa uns 2 minutos de folga (o
`referenceTime` é escrito um pouco antes de o ficheiro ser gerado) e poupa
toda a matemática de Berlim/Lisboa/horário de verão.

**Recusa-se a responder** quando o ficheiro tem 24h ou mais, quando a data não
presta, ou quando o relógio do dispositivo está atrás do ficheiro. Aí não
aparece estado nenhum — só as janelas, que essas não dependem do relógio. Ao
fim de uma volta completa a conta dava a volta e uma janela de ontem passava
por "livre agora": errada e confiante, que é o pior que há.

**"A recolha parou" (setembro de 2026).** Passados os 4 h de horário do
alarme de frescura (ver acima), o painel troca o aviso ambarelo de "mais de
hora e meia" por um vermelho cheio: *"Dados parados há Xh — a recolha do
Discord pode ter parado."* São coisas diferentes — uma é um cuidado a ter,
a outra é uma avaria do outro lado — e dizer as duas ao mesmo tempo escondia
a segunda.

**"Melhores janelas da noite" (setembro de 2026).** O bloco chamava-se só
"Melhores janelas" e é calculado uma vez, quando o ficheiro é escrito, a
olhar só para as 17:00–01:00. Às dez da manhã isso é a noite de hoje; às
00:30 é a noite seguinte, e não havia como saber de qual das duas se
tratava. Ganhou o nome certo e o carimbo de quando foi calculado
(`formatGeneratedStamp`). Recalcular no browser com o "agora" real fica por
decidir — obrigava a trazer o `destaques` do `gaps.mjs` para o domínio.

## Timers de hunt

Faixa da **casca** (`src/components/timers/TimersPanel.tsx`), por baixo do
cabeçalho e visível em **todas** as páginas — não são uma página, e é de
propósito: são a única coisa da app com contagem a correr, e são para estar à
vista enquanto se caça. Em setembro de 2026 passaram de um painel de ~250 px
com anéis de 120 px para uma faixa de uma linha com anéis de 48 px; no
telemóvel são três linhas de 42 px em vez de duas colunas de 96.
Três timers regressivos independentes: **Pot Skills** (10 min),
**Boost** (60 min por omissão, com o tempo à escolha — ver abaixo) e **Plasmas** (29m40s, com aviso por voz quando faltam
10 segundos no relógio — ou seja, 30 segundos antes de os 30 minutos de
plasma acabarem), cada um com anel de progresso SVG, botão Iniciar/Pausar e Reiniciar, mais um
botão "Iniciar todos" no topo do painel.

Ao chegar a zero, cada timer (`src/hooks/useCountdownTimer.ts`): toca um
sinal sonoro via Web Audio API (`src/domain/timers/alerts.ts`, sem
ficheiros de áudio externos), tenta anunciar por voz o nome do timer via
`SpeechSynthesis` (pt-PT — falha silenciosamente se o browser não suportar
ou bloquear), mostra "Terminado!" durante ~3s, e depois reinicia sozinho e
continua a contar em loop contínuo até seres tu a pausar.

**Bips do Pot Skills (11/11/2026).** O André pediu, além do anúncio, um sinal
sonoro durante 2 s antes e 2 s depois. No fim do Pot Skills toca uma rajada de
bips (um a cada 0,25 s, 8 em 2 s), a voz entra quando a rajada acaba, e outra
rajada de 2 s começa quando a voz termina (`onend`; se o browser não o mandar,
há uma reserva de alguns segundos para os bips do fim não se perderem). A
sequência está em [`framedAlert.ts`](src/domain/timers/framedAlert.ts), com
testes; o cartão liga-a com `finishBeepSeconds`. O Boost e o Plasmas ficam com
o sinal curto de sempre.

**O Boost (02/11/2026).** Era o «Food ML», de 60 min fixos; o André pediu-o
como «Boost», com o tempo à escolha e um botão para os 60 min. O campo aceita
minutos (`45`) ou horas:minutos (`1:30`), entre 1 min e 10 h
([`duration.ts`](src/domain/timers/duration.ts)); o tempo fica no `localStorage`
de cada browser ([`timerStorage.ts`](src/storage/timerStorage.ts)) e volta aos
60 min se não houver. Só se muda com o timer parado ou em pausa, e mudar
reinicia-o (o ciclo em curso foi contado com o tempo antigo).

**Browser minimizado (corrigido a 02/11/2026).** Vale para os três timers — o
Pot Skills, por ser o mais curto, era o primeiro onde se notava. Os amigos do André diziam que
os timers falhavam com o browser minimizado. O Chrome acorda uma página
escondida há mais de 5 minutos só **uma vez por minuto**, e o hook antigo
recomeçava cada ciclo a contar de quando esse tique atrasado corria (o Plasma
ficava ~77 s mais atrasado por ciclo, ~7 min ao fim de 3 h) e perdia o aviso dos
30 s (só o via se um tique caísse nos últimos 10 s). Agora:

- a conta está em [`countdown.ts`](src/domain/timers/countdown.ts), com testes:
  o ciclo seguinte ancora no **fim real** (`endsAt` + n·(duração + 3 s)), e os
  avisos são momentos por onde se passou entre dois tiques — saem mesmo que o
  tique chegue atrasado. Um tique que salta o aviso e o fim só anuncia o fim; um
  que salta vários ciclos (portátil a dormir) anuncia um fim só;
- os tiques vêm de um **Web Worker** ([`ticker.ts`](src/hooks/ticker.ts)), que
  o Chrome não trava como os timers da página, partilhado pelos três timers e
  desligado quando estão todos parados; há também um tique ao voltar à página.

## Partilha de XP

Pedido do André a 02/11/2026: quantos dias faltam até o Bluey poder sharear com
o Baverone, ao ritmo a que os dois estão a fazer XP. Página `#partilha`
([`PartilhaPage.tsx`](src/pages/PartilhaPage.tsx)), com um cartão de uma linha
no Início.

- A regra é a dos 2/3 (`getShareExpRange`, em `shareExperience.ts`). As contas
  vivem em [`shareProjection.ts`](src/domain/shareProjection.ts), com testes.
- Simula-se **dia a dia**, até 10 anos (`MAX_SHARE_DAYS`): a XP por nível cresce
  com o quadrado do nível, por isso não há uma reta para resolver. Se não
  chegam lá, a página diz «nunca a este ritmo» em vez de inventar uma data.
- O ritmo de cada um é o `computeRateOverWindow` da Previsão (7, 14, 30 ou 90
  dias; 30 por omissão). Os dois campos aceitam outro ritmo para experimentar
  (`parseDailyXp`: `20000000`, `20M`, `20kk`), sem guardar nada.
- «Quanto precisa por dia» conta com o mais alto a continuar a subir: o alvo é
  o nível que ele terá nesse dia.
- A 01/11/2026 a resposta era «nunca» a 7, 14 e 30 dias, e 643 dias ao ritmo de
  90 dias (o Bluey no 606 precisava do 788).

## Rashid Tracker

Cartão global (`src/components/rashid/RashidCard.tsx`) com o ícone do NPC
(`public/rashid.png`, que está no repositório),
a cidade/local de hoje e um countdown até à próxima mudança.

Horário fixo por dia da semana em `src/data/rashid/schedule.ts`. O "dia de
Tibia" só avança no server save, às 10:00 de Berlim = 9:00 de Lisboa todo o
ano — antes disso o dia ainda é o anterior. Desde 20/10/2026 cada instante de
save (o countdown do Rashid, o início e o fim das rotações do Tibiadrome) é
construído a partir do relógio de Berlim desse dia (`serverSaveAt`), e não com
o desvio de agora nem com 14×24 h fixas: na véspera da mudança de hora isso
dava uma hora a mais ou a menos (a rotação de 28/10 aparecia a acabar às 08:00). Essa
lógica de "que dia é hoje em Tibia" vive em `src/domain/tibiaDay.ts`;
`src/domain/rashid/rashidSchedule.ts` só faz o lookup na tabela semanal a
partir daí. Reutiliza o `formatDuration` do Tibiadrome Tracker para o
countdown, a atualizar ao segundo (`src/hooks/useRashidClock.ts`).

## Validação de inputs

Mensagens de erro aparecem sempre sob o respetivo formulário. Quem valida o
quê, hoje:

- **Números** (`src/domain/validation.ts`, desde 12/11/2026): o ponto só
  é aceite a separar milhares em grupos de três («1.500», «3.581.151.352»); a
  vírgula é a decimal. «85.5» ou «2.5» dão erro, em vez de 855 e 25 sem aviso
  como até aí.
- **Treino de skills** (`src/domain/validation.ts`): nível atual —
  `parseNonNegativeInteger`, inteiro e não negativo, mais um mínimo por skill
  (10 nas de combate, 0 no Magic Level); % que falta — `parsePercentMissing`,
  entre 0 e 100; nível objetivo — inteiro, comparado com o nível **base** (sem
  a inflação da Loyalty).
- **Calculadora de hunt** (`src/components/xp/HuntPlannerCard.tsx`): nível alvo
  inteiro >= 1, XP/h maior que zero, horas não negativas. Sem os três não há
  resultado nenhum, em vez de um resultado a meio.
- **Stamina** (`src/domain/stamina.ts`): `parseStaminaToMinutes` aceita
  "39:30", "39", "39.5" ou "39,5" e recusa fora de 0:00–42:00;
  `parseDurationToMinutes` faz o mesmo para a duração da caçada.
- **Flechas** (`src/domain/arrows/arrowsCalculator.ts`): flechas não negativas
  e minutos maiores que zero, senão não há taxa.

O `validation.ts` traz ainda `parseLevelList`, `validateLevelPlanTarget`,
`parseFutureDate`, `parsePositiveNumber` e `parseNonNegativeNumber`, que
ficaram sem quem os chamasse depois da limpeza de setembro de 2026 (a tabela
nível-a-nível e o input manual de XP saíram). Ficam por decidir: usar ou
apagar.

Mensagens de erro aparecem sob o respetivo formulário.
