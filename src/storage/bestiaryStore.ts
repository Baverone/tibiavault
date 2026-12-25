// Ler e gravar os vistos do Bestiary (25/12/2026): data/bestiary/<id>.json no
// repositório, pela API do GitHub, e o que ainda não foi enviado, no aparelho.
import type { CharacterId } from '../domain/types.ts';
import { aplicar, limparEstado, type Alteracao, type EstadoBestiary } from '../domain/bestiary/bestiary.ts';
import { getFile, updateFile } from './githubContents.ts';

type Fetch = typeof fetch;
type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

/** O `localStorage`; sem acesso a ele, um que não guarda nada (e que o diz ao gravar). */
export function aparelho(): Armazem {
  try {
    return localStorage;
  } catch {
    return {
      length: 0,
      key: () => null,
      getItem: () => null,
      removeItem: () => {},
      setItem: () => {
        throw new Error('sem armazenamento');
      },
    };
  }
}

/** `em`: distingue dois cliques no mesmo visto (só sai da fila o que foi enviado). */
export type Pendente = Alteracao & { em: string };

const caminho = (id: CharacterId) => `data/bestiary/${id}.json`;

export async function carregarBestiary(id: CharacterId, token: string | null, fetchFn: Fetch = fetch): Promise<EstadoBestiary> {
  return limparEstado((await getFile(caminho(id), token, fetchFn)).data);
}

/** Aplica os vistos sobre o que está gravado AGORA: dois aparelhos não se apagam. */
export async function gravarBestiary(
  id: CharacterId,
  alteracoes: readonly Alteracao[],
  token: string,
  fetchFn: Fetch = fetch
): Promise<EstadoBestiary> {
  return updateFile(
    caminho(id),
    (atual) => aplicar(limparEstado(atual), alteracoes),
    `chore: bestiary ${id} (${alteracoes.length} vistos)`,
    token,
    fetchFn
  );
}

// Uma entrada por visto, e não uma lista só: dois separadores abertos a
// escrever a mesma lista apagavam os vistos um do outro (a lição das leituras
// dos skills, 16/12/2026).
const prefixo = (id: CharacterId) => `tibiavault:bestiary-fila:${id}:`;
const chave = (id: CharacterId, a: Alteracao) => `${prefixo(id)}${a.marca}:${a.chave}`;

const ler = (armazem: Armazem, k: string): Pendente | null => perceber(armazem.getItem(k));

function perceber(raw: string | null): Pendente | null {
  try {
    const p = JSON.parse(raw ?? 'null') as Partial<Pendente> | null;
    if (!p || (p.marca !== 'core' && p.marca !== 'echo')) return null;
    if (typeof p.chave !== 'string' || typeof p.tem !== 'boolean' || typeof p.em !== 'string') return null;
    return { marca: p.marca, chave: p.chave, tem: p.tem, em: p.em };
  } catch {
    return null;
  }
}

export function lerFila(id: CharacterId, armazem: Armazem): Pendente[] {
  const out: Pendente[] = [];
  try {
    for (let i = 0; i < armazem.length; i++) {
      const k = armazem.key(i);
      const p = k?.startsWith(prefixo(id)) ? ler(armazem, k) : null;
      if (p) out.push(p);
    }
  } catch {
    // sem armazenamento: a fila vive só nesta página
  }
  return out;
}

/** Devolve `false` se o aparelho não deixar guardar. */
export function porNaFila(id: CharacterId, p: Pendente, armazem: Armazem): boolean {
  try {
    armazem.setItem(chave(id, p), JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

/** Tira os vistos enviados; um clique mais novo no mesmo visto fica. */
export function tirarDaFila(id: CharacterId, enviados: readonly Pendente[], armazem: Armazem): void {
  try {
    for (const p of enviados) {
      if (ler(armazem, chave(id, p))?.em === p.em) armazem.removeItem(chave(id, p));
    }
  } catch {
    // idem
  }
}

/** O último clique em cada visto substitui o anterior. */
export function juntar(fila: readonly Pendente[], novo: Pendente): Pendente[] {
  return [...fila.filter((p) => p.marca !== novo.marca || p.chave !== novo.chave), novo];
}

/**
 * O que falta enviar AGORA: o que está no aparelho (outro separador pode ter
 * enviado ou mudado algum) mais o que o aparelho não conseguiu guardar.
 */
export function filaAtual(id: CharacterId, memoria: readonly Pendente[], semLugar: ReadonlySet<string>, armazem: Armazem): Pendente[] {
  return memoria.filter((p) => semLugar.has(p.em)).reduce<Pendente[]>(juntar, lerFila(id, armazem));
}

export interface Envio {
  estado: EstadoBestiary;
  enviados: Pendente[];
}

/**
 * Envia a fila atual, um separador de cada vez. A fila lê-se já com a vez
 * tomada: com uma cópia antiga, um separador reenviava um «tirar» que outro já
 * tinha enviado e desfeito, e apagava o visto (revisão do Codex, 25/12/2026).
 */
export async function enviarFila(
  id: CharacterId,
  memoria: readonly Pendente[],
  semLugar: ReadonlySet<string>,
  token: string,
  armazem: Armazem,
  fetchFn: Fetch = fetch
): Promise<Envio> {
  const enviar = async (): Promise<Envio> => {
    const enviados = filaAtual(id, memoria, semLugar, armazem);
    if (enviados.length === 0) return { estado: await carregarBestiary(id, token, fetchFn), enviados };
    const estado = await gravarBestiary(id, enviados.map(({ marca, chave, tem }) => ({ marca, chave, tem })), token, fetchFn);
    tirarDaFila(id, enviados, armazem);
    return { estado, enviados };
  };
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? await locks.request(`tibiavault:bestiary:${id}`, enviar) : enviar();
}

/** Um visto que outro separador acabou de confirmar (saiu do aparelho). */
export function confirmadoNoutroSeparador(id: CharacterId, ev: { key: string | null; oldValue: string | null; newValue: string | null }): Pendente | null {
  if (!ev.key?.startsWith(prefixo(id)) || ev.newValue !== null) return null;
  return perceber(ev.oldValue);
}

export const eDaFila = (id: CharacterId, key: string | null): boolean => key === null || key.startsWith(prefixo(id));
