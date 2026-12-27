import { arrival, skillPace, valueTimestamp, type Arrival } from '../../domain/skillGoal';
import type { SkillEvent, SkillReading } from '../../domain/skillsHistory';
import { pointsPerLasting, type TrainableSkill, type Vocation } from '../../domain/skillTraining';

interface GoalForecastProps {
  skill: TrainableSkill;
  vocation: Vocation;
  /** O nível e a % que falta escritos na calculadora. */
  level: number;
  percentMissing: number;
  /** Pontos reais que faltam para o objetivo. */
  pointsRemaining: number;
  specialDummy: boolean;
  readings: SkillReading[];
  events: SkillEvent[];
  accentColor: string;
}

const dateFormatter = new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
const wandsFormatter = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Abaixo disto a média ainda salta muito de leitura para leitura. */
const FEW_DAYS = 21;

function arrivalText(value: Arrival): string {
  if (value.kind === 'date') return dateFormatter.format(value.at);
  return value.kind === 'far' ? 'mais de 10 anos' : 'sem previsão';
}

/** Quando se chega ao objetivo, pelo ritmo das leituras gravadas (27/12/2026). */
export function GoalForecast({
  skill,
  vocation,
  level,
  percentMissing,
  pointsRemaining,
  specialDummy,
  readings,
  events,
  accentColor,
}: GoalForecastProps) {
  const pace = skillPace(readings, skill, vocation, events);

  if (pace.average === null) {
    return (
      <span className="skill-training-target__detail">
        Para prever a data faltam leituras: grava pelo menos duas, com um dia ou mais entre elas.
      </span>
    );
  }

  const from = valueTimestamp(readings, skill, level, percentMissing, Date.now());
  const perWand = pointsPerLasting(skill, specialDummy);
  const average = arrival(pointsRemaining, pace.average, from);
  const outside = arrival(pointsRemaining, pace.outsideEvents, from);
  const days = Math.round(pace.days);

  return (
    <>
      <span className="skill-training-target__label skill-training-target__label--next">Quando lá chegas, pela tua média</span>
      <span className="skill-training-target__value" style={{ color: accentColor }}>
        {arrivalText(average)}
      </span>
      <span className="skill-training-target__detail">
        Sobes o equivalente a {wandsFormatter.format(pace.average / perWand)} Lasting Exercise por dia, já com o que ganhas a
        caçar ({pace.readings} leituras em {days} {days === 1 ? 'dia' : 'dias'}).
      </span>
      {pace.outsideEvents !== null && (
        <span className="skill-training-target__detail">
          <b>Se não houver mais eventos: {arrivalText(outside)}</b>, a {wandsFormatter.format(pace.outsideEvents / perWand)} por dia.
        </span>
      )}
      {pace.days < FEW_DAYS && (
        <span className="skill-training-target__detail">
          Ainda são poucos dias de leituras: a data vai acertando à medida que gravas mais.
        </span>
      )}
    </>
  );
}
