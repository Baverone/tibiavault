// Quando chego ao nível objetivo? (27/12/2026, pedido do André: «acompanhamos
// a evolução dos skills para ter uma média de quando lá chega»).
//
// As contas fazem-se em pontos reais de treino e não em níveis: cada nível
// custa mais do que o anterior (+10 % no fist e no distance, +25 a 40 % no
// Magic Level de monk e paladin), e «níveis por dia» dava datas cedo demais.
//
// Há duas médias porque os eventos pesam muito: a 24–27/12/2026 ele subia o
// equivalente a 3–6 varinhas por dia, e fora do evento a menos de uma.
import { realPoints, type TrainableSkill, type Vocation } from './skillTraining.ts';
import {
  rateInsideOutsideEvents,
  ratePerDay,
  type SeriesPoint,
  type SkillEvent,
  type SkillReading,
} from './skillsHistory.ts';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** Só contam os últimos dois meses: o ritmo de há meio ano já não diz nada. */
const PACE_WINDOW_DAYS = 60;
/** Com menos de um dia entre leituras não se prevê nada. */
const MIN_PACE_DAYS = 1;
/** Uma data para lá disto não é uma previsão. */
const MAX_FORECAST_DAYS = 3650;

export interface SkillPace {
  /** Pontos por dia, da primeira à última leitura da janela. */
  average: number | null;
  /** O mesmo, só com os intervalos fora dos eventos. */
  outsideEvents: number | null;
  readings: number;
  days: number;
}

export function skillPace(
  readings: SkillReading[],
  skill: TrainableSkill,
  vocation: Vocation,
  events: SkillEvent[]
): SkillPace {
  const all: SeriesPoint[] = [];
  for (const reading of readings) {
    const value = reading.skills[skill];
    if (!value) continue;
    all.push({
      timestamp: reading.timestamp,
      value: realPoints(skill, vocation, value.level, 100 - value.percentMissing, reading.loyaltyBonusPercent),
    });
  }
  if (all.length === 0) return { average: null, outsideEvents: null, readings: 0, days: 0 };
  const last = all[all.length - 1].timestamp;
  const series = all.filter((p) => p.timestamp >= last - PACE_WINDOW_DAYS * MS_PER_DAY);
  const days = (last - series[0].timestamp) / MS_PER_DAY;
  if (days < MIN_PACE_DAYS) return { average: null, outsideEvents: null, readings: series.length, days };
  return {
    average: ratePerDay(series),
    outsideEvents: rateInsideOutsideEvents(series, events).outside,
    readings: series.length,
    days,
  };
}

export type Arrival = { kind: 'date'; at: number } | { kind: 'far' } | { kind: 'none' };

/** Quando se fazem `points` pontos a este ritmo, a contar de `from`. */
export function arrival(points: number, pointsPerDay: number | null, from: number): Arrival {
  if (pointsPerDay === null || pointsPerDay <= 0) return { kind: 'none' };
  const days = points / pointsPerDay;
  return days > MAX_FORECAST_DAYS ? { kind: 'far' } : { kind: 'date', at: from + days * MS_PER_DAY };
}

/**
 * De quando é o nível escrito na calculadora: se é o da última leitura, é da
 * hora dela (senão a data prevista fugia um dia por cada dia sem gravar).
 */
export function valueTimestamp(
  readings: SkillReading[],
  skill: TrainableSkill,
  level: number,
  percentMissing: number,
  now: number
): number {
  for (let i = readings.length - 1; i >= 0; i--) {
    const value = readings[i].skills[skill];
    if (!value) continue;
    return value.level === level && value.percentMissing === percentMissing ? readings[i].timestamp : now;
  }
  return now;
}

/** O objetivo gravado com a última leitura deste skill: null se ela não tinha, undefined se não há leituras. */
export function savedTarget(readings: SkillReading[], skill: TrainableSkill): number | null | undefined {
  for (let i = readings.length - 1; i >= 0; i--) {
    if (readings[i].skills[skill]) return readings[i].targets?.[skill] ?? null;
  }
  return undefined;
}

/**
 * Tira do rascunho deste aparelho um objetivo que já é o gravado. Assim só fica
 * preso aqui enquanto não se grava: se depois mudar noutro aparelho, este
 * segue-o, em vez de voltar a gravar o antigo.
 */
export function dropSavedTarget<T extends { target?: string }>(entry: T, saved: number | null | undefined): T {
  if (saved === undefined || entry.target === undefined || entry.target.trim() !== String(saved ?? '')) return entry;
  const { target: _saved, ...rest } = entry;
  return rest as T;
}
