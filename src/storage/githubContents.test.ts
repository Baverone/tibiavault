// O acesso comum à API de conteúdos do GitHub (22/11/2026: sai do
// skillsHistoryStore para o Bosstiary o usar também).
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkToken, decodeUtf8Base64, getFile, updateFile } from './githubContents.ts';
import { fakeGithub, ficheiro } from './fakeGithub.testutil.ts';

test('ficheiro que não existe (404): sem sha e data null', async () => {
  const { fetchFn } = fakeGithub([new Response('', { status: 404 })]);
  assert.deepEqual(await getFile('data/x.json', null, fetchFn), { sha: null, data: null });
});

test('updateFile em 409 lê outra vez e aplica a alteração sobre o novo', async () => {
  const { fetchFn, calls } = fakeGithub([
    ficheiro({ n: 1 }, 'a'),
    new Response('{}', { status: 409 }),
    ficheiro({ n: 5 }, 'b'),
    new Response('{}', { status: 200 }),
  ]);
  const out = await updateFile('data/x.json', (cur) => ({ n: (cur as { n: number }).n + 1 }), 'msg', 'tok', fetchFn);
  assert.deepEqual(out, { n: 6 });
  const ultimo = calls[3].body!;
  assert.equal(ultimo.sha, 'b');
  assert.deepEqual(JSON.parse(decodeUtf8Base64(ultimo.content)), { n: 6 });
});

test('chave recusada (401) a ler: lê outra vez sem chave, que o repositório é público', async () => {
  const { fetchFn, calls } = fakeGithub([new Response('{}', { status: 401 }), ficheiro({ n: 1 }, 'a')]);
  assert.deepEqual(await getFile('data/x.json', 'morta', fetchFn), { sha: 'a', data: { n: 1 } });
  assert.deepEqual(calls.map((c) => c.auth), ['Bearer morta', undefined]);
});

test('chave recusada a gravar: pede uma nova e não grava', async () => {
  const nao = () => new Response('{}', { status: 401 });
  const { fetchFn } = fakeGithub([nao(), ficheiro({ n: 1 }), nao()]);
  await assert.rejects(updateFile('data/x.json', () => ({ n: 2 }), 'msg', 'morta', fetchFn), /já não aceita a chave/);
});

test('checkToken: boa, recusada, e sem saber quando o GitHub não responde', async () => {
  const com = (status: number) => fakeGithub([new Response('{}', { status })]).fetchFn;
  assert.equal(await checkToken('k', com(200)), 'ok');
  assert.equal(await checkToken('k', com(401)), 'refused');
  assert.equal(await checkToken('k', com(503)), 'unknown');
  const semRede = (async () => { throw new TypeError('x'); }) as typeof fetch;
  assert.equal(await checkToken('k', semRede), 'unknown');
});
