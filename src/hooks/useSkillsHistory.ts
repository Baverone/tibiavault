import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CharacterId } from '../domain/types';
import type { SkillEvent, SkillReading } from '../domain/skillsHistory';
import { addPending, listPending, mergeReadings, removePending } from '../storage/pendingReadings';
import { appendReadings, changeEvents, loadEvents, loadReadings } from '../storage/skillsHistoryStore';
import { getGithubToken, setGithubToken } from '../storage/githubToken';
import { historyErrorText } from '../storage/sharedHistory';

export type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: number }
  /** Ficou no aparelho e vai para o GitHub quando houver uma chave que sirva. */
  | { kind: 'local'; message: string }
  | { kind: 'error'; message: string };

export interface SkillsHistoryState {
  /** As do GitHub mais as que ainda estão só neste aparelho. */
  readings: SkillReading[];
  /** Quantas estão só neste aparelho. */
  pendingCount: number;
  events: SkillEvent[];
  loading: boolean;
  /** Falha a LER (a página mostra-a com «Tentar outra vez»). */
  error: string | null;
  reload: () => void;
  hasToken: boolean;
  setToken: (token: string | null) => void;
  saveStatus: SaveStatus;
  saveReading: (reading: SkillReading) => Promise<void>;
  /** Devolve a mensagem de erro, ou null se gravou. */
  addEvent: (event: SkillEvent) => Promise<string | null>;
  removeEvent: (id: string) => Promise<string | null>;
}

/**
 * O histórico dos skills de uma personagem e os eventos (20/11/2026). É um só
 * estado para a página toda: o botão «Gravar leitura» fica no Treino e o
 * gráfico na secção seguinte, e os dois têm de ver a mesma lista.
 */
export function useSkillsHistory(characterId: CharacterId): SkillsHistoryState {
  const [saved, setSaved] = useState<SkillReading[]>([]);
  const [pending, setPending] = useState<SkillReading[]>(() => listPending(characterId));
  const sending = useRef(false);
  /** O que o GitHub confirmou nesta página: um carregamento mais lento não o apaga. */
  const confirmed = useRef<SkillReading[]>([]);
  const [token, setTokenState] = useState<string | null>(() => getGithubToken());
  const tokenNow = useRef(token);
  useEffect(() => {
    tokenNow.current = token;
  }, [token]);
  const [events, setEvents] = useState<SkillEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: 'idle' });

  /** Manda para o GitHub o que está só no aparelho. Um envio de cada vez. */
  const sendPending = useCallback(async () => {
    if (!token || sending.current) return;
    sending.current = true;
    setSaveStatus({ kind: 'saving' });
    try {
      // Em ciclo: uma leitura gravada durante um envio vai no seguinte.
      for (let batch = listPending(characterId); batch.length > 0; ) {
        setSaved(await appendReadings(characterId, batch, token));
        confirmed.current = mergeReadings(confirmed.current, batch);
        removePending(characterId, batch);
        const sent = new Set(batch.map((r) => r.timestamp));
        batch = listPending(characterId).filter((r) => !sent.has(r.timestamp));
      }
      setSaveStatus({ kind: 'saved', at: Date.now() });
    } catch (err) {
      setSaveStatus({ kind: 'local', message: historyErrorText(err) });
    } finally {
      sending.current = false;
      // Relido: outro separador pode ter enviado ou juntado alguma.
      setPending(listPending(characterId));
      // A chave mudou a meio do envio: tenta-se de novo com a atual.
      if (tokenNow.current && tokenNow.current !== token) setAttempt((n) => n + 1);
    }
  }, [characterId, token]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([loadReadings(characterId, token), loadEvents(token)])
      .then(([r, e]) => {
        if (cancelled) return;
        setSaved(mergeReadings(r, confirmed.current));
        setEvents(e);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(historyErrorText(err));
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
        // Depois de ler, para a leitura não passar por cima do que se gravou.
        if (listPending(characterId).length > 0) void sendPending();
      });
    return () => {
      cancelled = true;
    };
  }, [characterId, token, attempt, sendPending]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const setToken = useCallback((value: string | null) => {
    setGithubToken(value);
    setTokenState(getGithubToken());
    setSaveStatus({ kind: 'idle' });
  }, []);

  const saveReading = useCallback(
    async (reading: SkillReading) => {
      // Primeiro no aparelho: com a chave recusada ou sem rede não se perde.
      if (addPending(characterId, reading)) {
        setPending(listPending(characterId));
        if (token) await sendPending();
        else setSaveStatus({ kind: 'local', message: 'falta a chave do GitHub neste aparelho' });
        return;
      }
      // O aparelho não guarda nada (janela privada): só vale se o GitHub a aceitar.
      if (!token) {
        setSaveStatus({ kind: 'error', message: 'falta a chave do GitHub e este browser não guarda dados' });
        return;
      }
      setSaveStatus({ kind: 'saving' });
      try {
        setSaved(await appendReadings(characterId, [reading], token));
        confirmed.current = mergeReadings(confirmed.current, [reading]);
        setSaveStatus({ kind: 'saved', at: Date.now() });
      } catch (err) {
        setSaveStatus({ kind: 'error', message: historyErrorText(err) });
      }
    },
    [characterId, token, sendPending]
  );

  const readings = useMemo(() => mergeReadings(saved, pending), [saved, pending]);

  const change = useCallback(
    async (what: { add: SkillEvent } | { remove: string }) => {
      if (!token) return 'falta a chave do GitHub neste aparelho';
      try {
        setEvents(await changeEvents(what, token));
        return null;
      } catch (err) {
        return historyErrorText(err);
      }
    },
    [token]
  );

  return {
    readings,
    pendingCount: pending.length,
    events,
    loading,
    error,
    reload,
    hasToken: token !== null,
    setToken,
    saveStatus,
    saveReading,
    addEvent: (event) => change({ add: event }),
    removeEvent: (id) => change({ remove: id }),
  };
}
