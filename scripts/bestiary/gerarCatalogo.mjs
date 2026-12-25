// Gera src/data/bestiary/catalogo.json: as criaturas do Bestiary, com a classe,
// a dificuldade, a Soul Core e a imagem de cada uma (25/12/2026).
//
//   node scripts/bestiary/gerarCatalogo.mjs
//
// Correr outra vez quando um update trouxer criaturas novas. Fontes:
//   * mathiasbynens/tibia-json — um retrato da TibiaWiki (criaturas e Soul Cores);
//   * api.tibiadata.com — o nome do ficheiro da imagem oficial (static.tibia.com);
//   * data/bestiary-fontes/looks.json — o outfit das criaturas, do datapack
//     opentibiabr/canary, para desenhar as que a biblioteca oficial não tem;
//   * data/bestiary-fontes/ordem.json — o raceId de cada uma, do canary e, nas mais
//     recentes, do campo race_id da TibiaWiki: é por ele que o cliente do Tibia ordena
//     as criaturas dentro da classe.
//
// Falha se uma criatura não tiver Soul Core conhecida ou se dois ids chocarem:
// o id é o que fica gravado com os vistos do André e não pode mudar de dono.
import { readFileSync, writeFileSync } from 'node:fs';

const raiz = new URL('../../', import.meta.url);
const FONTE = 'https://raw.githubusercontent.com/mathiasbynens/tibia-json/main/data';
const buscar = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
};

const junto = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const slug = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const [criaturas, cores, tibiadata] = await Promise.all([
  buscar(`${FONTE}/bestiary.json`),
  buscar(`${FONTE}/soul-core-ids.json`),
  buscar('https://api.tibiadata.com/v4/creatures'),
]);
const looks = JSON.parse(readFileSync(new URL('data/bestiary-fontes/looks.json', raiz), 'utf8'));
const ordem = JSON.parse(readFileSync(new URL('data/bestiary-fontes/ordem.json', raiz), 'utf8'));

// O que se vê nas capturas do Bestiary do André (25/12/2026) e as fontes não dizem.
// A Gore Horn está nos Reptile (o jogo conta 78 Mammal e 39 Reptile). As posições são
// o raceId da criatura anterior mais uma fração: servem só para ordenar.
const CLASSE_DO_JOGO = { 'gore-horn': 'Reptile' };
const POSICAO_VISTA = {
  'undead-jester': 321.5,
  'crypt-warrior': 1962.5,
  'raubritter-skirmisher': 2109.1,
  'raubritter-marksman': 2109.2,
  'raubritter-chastener': 2109.3,
  stag: 2418.5,
};

const nomesCores = new Map(cores.map((c) => [junto(c.name.replace(/ soul core$/i, '')), c.name]));

// A biblioteca oficial está no plural («Acid Blobs»): experimenta-se o plural em cada palavra.
const oficiais = new Map();
for (const c of tibiadata.creatures.creature_list) {
  const ficheiro = c.image_url.split('/').pop().replace(/\.gif$/, '');
  oficiais.set(junto(c.name), ficheiro);
  oficiais.set(c.race.toLowerCase(), ficheiro);
}
function imagemOficial(nome) {
  const palavras = nome.toLowerCase().split(' ');
  const formas = [nome];
  palavras.forEach((p, i) => {
    for (const plural of [`${p}s`, `${p}es`, p.replace(/y$/, 'ies'), p.replace(/fe?$/, 'ves'), p.replace(/man$/, 'men')]) {
      formas.push(palavras.map((q, j) => (j === i ? plural : q)).join(' '));
    }
  });
  const forma = formas.map(junto).find((f) => oficiais.has(f));
  return forma ? oficiais.get(forma) : null;
}

const erros = [];
const ids = new Set();
const saida = criaturas.map((c) => {
  const id = slug(c.name);
  if (ids.has(id)) erros.push(`id repetido: ${id}`);
  ids.add(id);
  // «Nomad (Blue)», «Horse (Grey)»…: as variantes usam a mesma Soul Core.
  const core = nomesCores.get(junto(c.name)) ?? nomesCores.get(junto(c.name.replace(/\s*\(.*\)$/, '')));
  if (!core) erros.push(`sem Soul Core: ${c.name}`);
  return {
    id,
    nome: c.name,
    classe: CLASSE_DO_JOGO[id] ?? c.bestiaryClass,
    nivel: c.bestiaryLevel,
    ocorrencia: c.occurrence,
    pontos: c.charmPoints,
    core: core ?? '',
    img: imagemOficial(c.name),
    look: looks[id] ?? null,
    ordem: ordem[id] ?? POSICAO_VISTA[id] ?? null,
  };
});
if (erros.length > 0) {
  console.error(erros.join('\n'));
  process.exit(1);
}

saida.sort((a, b) => a.nome.localeCompare(b.nome, 'en'));
writeFileSync(
  new URL('src/data/bestiary/catalogo.json', raiz),
  `[\n${saida.map((c) => `  ${JSON.stringify(c)}`).join(',\n')}\n]\n`
);
const semImagem = saida.filter((c) => !c.img && !c.look).map((c) => c.nome);
console.log(`${saida.length} criaturas, ${new Set(saida.map((c) => c.core)).size} Soul Cores`);
console.log(`sem imagem (${semImagem.length}): ${semImagem.join(', ')}`);
