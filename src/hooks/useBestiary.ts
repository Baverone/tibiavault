import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CharacterId } from '../domain/types';
import { VAZIO, aplicar, type Alteracao, type EstadoBestiary, type Marca } from '../domain/bestiary/bestiary';
import {
  aparelho,
  carregarBestiary,
  confirmadoNoutroSeparador,
  eDaFila,
  enviarFila,
  filaAtual,
  juntar,
  lerFila,
  porNaFila,
  type Pendente,
} from '../storage/bestiaryStore';
import { historyErrorText } from '../storage/sharedHistory';

/** Grava-se este tempo depois do último clique, num commit só. */
const ESPERA_MS = 2500;

let contador = 0;
const novoEm = () => `${Date.now().toString(36)}-${(contador++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export interface Bestiary {
  /** O que está no GitHub mais o que ainda falta enviar. */
  estado: EstadoBestiary;
  carregando: boolean;
  /** Falha a LER. */
  erro: string | null;
  porEnviar: number;
  aGravar: boolean;
  erroGravacao: string | null;
  /** O aparelho não guarda nada (janela privada): fechar a página perde o que falta enviar. */
  semArmazenamento: boolean;
  marcar: (marca: Marca, chave: string, tem: boolean) => void;
  tentarOutraVez: () => void;
}

/**
 * Os vistos do Bestiary de um personagem (25/12/2026). Cada clique fica logo no
 * aparelho e só sai de lá quando o GitHub o confirma; sem chave, espera.
 */
export function useBestiary(id: CharacterId, token: string | null): Bestiary {
  const [gravado, setGravado] = useState<EstadoBestiary>(VAZIO);
  const [fila, setFila] = useState<Pendente[]>(() => lerFila(id, aparelho()));
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const [erroGravacao, setErroGravacao] = useState<string | null>(null);
  const [semArmazenamento, setSemArmazenamento] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  // O que o GitHub confirmou (aqui ou noutro separador) desde que a última leitura
  // começou: ela pode trazer o ficheiro de antes, por isso junta-se-lhe isto.
  const confirmados = useRef<Alteracao[]>([]);
  // Os vistos (`em`) que o aparelho não guardou: só existem nesta página.
  const semLugar = useRef(new Set<string>());

  useEffect(() => {
    let cancelado = false;
    confirmados.current = [];
    setCarregando(true);
    setErroGravacao(null);
    carregarBestiary(id, token)
      .then((lido) => {
        if (cancelado) return;
        setGravado(aplicar(lido, confirmados.current));
        setErro(null);
      })
      .catch((err: unknown) => {
        if (!cancelado) setErro(historyErrorText(err));
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [id, token, tentativa]);

  // Outro separador pôs, enviou ou tirou vistos: a fila é a mesma para todos.
  useEffect(() => {
    const ouvir = (ev: StorageEvent) => {
      if (!eDaFila(id, ev.key)) return;
      const confirmado = confirmadoNoutroSeparador(id, ev);
      if (confirmado) {
        confirmados.current.push(confirmado);
        setGravado((atual) => aplicar(atual, [confirmado]));
      }
      setFila((atual) => filaAtual(id, atual, semLugar.current, aparelho()));
    };
    window.addEventListener('storage', ouvir);
    return () => window.removeEventListener('storage', ouvir);
  }, [id]);

  useEffect(() => {
    if (fila.length === 0 || !token || carregando || aGravar || erroGravacao) return;
    const timer = setTimeout(() => {
      setAGravar(true);
      enviarFila(id, fila, semLugar.current, token, aparelho())
        .then(({ estado, enviados }) => {
          confirmados.current.push(...enviados);
          for (const p of enviados) semLugar.current.delete(p.em);
          setGravado(estado);
          setErro(null); // o que se gravou veio completo, mesmo que a leitura inicial tenha falhado
          setFila((atual) => filaAtual(id, atual, semLugar.current, aparelho()));
        })
        .catch((err: unknown) => setErroGravacao(err instanceof Error ? err.message : String(err)))
        .finally(() => setAGravar(false));
    }, ESPERA_MS);
    return () => clearTimeout(timer);
  }, [id, fila, token, carregando, aGravar, erroGravacao]);

  const marcar = useCallback(
    (marca: Marca, chave: string, tem: boolean) => {
      const novo: Pendente = { marca, chave, tem, em: novoEm() };
      if (!porNaFila(id, novo, aparelho())) {
        semLugar.current.add(novo.em);
        setSemArmazenamento(true);
      }
      setFila((atual) => juntar(atual, novo));
    },
    [id]
  );
  const tentarOutraVez = useCallback(() => setTentativa((n) => n + 1), []);
  const estado = useMemo(() => aplicar(gravado, fila), [gravado, fila]);

  return { estado, carregando, erro, porEnviar: fila.length, aGravar, erroGravacao, semArmazenamento, marcar, tentarOutraVez };
}
