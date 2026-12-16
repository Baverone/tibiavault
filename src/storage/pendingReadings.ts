// As leituras dos skills que ainda não chegaram ao GitHub (16/12/2026).
//
// O André carregava em «Gravar leitura» com uma chave que o GitHub já não
// aceitava e a leitura perdia-se. Agora fica primeiro no aparelho; só sai daqui
// quando o GitHub confirma que a gravou.
//
// Cada leitura tem a sua entrada no `localStorage`, e não uma lista numa só:
// dois separadores a ler, mudar e escrever a mesma lista apagavam a leitura um
// do outro (revisão do Codex).
import { sanitizeReadings, type SkillReading } from '../domain/skillsHistory.ts';
import type { CharacterId } from '../domain/types.ts';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

const prefix = (id: CharacterId) => `tibiavault:skills-pendentes:${id}:`;

/** O `localStorage`, ou null onde não existe (os acessos podem rebentar). */
function deviceStore(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function listPending(id: CharacterId, store: Store | null = deviceStore()): SkillReading[] {
  if (!store) return [];
  const raw: unknown[] = [];
  try {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (!key?.startsWith(prefix(id))) continue;
      try {
        raw.push(JSON.parse(store.getItem(key) ?? 'null'));
      } catch {
        // Uma entrada estragada não esconde as outras.
      }
    }
  } catch {
    return [];
  }
  return sanitizeReadings(raw);
}

/** Devolve false se o aparelho não a conseguiu guardar (janela privada, sem espaço). */
export function addPending(id: CharacterId, reading: SkillReading, store: Store | null = deviceStore()): boolean {
  if (!store) return false;
  try {
    store.setItem(prefix(id) + reading.timestamp, JSON.stringify(reading));
    return true;
  } catch {
    return false;
  }
}

/** Tira só as que foram gravadas: uma que entrou entretanto fica. */
export function removePending(id: CharacterId, saved: SkillReading[], store: Store | null = deviceStore()): void {
  for (const reading of saved) {
    try {
      store?.removeItem(prefix(id) + reading.timestamp);
    } catch {
      // Fica por enviar; a gravação não repete uma leitura que já lá esteja.
    }
  }
}

/** Junta duas listas sem repetir a mesma leitura (a hora identifica-a). */
export function mergeReadings(a: SkillReading[], b: SkillReading[]): SkillReading[] {
  const known = new Set(a.map((r) => r.timestamp));
  return [...a, ...b.filter((r) => !known.has(r.timestamp))].sort((x, y) => x.timestamp - y.timestamp);
}
