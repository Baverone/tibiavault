// O RESUMO de um mês ou de um ano de uma personagem (22/12/2026), ao jeito do
// «Ano no Tibia» do GuildStats que o André mandou. Funções puras: entram as
// leituras de XP e as mortes, sai o que o cartão mostra.
//
// Nada disto se guarda: as leituras diárias nunca se apagam, e por isso o
// resumo de qualquer mês passado volta a sair igual. O que TEM de se guardar
// são as mortes (data/scraped-history/mortes/): o Tibia só mostra as dos
// últimos 30 dias.
import { levelForExperience } from './experienceTable.ts';
import { addDaysToKey, computeTibiaDayBoundary } from './tibiaDay.ts';
import type { HistoryEntry } from './types.ts';

export interface Morte {
  /** ISO, como a TibiaData a dá. */
  time: string;
  level: number;
  reason: string;
}

/** O ficheiro data/scraped-history/mortes/<id>.json. */
export interface RegistoMortes {
  /** Desde este dia («AAAA-MM-DD») as mortes estão todas registadas. */
  desde: string;
  mortes: Morte[];
}

export interface DiaResumo {
  /** «AAAA-MM-DD». */
  dia: string;
  /** XP feita nesse dia; null quando falta a leitura dele ou a da véspera. */
  xp: number | null;
  niveis: number;
  mortes: number;
}

export interface Resumo {
  /** «2026» ou «2026-12». */
  periodo: string;
  /** Todos os dias do período, incluindo os que não têm leitura. */
  dias: DiaResumo[];
  nivelFinal: number;
  niveisGanhos: number;
  xpGanha: number;
  mortes: number;
  /** true = parte do período é de antes do registo: podem ter sido mais. */
  mortesMinimo: boolean;
  /** Dias desde a última morte conhecida (ou a primeira leitura), no fim do período. */
  diasSemMorrer: number;
  /** false = pode ter havido outra morte depois, antes de haver registo. */
  semMorrerCerto: boolean;
  diasComXp: number;
  diasComLevelUp: number;
  melhorDia: { dia: string; xp: number } | null;
  /** O múltiplo de 100 mais alto passado no período. */
  marco: number | null;
  /** O primeiro dia com dados, quando o período começou antes deles. */
  dadosDesde: string | null;
  ultimaLeitura: string;
  titulo: { nome: string; frase: string };
}

interface Leitura {
  dia: string;
  xp: number;
  nivel: number;
}

const chaveDoDia = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10);

function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

function porDia(history: HistoryEntry[]): Leitura[] {
  const mapa = new Map<string, Leitura>();
  for (const e of [...history].sort((a, b) => a.timestamp - b.timestamp)) {
    const dia = chaveDoDia(e.timestamp);
    mapa.set(dia, { dia, xp: e.experience, nivel: levelForExperience(e.experience) });
  }
  return [...mapa.values()];
}

/** O primeiro e o último dia do período. */
export function limites(periodo: string): { inicio: string; fim: string } {
  if (/^\d{4}$/.test(periodo)) return { inicio: `${periodo}-01-01`, fim: `${periodo}-12-31` };
  const [ano, mes] = periodo.split('-').map(Number);
  const fim = new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
  return { inicio: `${periodo}-01`, fim };
}

/** Os anos e os meses com leituras, do mais recente para o mais antigo. */
export function periodosDisponiveis(history: HistoryEntry[]): { anos: string[]; meses: string[] } {
  // A primeira leitura é só o ponto de partida: não é um dia com ganho.
  const dias = porDia(history).slice(1).map((l) => l.dia);
  const unicos = (n: number) => [...new Set(dias.map((d) => d.slice(0, n)))].sort().reverse();
  return { anos: unicos(4), meses: unicos(7) };
}

/**
 * As mortes por dia do Tibia. As registadas contam todas; um dia em que a XP
 * desceu sem morte registada conta uma (a XP só desce a morrer). Uma morte em
 * que a XP do dia ficou positiva só se sabe pelo registo — é por isso que
 * antes dele o número é um mínimo.
 *
 * O dia vizinho desconta: a linha D dos highscores pode apanhar jogo de D+1, e
 * a mesma morte aparecia duas vezes.
 */
function mortesPorDia(leituras: Leitura[], registo: RegistoMortes | null): Map<string, number> {
  const out = new Map<string, number>();
  for (const morte of registo?.mortes ?? []) {
    const instante = Date.parse(morte.time);
    if (!Number.isFinite(instante)) continue;
    const dia = computeTibiaDayBoundary(instante).dateKey;
    out.set(dia, (out.get(dia) ?? 0) + 1);
  }
  const registados = new Set(out.keys());
  for (let i = 1; i < leituras.length; i++) {
    const { dia, xp } = leituras[i];
    if (xp >= leituras[i - 1].xp) continue;
    if ([-1, 0, 1].some((n) => registados.has(addDaysToKey(dia, n)))) continue;
    out.set(dia, 1);
  }
  return out;
}

