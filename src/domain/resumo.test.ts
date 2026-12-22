import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularResumo, limites, limparMortes, nomeDoPeriodo, periodosDisponiveis, xpCurta } from './resumo.ts';
import { experienceForLevel } from './experienceTable.ts';
import type { HistoryEntry } from './types.ts';

const leitura = (dia: string, experience: number): HistoryEntry => ({
  timestamp: Date.parse(`${dia}T12:00:00Z`),
  experience,
});
const L = experienceForLevel;

test('limites: o mês acaba no dia certo, também em fevereiro', () => {
  assert.deepEqual(limites('2026-12'), { inicio: '2026-12-01', fim: '2026-12-31' });
  assert.equal(limites('2028-02').fim, '2028-02-29');
  assert.deepEqual(limites('2026'), { inicio: '2026-01-01', fim: '2026-12-31' });
});

test('o mês conta a partir da última leitura do mês anterior', () => {
  const h = [leitura('2026-10-31', L(100)), leitura('2026-11-01', L(102)), leitura('2026-11-02', L(103))];
  const r = calcularResumo(h, { desde: '2026-10-01', mortes: [] }, '2026-11')!;
  assert.equal(r.niveisGanhos, 3);
  assert.equal(r.xpGanha, L(103) - L(100));
  assert.equal(r.diasComLevelUp, 2);
  assert.equal(r.dias.length, 30);
  assert.equal(r.dadosDesde, null);
  assert.equal(r.melhorDia?.dia, '2026-11-01');
});

test('sem leituras antes do período, diz desde quando há dados', () => {
  const h = [leitura('2026-06-16', L(190)), leitura('2026-06-17', L(201))];
  const r = calcularResumo(h, null, '2026')!;
  assert.equal(r.dadosDesde, '2026-06-16');
  assert.equal(r.niveisGanhos, 11);
  assert.equal(r.marco, 200);
  assert.equal(r.dias.length, 365);
});

test('a XP a descer conta uma morte, e antes do registo é um mínimo', () => {
  const h = [leitura('2026-08-01', L(100)), leitura('2026-08-02', L(99)), leitura('2026-08-05', L(99))];
  const r = calcularResumo(h, { desde: '2026-11-22', mortes: [] }, '2026-08')!;
  assert.equal(r.mortes, 1);
  assert.equal(r.mortesMinimo, true);
  assert.equal(r.semMorrerCerto, false);
  assert.equal(r.diasSemMorrer, 3);
});

test('uma morte registada conta mesmo num dia com XP positiva, e só uma vez', () => {
  const morte = { time: '2026-12-11T22:30:16Z', level: 635, reason: 'x' };
  const h = [
    leitura('2026-12-10', L(634)),
    leitura('2026-12-11', L(635)),
    leitura('2026-12-12', L(635) - 10),
    leitura('2026-12-13', L(635)),
  ];
  const r = calcularResumo(h, { desde: '2026-11-22', mortes: [morte] }, '2026-12')!;
  assert.equal(r.mortes, 1);
  assert.equal(r.mortesMinimo, false);
  assert.equal(r.diasSemMorrer, 2);
  assert.equal(r.semMorrerCerto, true);
});

test('uma morte antes do server save é do dia do Tibia anterior', () => {
  const h = [leitura('2026-12-10', L(100)), leitura('2026-12-11', L(101)), leitura('2026-12-12', L(102))];
  const r = calcularResumo(h, { desde: '2026-11-22', mortes: [{ time: '2026-12-12T05:00:00Z', level: 1, reason: '' }] }, '2026-12')!;
  assert.equal(r.dias.find((d) => d.mortes > 0)?.dia, '2026-12-11');
});

test('um dia sem leitura fica a null e a XP do período não se perde', () => {
  const h = [leitura('2026-10-31', L(100)), leitura('2026-11-01', L(101)), leitura('2026-11-03', L(103))];
  const r = calcularResumo(h, null, '2026-11')!;
  assert.equal(r.dias[1].xp, null);
  assert.equal(r.dias[2].xp, null);
  assert.equal(r.xpGanha, L(103) - L(100));
});

test('mês sem XP: em descanso; mês sem leituras: null', () => {
  const h = [leitura('2026-06-16', L(493)), leitura('2026-06-17', L(493))];
  assert.equal(calcularResumo(h, null, '2026-06')!.titulo.nome, 'Em descanso');
  assert.equal(calcularResumo(h, null, '2026-05'), null);
});

test('períodos disponíveis: do mais recente para o mais antigo', () => {
  const h = [leitura('2026-11-30', 1), leitura('2026-12-01', 2), leitura('2027-01-01', 3)];
  assert.deepEqual(periodosDisponiveis(h), { anos: ['2027', '2026'], meses: ['2027-01', '2026-12'] });
});

test('limparMortes recusa um ficheiro que não é o registo', () => {
  assert.equal(limparMortes([]), null);
  assert.equal(limparMortes({ desde: '2026-11-22', mortes: [{ time: 'x' }] })?.mortes.length, 0);
});

test('nomes e números como aparecem no cartão', () => {
  assert.equal(nomeDoPeriodo('2026-03'), 'Março 2026');
  assert.equal(nomeDoPeriodo('2026'), '2026');
  assert.equal(xpCurta(5_666_205_849), '5,67B');
  assert.equal(xpCurta(723_643_817), '723,6M');
  assert.equal(xpCurta(0), '0');
});
