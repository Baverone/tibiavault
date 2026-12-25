// A gravação dos vistos do Bestiary (25/12/2026), com um fetch e um aparelho falsos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  carregarBestiary,
  confirmadoNoutroSeparador,
  enviarFila,
  filaAtual,
  gravarBestiary,
  juntar,
  lerFila,
  porNaFila,
  tirarDaFila,
  type Pendente,
} from './bestiaryStore.ts';
import { decodeUtf8Base64 } from './githubContents.ts';
import { fakeGithub, ficheiro } from './fakeGithub.testutil.ts';

function aparelhoFalso() {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}
const visto = (chave: string, tem: boolean, em: string, marca: 'core' | 'echo' = 'core'): Pendente => ({ marca, chave, tem, em });

test('sem ficheiro ainda (404) não há vistos', async () => {
  const { fetchFn, calls } = fakeGithub([new Response('', { status: 404 })]);
  assert.deepEqual(await carregarBestiary('exalted-monk', null, fetchFn), { cores: [], echo: [] });
  assert.match(calls[0].url, /data\/bestiary\/exalted-monk\.json/);
});

test('dois aparelhos ao mesmo tempo: em 409 relê e os vistos dos dois ficam', async () => {
  const { fetchFn, calls } = fakeGithub([
    ficheiro({ cores: [], echo: [] }, 'a'),
    new Response('{}', { status: 409 }),
    ficheiro({ cores: ['rat'], echo: [] }, 'b'),
    new Response('{}', { status: 200 }),
  ]);
  const out = await gravarBestiary('exalted-monk', [visto('dragon', true, '1')], 'tok', fetchFn);
  assert.deepEqual(out, { cores: ['dragon', 'rat'], echo: [] });
  const put = calls[3].body!;
  assert.equal(put.sha, 'b');
  // O `em` é só da fila: não vai para o ficheiro.
  assert.deepEqual(JSON.parse(decodeUtf8Base64(put.content)), out);
});

test('a fila de um personagem não se mistura com a do outro, nem a core com o echo', () => {
  const a = aparelhoFalso();
  porNaFila('exalted-monk', visto('dragon', true, '1'), a);
  porNaFila('exalted-monk', visto('dragon', true, '2', 'echo'), a);
  porNaFila('royal-paladin', visto('rat', true, '3'), a);
  assert.deepEqual(lerFila('exalted-monk', a).map((p) => p.em), ['1', '2']);
  assert.deepEqual(lerFila('royal-paladin', a).map((p) => p.chave), ['rat']);
});

test('um clique dado durante o envio não se perde', () => {
  const a = aparelhoFalso();
  const enviado = visto('dragon', true, '1');
  const novo = visto('dragon', false, '2');
  porNaFila('exalted-monk', enviado, a);
  porNaFila('exalted-monk', novo, a);
  tirarDaFila('exalted-monk', [enviado], a);
  assert.deepEqual(lerFila('exalted-monk', a), [novo]);
  assert.deepEqual(juntar([enviado], novo), [novo]);
  tirarDaFila('exalted-monk', [novo], a);
  assert.deepEqual(lerFila('exalted-monk', a), []);
});

test('uma entrada estragada no aparelho é ignorada, e sem armazenamento diz-se', () => {
  const a = aparelhoFalso();
  a.setItem('tibiavault:bestiary-fila:exalted-monk:core:x', '{estragado');
  a.setItem('tibiavault:bestiary-fila:exalted-monk:core:y', '{"marca":"core","chave":"y"}');
  assert.deepEqual(lerFila('exalted-monk', a), []);
  const cheio = { ...aparelhoFalso(), setItem: () => { throw new Error('cheio'); } };
  assert.equal(porNaFila('exalted-monk', visto('dragon', true, '1'), cheio), false);
});

// Revisão do Codex, 25/12/2026: o separador B abriu com o «tirar» do A ainda na
// fila; entretanto o A enviou-o e voltou a marcar. O B não pode reenviar o antigo.
test('dois separadores: uma cópia antiga da fila não apaga um visto mais novo', async () => {
  const a = aparelhoFalso();
  const nenhum = new Set<string>();
  const tirado = visto('dragon', false, '1');
  porNaFila('exalted-monk', tirado, a);
  const memoriaB = lerFila('exalted-monk', a);

  const g1 = fakeGithub([ficheiro({ cores: ['dragon'], echo: [] }, 'a'), new Response('{}', { status: 200 })]);
  await enviarFila('exalted-monk', [tirado], nenhum, 'tok', a, g1.fetchFn);
  const posto = visto('dragon', true, '2');
  porNaFila('exalted-monk', posto, a);
  const g2 = fakeGithub([ficheiro({ cores: [], echo: [] }, 'b'), new Response('{}', { status: 200 })]);
  await enviarFila('exalted-monk', [posto], nenhum, 'tok', a, g2.fetchFn);

  // O B já não tem nada a enviar: só lê o que está gravado (um GET, nenhum PUT).
  const g3 = fakeGithub([ficheiro({ cores: ['dragon'], echo: [] }, 'c')]);
  const out = await enviarFila('exalted-monk', memoriaB, nenhum, 'tok', a, g3.fetchFn);
  assert.deepEqual(out, { estado: { cores: ['dragon'], echo: [] }, enviados: [] });
  assert.deepEqual(g3.calls.map((c) => c.method), ['GET']);
});

test('uma falha a enviar deixa os vistos no aparelho', async () => {
  const a = aparelhoFalso();
  const p = visto('dragon', true, '1');
  porNaFila('exalted-monk', p, a);
  const { fetchFn } = fakeGithub([ficheiro({ cores: [], echo: [] }), new Response('{}', { status: 401 })]);
  await assert.rejects(enviarFila('exalted-monk', [p], new Set(), 'tok', a, fetchFn), /já não aceita a chave/);
  assert.deepEqual(lerFila('exalted-monk', a), [p]);
});

test('o que o aparelho não guardou continua na fila desta página', () => {
  const a = aparelhoFalso();
  const guardado = visto('rat', true, '1');
  const solto = visto('dragon', true, '2');
  porNaFila('exalted-monk', guardado, a);
  assert.deepEqual(filaAtual('exalted-monk', [guardado, solto], new Set(['2']), a), [guardado, solto]);
  assert.deepEqual(filaAtual('exalted-monk', [solto], new Set(), a), [guardado]);
});

test('reconhece um visto confirmado noutro separador', () => {
  const p = visto('dragon', true, '1');
  const key = 'tibiavault:bestiary-fila:exalted-monk:core:dragon';
  assert.deepEqual(confirmadoNoutroSeparador('exalted-monk', { key, oldValue: JSON.stringify(p), newValue: null }), p);
  assert.equal(confirmadoNoutroSeparador('exalted-monk', { key, oldValue: null, newValue: JSON.stringify(p) }), null);
  assert.equal(confirmadoNoutroSeparador('royal-paladin', { key, oldValue: JSON.stringify(p), newValue: null }), null);
});
