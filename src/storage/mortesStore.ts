import { GITHUB_REPO } from '../config.ts';
import { limparMortes, type RegistoMortes } from '../domain/resumo.ts';
import type { CharacterId } from '../domain/types.ts';

/**
 * As mortes de um boneco (22/12/2026), gravadas pela recolha diária do PC
 * (scripts/lib/mortes.mjs). 404 = ainda não há registo (`null`); rede em
 * baixo, outro erro ou ficheiro estragado rebentam com a razão.
 */
export async function lerMortes(id: CharacterId, fetchFn: typeof fetch = fetch): Promise<RegistoMortes | null> {
  const url = `https://raw.githubusercontent.com/${GITHUB_REPO}/main/data/scraped-history/mortes/${id}.json`;
  let r: Response;
  try {
    r = await fetchFn(url, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error('sem ligação ao GitHub — rede em baixo ou demorou demasiado');
  }
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`o GitHub respondeu ${r.status}`);
  const registo = limparMortes(await r.json().catch(() => null));
  if (!registo) throw new Error('o ficheiro das mortes veio estragado');
  return registo;
}
