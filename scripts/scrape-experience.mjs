// Recolha diária da XP dos bonecos: acrescenta a linha do dia em
// data/scraped-history/<id>.json. Nunca apaga nem sobrescreve — por isso é
// seguro correr as vezes que forem precisas.
//
// Duas fontes, uma por boneco (ver `source` em lib/trackedPlayers.mjs):
// - o Baverone pelos highscores oficiais do Celesta (API do TibiaData);
// - o Bluey (abaixo do top 1000, não aparece nos highscores) pela tabela
//   Experience do guildstats.eu, lida no Chrome do André pela tarefa
//   tibia-xp-chrome do ai-pc (lib/chromeReading.mjs: aqui não se faz pedido
//   nenhum). De manhã de 21/10/2026 foi por fetch à página de personagem
//   (lib/guildstatsCharacter.mjs); nesse mesmo dia o André decidiu que o
//   guildstats só se lê pelo Chrome dele, 2 páginas por dia.
//
// Até 14/10/2026 a fonte de ambos era o histórico do guildstats (tab.php),
// que passou a exigir browser (challenge do Cloudflare). Nenhuma das fontes
// de agora guarda dias passados: um dia em que isto não corra fica perdido.
//
// Corre no PC pela tarefa tibia-xp do ai-pc, e no GitHub Actions como rede de
// segurança. Ver .github/workflows/scrape-experience.yml.
import { syncFromChromeTask } from './lib/chromeReading.mjs';
import { recolherMortes } from './lib/mortes.mjs';
import { runCollection, syncFromHighscores } from './lib/tibiaDataHighscores.mjs';
import { CHARACTERS, DATA_DIR } from './lib/trackedPlayers.mjs';

await runCollection({
  players: CHARACTERS,
  dataDir: DATA_DIR,
  syncers: { tibiadata: syncFromHighscores, chrome: syncFromChromeTask },
  force: process.env.FORCE_SCRAPE === 'true',
});

// 22/12/2026: as mortes, para o Resumo mensal e anual (lib/mortes.mjs). À parte
// e sem pintar a recolha de vermelho: a ficha mostra 30 dias, por isso um dia
// falhado recupera-se no seguinte, e a XP não pode ficar por gravar por isto.
for (const { id, nick } of CHARACTERS) {
  try {
    const { novas, total } = await recolherMortes({ id, nick, dataDir: DATA_DIR });
    console.log(`[${id}] mortes: ${novas} nova(s), ${total} gravada(s).`);
  } catch (error) {
    console.error(`[${id}] AVISO — mortes por ler: ${error.message}`);
  }
}
