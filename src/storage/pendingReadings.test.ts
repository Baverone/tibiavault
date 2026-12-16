import test from 'node:test';
import assert from 'node:assert/strict';
import type { SkillReading } from '../domain/skillsHistory.ts';
import { addPending, listPending, mergeReadings, removePending } from './pendingReadings.ts';

function memoria() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}
const leitura = (timestamp: number): SkillReading => ({
  timestamp,
  loyaltyBonusPercent: 50,
  skills: { fist: { level: 120, percentMissing: 82 } },
});
const horas = (l: SkillReading[]) => l.map((r) => r.timestamp);

test('cada personagem tem as suas, e a mesma leitura não entra duas vezes', () => {
  const s = memoria();
  assert.equal(addPending('exalted-monk', leitura(2), s), true);
  addPending('exalted-monk', leitura(1), s);
  addPending('exalted-monk', leitura(2), s);
  assert.deepEqual(horas(listPending('exalted-monk', s)), [1, 2]);
  assert.deepEqual(listPending('royal-paladin', s), []);
});

test('tirar as gravadas deixa a que entrou entretanto, e no fim não sobra nada', () => {
  const s = memoria();
  addPending('exalted-monk', leitura(1), s);
  const lote = listPending('exalted-monk', s);
  addPending('exalted-monk', leitura(2), s);
  removePending('exalted-monk', lote, s);
  assert.deepEqual(horas(listPending('exalted-monk', s)), [2]);
  removePending('exalted-monk', [leitura(2)], s);
  assert.equal(s.length, 0);
});

test('sem armazenamento diz que não guardou; conteúdo estragado conta como vazio', () => {
  const cheio = memoria();
  cheio.setItem = () => {
    throw new Error('QuotaExceeded');
  };
  assert.equal(addPending('exalted-monk', leitura(1), cheio), false);
  assert.equal(addPending('exalted-monk', leitura(1), null), false);
  const s = memoria();
  s.setItem('tibiavault:skills-pendentes:exalted-monk:9', '{estragado');
  addPending('exalted-monk', leitura(1), s);
  assert.deepEqual(horas(listPending('exalted-monk', s)), [1]);
});

test('dois separadores: guardar uma leitura nunca lê nem reescreve a do outro', () => {
  const s = memoria();
  const escritas: string[] = [];
  const set = s.setItem;
  s.setItem = (k, v) => {
    escritas.push(k);
    set(k, v);
  };
  s.getItem = () => assert.fail('leu antes de escrever: é aí que a outra se perde');
  addPending('exalted-monk', leitura(1), s);
  addPending('exalted-monk', leitura(2), s);
  removePending('exalted-monk', [leitura(1)], s);
  assert.equal(new Set(escritas).size, 2);
  assert.equal(s.length, 1);
});

test('juntar gravadas e pendentes não repete e fica por ordem', () => {
  assert.deepEqual(horas(mergeReadings([leitura(1), leitura(3)], [leitura(3), leitura(2)])), [1, 2, 3]);
});
