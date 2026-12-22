import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { juntarMortes, recolherMortes } from './mortes.mjs';

const agora = new Date('2026-12-22T10:05:00Z');
const morte = { time: '2026-12-11T22:30:16Z', level: 635, reason: 'Died at Level 635 by energetic book.', killers: [] };

test('a primeira leitura cobre os 30 dias que o Tibia mostra', () => {
  const r = juntarMortes(null, [morte], agora);
  assert.equal(r.desde, '2026-11-22');
  assert.deepEqual(r.mortes, [{ time: morte.time, level: 635, reason: morte.reason }]);
});

test('repetir não duplica, e uma morte que saiu da ficha continua gravada', () => {
  const r1 = juntarMortes(null, [morte], agora);
  const r2 = juntarMortes(r1, [morte], new Date('2026-12-23T10:05:00Z'));
  assert.equal(r2.mortes.length, 1);
  const r3 = juntarMortes(r2, [], new Date('2027-01-15T10:05:00Z'));
  assert.equal(r3.mortes.length, 1);
  assert.equal(r3.desde, '2026-11-22');
});

test('mais de 30 dias sem ler: o registo completo recomeça, as mortes ficam', () => {
  const r = juntarMortes(juntarMortes(null, [morte], agora), [], new Date('2027-03-01T10:00:00Z'));
  assert.equal(r.desde, '2027-01-30');
  assert.equal(r.mortes.length, 1);
});

test('grava em mortes/<id>.json; resposta sem a personagem ou ficheiro estragado não gravam nada', async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'mortes-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  const api = (corpo) => async () => ({ ok: true, json: async () => corpo });
  const base = { id: 'exalted-monk', nick: 'Bluey The Cat', dataDir, now: () => agora };
  await assert.rejects(recolherMortes({ ...base, fetchImpl: api({}) }), /não traz a personagem/);
  const bom = api({ character: { character: { name: 'Bluey The Cat' }, deaths: [morte] } });
  assert.deepEqual(await recolherMortes({ ...base, fetchImpl: bom }), { novas: 1, total: 1 });
  const caminho = join(dataDir, 'mortes', 'exalted-monk.json');
  assert.equal(JSON.parse(readFileSync(caminho, 'utf-8')).mortes.length, 1);
  mkdirSync(join(dataDir, 'mortes'), { recursive: true });
  writeFileSync(caminho, '{ estragado');
  await assert.rejects(recolherMortes({ ...base, fetchImpl: bom }));
  assert.equal(readFileSync(caminho, 'utf-8'), '{ estragado');
});
