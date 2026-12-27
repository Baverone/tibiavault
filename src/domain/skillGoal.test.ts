// Previsão da data do nível objetivo (27/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { arrival, dropSavedTarget, savedTarget, skillPace, valueTimestamp } from './skillGoal.ts';
import { calculateTrainingToTarget, displayedLevelAtBase, pointsPerLasting, realPoints } from './skillTraining.ts';
import {
  eventRange,
  rateInsideOutsideEvents,
  readingFromConfig,
  sanitizeEvents,
  sanitizeReadings,
  type SkillReading,
} from './skillsHistory.ts';

const DIA = 24 * 60 * 60 * 1000;
const t0 = Date.UTC(2026, 10, 1);
const fist = (dias: number, level: number, percentMissing: number, loyaltyBonusPercent = 0): SkillReading => ({
  timestamp: t0 + dias * DIA,
  loyaltyBonusPercent,
  skills: { fist: { level, percentMissing } },
});
const quase = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test('o ritmo é em pontos reais: a Loyalty não o aumenta', () => {
  const pontos = realPoints('fist', 'monk', 101, 0, 0) - realPoints('fist', 'monk', 100, 0, 0);
  quase(skillPace([fist(0, 100, 100), fist(10, 101, 100)], 'fist', 'monk', []).average!, pontos / 10);
  quase(skillPace([fist(0, 100, 100, 50), fist(10, 101, 100, 50)], 'fist', 'monk', []).average!, pontos / 10 / 1.5);
});

test('a data bate com as varinhas: a uma por dia, faltam tantos dias quantas varinhas', () => {
  const alvo = calculateTrainingToTarget('fist', 'monk', 122, 60, 125, false, 50)!;
  const uma = pointsPerLasting('fist', false);
  const quando = arrival(alvo.pointsRemaining, uma, t0);
  assert.equal(quando.kind, 'date');
  const dias = quando.kind === 'date' ? (quando.at - t0) / DIA : 0;
  assert.equal(Math.ceil(dias), alvo.lastingNormal);
});

test('sem subida não há data, e uma data absurda não se mostra', () => {
  assert.deepEqual(arrival(1000, null, t0), { kind: 'none' });
  assert.deepEqual(arrival(1000, 0, t0), { kind: 'none' });
  assert.deepEqual(arrival(1000, -5, t0), { kind: 'none' });
  assert.deepEqual(arrival(1e9, 1, t0), { kind: 'far' });
});

test('uma leitura só, ou várias no mesmo dia, não chegam para um ritmo', () => {
  assert.equal(skillPace([], 'fist', 'monk', []).average, null);
  assert.equal(skillPace([fist(0, 100, 50)], 'fist', 'monk', []).average, null);
  assert.equal(skillPace([fist(0, 100, 50), fist(0.5, 100, 40)], 'fist', 'monk', []).average, null);
});

test('as leituras com mais de dois meses não entram no ritmo, mas ficam no histórico', () => {
  const leituras = [fist(0, 90, 100), fist(100, 100, 100), fist(110, 101, 100)];
  const ritmo = skillPace(leituras, 'fist', 'monk', []);
  assert.equal(ritmo.readings, 2);
  assert.equal(ritmo.days, 10);
  assert.equal(leituras.length, 3);
});

test('evento oficial: de server save a server save (09:00 em Lisboa)', () => {
  const [evento] = sanitizeEvents([{ id: 'x', name: 'XP/Skill Event', start: '2026-12-23', end: '2026-12-28', serverSave: true }]);
  assert.deepEqual(eventRange(evento), [Date.UTC(2026, 11, 23, 9), Date.UTC(2026, 11, 28, 9)]);
});

test('uma leitura gravada 47 minutos antes do evento não deita o intervalo fora', () => {
  const [evento] = sanitizeEvents([{ id: 'x', name: 'XP/Skill Event', start: '2026-12-23', end: '2026-12-28', serverSave: true }]);
  const antes = Date.UTC(2026, 11, 23, 8, 13);
  const serie = [
    { timestamp: antes - 5 * DIA, value: 0 },
    { timestamp: antes, value: 5 }, // 5 dias fora
    { timestamp: antes + 4 * DIA, value: 25 }, // 4 dias, quase todos dentro
    { timestamp: antes + 6 * DIA, value: 26 }, // metade dentro: não conta
  ];
  assert.deepEqual(rateInsideOutsideEvents(serie, [evento]), { inside: 5, outside: 1 });
});

test('o objetivo segue com a leitura e volta a ler-se; o lixo sai', () => {
  const config = {
    knightWeapons: [],
    specialDummy: false,
    loyaltyBonusPercent: 50,
    targetMode: 'level' as const,
    skills: { fist: { level: '122', percent: '40', target: '125' }, magic: { level: '51', percent: '63.74', target: '' } },
  };
  const leitura = readingFromConfig(config, ['magic', 'fist'], t0)!;
  assert.deepEqual(leitura.targets, { fist: 125 });
  const [lida] = sanitizeReadings(JSON.parse(JSON.stringify([{ ...leitura, targets: { fist: 125, magic: 'x', nada: 3 } }])));
  assert.deepEqual(lida, leitura);
  assert.equal(savedTarget([lida], 'fist'), 125);
  assert.equal(savedTarget([lida], 'magic'), null);
  // uma leitura mais nova sem objetivo: foi tirado
  assert.equal(savedTarget([lida, fist(1, 122, 30)], 'fist'), null);
});

test('objetivo já gravado não fica preso no aparelho; um novo ou apagado fica até se gravar', () => {
  const draft = { level: '122', percent: '40' };
  assert.deepEqual(dropSavedTarget({ ...draft, target: '125' }, 125), draft);
  assert.deepEqual(dropSavedTarget({ ...draft, target: '' }, null), draft);
  assert.deepEqual(dropSavedTarget({ ...draft, target: '130' }, 125), { ...draft, target: '130' });
  assert.deepEqual(dropSavedTarget({ ...draft, target: '' }, 125), { ...draft, target: '' });
  // sem leituras (ou sem rede) não se sabe o que está gravado: não se mexe
  assert.deepEqual(dropSavedTarget({ ...draft, target: '' }, undefined), { ...draft, target: '' });
});

test('dois eventos com as mesmas datas não contam o tempo a dobrar', () => {
  const evento = { id: 'a', name: 'A', start: '2026-12-23', end: '2026-12-28', serverSave: true as const };
  const inicio = Date.UTC(2026, 11, 23, 9);
  const serie = [
    { timestamp: inicio - 2 * DIA, value: 0 },
    { timestamp: inicio + 2 * DIA, value: 8 }, // metade dentro: não conta
  ];
  assert.deepEqual(rateInsideOutsideEvents(serie, [evento, { ...evento, id: 'b' }]), { inside: null, outside: null });
});

test('o nível escrito conta da hora da leitura quando é o mesmo', () => {
  const leituras = [fist(0, 100, 50), fist(3, 101, 40)];
  assert.equal(valueTimestamp(leituras, 'fist', 101, 40, t0 + 9 * DIA), t0 + 3 * DIA);
  assert.equal(valueTimestamp(leituras, 'fist', 101, 39, t0 + 9 * DIA), t0 + 9 * DIA);
  assert.equal(valueTimestamp([], 'fist', 101, 39, t0), t0);
});

test('o nível do jogo num objetivo base: igual sem Loyalty, à frente com ela', () => {
  assert.equal(displayedLevelAtBase('fist', 'monk', 125, 0), 125);
  assert.ok(displayedLevelAtBase('fist', 'monk', 125, 50) > 125);
});
