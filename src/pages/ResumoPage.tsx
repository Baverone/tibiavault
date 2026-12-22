import { useEffect, useMemo, useState } from 'react';
import { PLAYERS } from '../constants/players';
import { calcularResumo, nomeDoPeriodo, periodosDisponiveis, type RegistoMortes } from '../domain/resumo';
import type { CharacterId } from '../domain/types';
import type { HistoriesByCharacter } from '../hooks/useAllCharacters';
import { lerMortes } from '../storage/mortesStore';
import { HistoryErrorNote } from '../components/shell/HistoryErrorNote';
import { ResumoCartao } from '../components/resumo/ResumoCartao';

/**
 * O resumo do mês e do ano de cada personagem (22/12/2026). Sai das leituras
 * diárias, por isso um mês ou um ano novos aparecem sozinhos na lista e os
 * antigos ficam sempre disponíveis.
 */
export function ResumoPage({
  histories,
  loading,
  error,
  onRetry,
}: {
  histories: HistoriesByCharacter;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const [vista, setVista] = useState<'mes' | 'ano'>('mes');
  const [escolhido, setEscolhido] = useState<{ mes?: string; ano?: string }>({});
  const [mortes, setMortes] = useState<Partial<Record<CharacterId, RegistoMortes | null>>>({});
  const [erroMortes, setErroMortes] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    Promise.all(PLAYERS.map(async (p) => [p.id, await lerMortes(p.id)] as const)).then(
      (lidas) => !cancelado && setMortes(Object.fromEntries(lidas)),
      (e: unknown) => !cancelado && setErroMortes(e instanceof Error ? e.message : String(e))
    );
    return () => {
      cancelado = true;
    };
  }, []);

  const periodos = useMemo(() => {
    const cada = PLAYERS.map((p) => periodosDisponiveis(histories[p.id] ?? []));
    const juntar = (listas: string[][]) => [...new Set(listas.flat())].sort().reverse();
    return { mes: juntar(cada.map((c) => c.meses)), ano: juntar(cada.map((c) => c.anos)) };
  }, [histories]);

  const lista = periodos[vista];
  const periodo = escolhido[vista] ?? lista[0];

  if (loading) return <p className="vazio">A carregar o histórico…</p>;
  return (
    <>
      {error && <HistoryErrorNote error={error} onRetry={onRetry} />}
      {erroMortes && <p className="aviso warn" role="alert">Não consegui ler as mortes ({erroMortes}): os números delas são um mínimo.</p>}
      {periodo && (
        <div className="resumo-escolha">
          <div className="seg" role="group" aria-label="Mês ou ano">
            <button type="button" className={vista === 'mes' ? 'on' : ''} aria-pressed={vista === 'mes'} onClick={() => setVista('mes')}>
              Mês
            </button>
            <button type="button" className={vista === 'ano' ? 'on' : ''} aria-pressed={vista === 'ano'} onClick={() => setVista('ano')}>
              Ano
            </button>
          </div>
          <select
            aria-label={vista === 'mes' ? 'Que mês' : 'Que ano'}
            value={periodo}
            onChange={(e) => setEscolhido({ ...escolhido, [vista]: e.target.value })}
          >
            {lista.map((p) => (
              <option key={p} value={p}>
                {nomeDoPeriodo(p)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="resumo-cartoes">
        {PLAYERS.map((player) => {
          const resumo = periodo ? calcularResumo(histories[player.id] ?? [], mortes[player.id] ?? null, periodo) : null;
          return resumo ? (
            <ResumoCartao key={player.id} player={player} resumo={resumo} />
          ) : (
            <p key={player.id} className="vazio">
              {player.name}: sem leituras neste período.
            </p>
          );
        })}
      </div>
    </>
  );
}