function escolherTitulo(r: Omit<Resumo, 'titulo'>, diasContados: number): Resumo['titulo'] {
  const anual = r.periodo.length === 4;
  if (r.xpGanha <= 0) return { nome: 'Em descanso', frase: 'Sem XP ganha neste período.' };
  const ativos = `XP em ${r.diasComXp} de ${diasContados} dias.`;
  if (r.diasComXp / diasContados >= 0.7) return { nome: 'Jogador constante', frase: `${ativos} Constância admirável.` };
  if (!anual && r.melhorDia && r.melhorDia.xp / r.xpGanha >= 0.3) {
    const pct = Math.round((r.melhorDia.xp / r.xpGanha) * 100);
    return { nome: 'Dia de glória', frase: `Um só dia deu ${pct}% da XP do mês.` };
  }
  if (r.mortes === 0 && !r.mortesMinimo) return { nome: 'Sobrevivente', frase: `${ativos} Nenhuma morte.` };
  if (r.niveisGanhos >= (anual ? 100 : 15)) return { nome: 'Em grande subida', frase: `${ativos} Muitos níveis em pouco tempo.` };
  return { nome: 'Passo certo', frase: `${ativos} Níveis ganhos sem pressa.` };
}

/** null = não há um único dia com leitura nesse período. */
export function calcularResumo(
  history: HistoryEntry[],
  registo: RegistoMortes | null,
  periodo: string
): Resumo | null {
  const todas = porDia(history);
  const { inicio, fim } = limites(periodo);
  const dentro = todas.filter((l) => l.dia >= inicio && l.dia <= fim);
  if (dentro.length === 0) return null;

  const antes = todas.filter((l) => l.dia < inicio).at(-1);
  const base = antes ?? dentro[0];
  const ultima = dentro[dentro.length - 1];
  const primeira = todas[0];
  const mapa = new Map(todas.map((l) => [l.dia, l]));
  const mortos = mortesPorDia(todas, registo);

  const dias: DiaResumo[] = [];
  for (let dia = inicio; dia <= fim; dia = addDaysToKey(dia, 1)) {
    const hoje = mapa.get(dia);
    const ontem = mapa.get(addDaysToKey(dia, -1));
    dias.push({
      dia,
      xp: hoje && ontem ? hoje.xp - ontem.xp : null,
      niveis: hoje && ontem ? hoje.nivel - ontem.nivel : 0,
      mortes: dia <= ultima.dia ? (mortos.get(dia) ?? 0) : 0,
    });
  }

  const comXp = dias.filter((d) => (d.xp ?? 0) > 0);
  const melhor = comXp.reduce<DiaResumo | null>((m, d) => (m && (m.xp ?? 0) >= (d.xp ?? 0) ? m : d), null);
  const ultimaMorte = [...mortos.keys()].filter((d) => d <= ultima.dia).sort().at(-1);
  const centena = Math.floor(ultima.nivel / 100) * 100;
  const comecoContado = primeira.dia > inicio ? primeira.dia : inicio;

  const r: Omit<Resumo, 'titulo'> = {
    periodo,
    dias,
    nivelFinal: ultima.nivel,
    niveisGanhos: ultima.nivel - base.nivel,
    xpGanha: ultima.xp - base.xp,
    mortes: dias.reduce((n, d) => n + d.mortes, 0),
    mortesMinimo: !registo || comecoContado < registo.desde,
    diasSemMorrer: diasEntre(ultimaMorte ?? primeira.dia, ultima.dia),
    semMorrerCerto: !!registo && (ultimaMorte ?? primeira.dia) >= registo.desde,
    diasComXp: comXp.length,
    diasComLevelUp: dias.filter((d) => d.niveis > 0).length,
    melhorDia: melhor ? { dia: melhor.dia, xp: melhor.xp ?? 0 } : null,
    marco: centena > base.nivel ? centena : null,
    dadosDesde: !antes && primeira.dia > inicio ? primeira.dia : null,
    ultimaLeitura: ultima.dia,
  };
  // Sem véspera, o primeiro dia da história não tem ganho e não conta.
  const diasContados = Math.max(1, diasEntre(comecoContado, ultima.dia) + (antes ? 1 : 0));
  return { ...r, titulo: escolherTitulo(r, diasContados) };
}

/** Lê o ficheiro das mortes; o que não tiver o formato certo dá null. */
export function limparMortes(corpo: unknown): RegistoMortes | null {
  const c = corpo as Partial<RegistoMortes> | null;
  if (!c || typeof c.desde !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(c.desde) || !Array.isArray(c.mortes)) return null;
  return {
    desde: c.desde,
    mortes: c.mortes.filter((m) => m && typeof m.time === 'string' && Number.isFinite(Date.parse(m.time))),
  };
}

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** «Dezembro 2026» ou «2026». */
export function nomeDoPeriodo(periodo: string): string {
  if (periodo.length === 4) return periodo;
  const mes = MESES[Number(periodo.slice(5, 7)) - 1];
  return `${mes[0].toUpperCase()}${mes.slice(1)} ${periodo.slice(0, 4)}`;
}

/** «5,67B» e «723,6M», como se escreve no Tibia. */
export function xpCurta(xp: number): string {
  const f = (n: number, casas: number) => n.toLocaleString('pt-PT', { maximumFractionDigits: casas });
  return Math.abs(xp) >= 1e9 ? `${f(xp / 1e9, 2)}B` : Math.abs(xp) >= 1e6 ? `${f(xp / 1e6, 1)}M` : f(xp, 0);
}
