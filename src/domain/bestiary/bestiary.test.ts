// Os vistos do Bestiary e a lista de Soul Cores a comprar (25/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  NIVEIS,
  VAZIO,
  aplicar,
  chaveDe,
  consulta,
  contar,
  filtrar,
  limparEstado,
  listaCompras,
  ordemDoJogo,
  pagina,
  pontosEcho,
  temEcho,
  type Criatura,
} from './bestiary.ts';

const catalogo = JSON.parse(readFileSync(new URL('../../data/bestiary/catalogo.json', import.meta.url), 'utf8')) as Criatura[];
const de = (id: string) => {
  const c = catalogo.find((x) => x.id === id);
  assert.ok(c, `falta ${id}`);
  return c;
};
const TUDO = { classe: null, procura: '', filtro: 'todas', nivel: null } as const;
const nada = consulta(VAZIO);

test('o catálogo não tem ids repetidos nem criaturas sem classe, dificuldade ou Soul Core', () => {
  assert.equal(new Set(catalogo.map((c) => c.id)).size, catalogo.length);
  for (const c of catalogo) {
    assert.ok(c.classe && NIVEIS.includes(c.nivel), c.nome);
    assert.match(c.core, / soul core$/, c.nome);
  }
});

test('os charm points de Echo batem com o total publicado pela tibia-json (8722)', () => {
  assert.equal(contar(catalogo, () => true).pontosEcho, 8722);
  assert.equal(catalogo.reduce((n, c) => n + pontosEcho(c), 0), 8722);
});

test('só as Common e Uncommon têm Echo Warden', () => {
  assert.equal(temEcho(de('dragon')), true);
  assert.equal(temEcho(de('acolyte-of-darkness')), false);
  assert.equal(pontosEcho(de('acolyte-of-darkness')), 0);
});

test('as variantes partilham a Soul Core mas não o Echo', () => {
  const tem = consulta(aplicar(VAZIO, [{ marca: 'core', chave: chaveDe(de('nomad-blue'), 'core'), tem: true }]));
  assert.equal(tem(de('nomad-female'), 'core'), true);
  assert.equal(tem(de('nomad-female'), 'echo'), false);
  assert.equal(contar(catalogo, tem).cores, 1);
});

test('aplicar põe e tira, e repetir o mesmo visto não muda nada', () => {
  const um = aplicar(VAZIO, [
    { marca: 'core', chave: 'dragon', tem: true },
    { marca: 'echo', chave: 'dragon', tem: true },
  ]);
  assert.deepEqual(um, { cores: ['dragon'], echo: ['dragon'] });
  assert.deepEqual(aplicar(um, [{ marca: 'core', chave: 'dragon', tem: true }]), um);
  assert.deepEqual(aplicar(um, [{ marca: 'core', chave: 'dragon', tem: false }]), { cores: [], echo: ['dragon'] });
});

test('um ficheiro estragado lê-se como vazio, e o que se percebe fica', () => {
  assert.deepEqual(limparEstado(null), VAZIO);
  assert.deepEqual(limparEstado({ cores: ['rat', 3, 'bug', 'rat'], echo: 'x' }), { cores: ['bug', 'rat'], echo: [] });
});

test('a lista de compras: primeiro as que faltam aos dois, uma linha por core, as fáceis à frente', () => {
  const bluey = consulta({ cores: ['demon'], echo: [] });
  const baverone = consulta({ cores: ['demon', 'dragon'], echo: [] });
  const { aosDois, soAEste } = listaCompras(catalogo, bluey, baverone);
  assert.deepEqual(soAEste.map((c) => c.id), ['dragon']);
  const nomes = aosDois.map((c) => c.core);
  assert.equal(new Set(nomes).size, nomes.length);
  assert.equal(nomes.filter((n) => n === 'nomad soul core').length, 1);
  assert.ok(!nomes.includes('demon soul core') && !nomes.includes('dragon soul core'));
  assert.equal(aosDois.length + soAEste.length, contar(catalogo, nada).coresTotal - 1);
  assert.equal(aosDois[0].nivel, 'Harmless');
  assert.equal(aosDois.at(-1)!.nivel, 'Challenging');
});

test('os filtros', () => {
  const eu = consulta({ cores: ['dragon'], echo: ['dragon'] });
  const outro = consulta({ cores: ['demon'], echo: [] });
  const ids = (c: Partial<Parameters<typeof filtrar>[1]>) => filtrar(catalogo, { ...TUDO, ...c }, eu, outro).map((x) => x.id);
  assert.equal(ids({}).length, catalogo.length);
  assert.ok(ids({ procura: ' DRAG ' }).includes('dragon'));
  assert.ok(!ids({ filtro: 'sem-core' }).includes('dragon'));
  assert.ok(ids({ filtro: 'sem-core' }).includes('demon'));
  assert.ok(!ids({ filtro: 'sem-core-dois' }).includes('demon'));
  assert.ok(!ids({ filtro: 'sem-echo' }).includes('dragon'));
  assert.ok(!ids({ filtro: 'sem-echo' }).includes('acolyte-of-darkness'));
  assert.ok(ids({ classe: 'Dragon', nivel: 'Medium' }).every((id) => de(id).classe === 'Dragon' && de(id).nivel === 'Medium'));
});

// A primeira página dos Mammal numa captura do cliente (25/12/2026).
test('as criaturas de uma classe saem pela ordem do cliente do Tibia', () => {
  const mammal = catalogo.filter((c) => c.classe === 'Mammal').sort(ordemDoJogo);
  const vistos: [number, string][] = [[0, 'War Wolf'], [3, 'Bear'], [4, 'Rat'], [5, 'Wolf'], [6, 'Deer'], [7, 'Dog'], [11, 'Cave Rat'], [13, 'Rabbit']];
  for (const [i, nome] of vistos) assert.equal(mammal[i].nome, nome);
  assert.equal(mammal.at(-1)?.ordem, null);
  // A quinta página, e o total de cada classe no jogo.
  assert.deepEqual(mammal.slice(60, 65).map((c) => c.nome), ['Roast Pork', 'Cow', 'White Lion', 'Exotic Bat', 'Parder']);
  assert.equal(mammal.length, 78);
  assert.equal(catalogo.filter((c) => c.classe === 'Reptile').length, 39);
  const undead = catalogo.filter((c) => c.classe === 'Undead').sort(ordemDoJogo).map((c) => c.nome);
  assert.deepEqual(undead.slice(18, 21), ['Braindeath', 'Undead Jester', 'Skeleton Warrior']);
  assert.deepEqual(undead.slice(81, 84), ['Dworc Shadowstalker', 'Orclops Bloodbreaker', 'Gloom Maw']);
});

test('pagina corta de 15 em 15 e não sai dos limites', () => {
  const itens = Array.from({ length: 31 }, (_, i) => i);
  assert.deepEqual(pagina(itens, 3), { itens: [30], n: 3, total: 3 });
  assert.equal(pagina(itens, 9).n, 3);
  assert.deepEqual(pagina([], 1), { itens: [], n: 1, total: 1 });
});
