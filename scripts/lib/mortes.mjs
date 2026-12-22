// As mortes de cada boneco, guardadas para sempre (22/12/2026).
//
// O Tibia só mostra as mortes dos últimos 30 dias, e o Resumo mensal e anual
// precisa delas todas. Vêm da ficha da personagem na API do TibiaData (a mesma
// dos highscores) e só se acrescentam: nunca se apaga uma morte já gravada.
//
// Ficam DENTRO de data/scraped-history de propósito: é a pasta que a tarefa
// tibia-xp do ai-pc já commita e o tibia-push já envia.
import { existsSync, mkdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { writeFileAtomic } from './guildstatsHistory.mjs';

const JANELA_DIAS = 30;
const diasAtras = (instante, dias) => new Date(instante.getTime() - dias * 86_400_000).toISOString().slice(0, 10);

/** Junta as mortes lidas ao registo. `lido` é o `character` da TibiaData. */
export function juntarMortes(registo, lidas, agora) {
  const desdeAgora = diasAtras(agora, JANELA_DIAS);
  const hoje = agora.toISOString().slice(0, 10);
  // Mais de 30 dias sem ler = pode ter havido mortes que já ninguém mostra:
  // o registo completo recomeça aqui (as mortes antigas ficam).
  const continuo = registo && registo.ultimaLeitura >= desdeAgora;
  const mapa = new Map((registo?.mortes ?? []).map((m) => [`${m.time}|${m.reason}`, m]));
  for (const m of lidas) mapa.set(`${m.time}|${m.reason}`, { time: m.time, level: m.level, reason: m.reason });
  return {
    desde: continuo ? registo.desde : desdeAgora,
    ultimaLeitura: hoje,
    mortes: [...mapa.values()].sort((a, b) => a.time.localeCompare(b.time)),
  };
}

export async function recolherMortes({ id, nick, dataDir, fetchImpl = fetch, now = () => new Date() }) {
  const url = `https://api.tibiadata.com/v4/character/${encodeURIComponent(nick)}`;
  const resposta = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  const lido = (await resposta.json())?.character;
  // Sem o nome certo não se sabe se «sem mortes» é verdade ou uma resposta vazia.
  if (lido?.character?.name?.toLowerCase() !== nick.toLowerCase()) throw new Error('a resposta não traz a personagem');
  const lidas = lido.deaths ?? [];
  if (!Array.isArray(lidas) || lidas.some((m) => !Number.isFinite(Date.parse(m?.time)) || typeof m.reason !== 'string')) {
    throw new Error('formato inesperado em deaths');
  }

  const pasta = join(dataDir, 'mortes');
  const caminho = join(pasta, `${id}.json`);
  // Um ficheiro estragado rebenta aqui e fica como está: nunca se grava por cima.
  const registo = existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf-8')) : null;
  if (registo && !Array.isArray(registo.mortes)) throw new Error(`${caminho} não é um registo de mortes`);
  const novo = juntarMortes(registo, lidas, now());
  mkdirSync(pasta, { recursive: true });
  writeFileAtomic(caminho, `${JSON.stringify(novo, null, 2)}\n`);
  return { novas: novo.mortes.length - (registo?.mortes.length ?? 0), total: novo.mortes.length };
}
