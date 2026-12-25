import { useMemo, useState } from 'react';
import { PLAYERS } from '../constants/players';
import catalogoJson from '../data/bestiary/catalogo.json';
import {
  NIVEIS,
  chaveDe,
  consulta,
  contar,
  filtrar,
  listaCompras,
  type Criatura,
  type Filtro,
  type Nivel,
} from '../domain/bestiary/bestiary';
import type { CharacterId } from '../domain/types';
import { useBestiary, type Bestiary } from '../hooks/useBestiary';
import { getGithubToken, setGithubToken } from '../storage/githubToken';
import { GithubTokenField } from '../components/skillTraining/GithubTokenField';
import { ClassesGrelha } from '../components/bestiary/ClassesGrelha';
import { CriaturaQuadro } from '../components/bestiary/CriaturaQuadro';
import { ComprasLista } from '../components/bestiary/ComprasLista';
import type { Lado } from '../components/bestiary/lado';
import '../styles/bestiary.css';

const catalogo = catalogoJson as Criatura[];

const [BAVERONE, BLUEY] = PLAYERS;
const CHAVE_PERSONAGEM = 'tibiavault:bestiary-personagem';

const FILTROS: [Filtro, string][] = [
  ['todas', 'Todas'],
  ['sem-core', 'Sem Soul Core'],
  ['sem-core-dois', 'Sem Soul Core nos dois'],
  ['sem-echo', 'Sem Echo'],
];

function personagemGuardado(): CharacterId {
  try {
    if (localStorage.getItem(CHAVE_PERSONAGEM) === BAVERONE.id) return BAVERONE.id;
  } catch {
    // sem armazenamento: abre no Bluey
  }
  return BLUEY.id;
}

/**
 * O Bestiary (25/12/2026), ao jeito do Cyclopedia do jogo: as classes, as
 * criaturas de cada uma, e em cada criatura os dois vistos que o André pediu —
 * Soul Core à esquerda, Echo Warden à direita. O segundo separador é a lista
 * das Soul Cores a comprar. Os vistos ficam em data/bestiary/<id>.json.
 */
export function BestiaryPage() {
  const [token, setToken] = useState<string | null>(() => getGithubToken());
  const [escolhido, setEscolhido] = useState<CharacterId>(personagemGuardado);
  const [vista, setVista] = useState<'bestiary' | 'compras'>('bestiary');
  const [classe, setClasse] = useState<string | null>(null);
  const [procura, setProcura] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [nivel, setNivel] = useState<Nivel | null>(null);

  const dados: Record<string, Bestiary> = {
    [BAVERONE.id]: useBestiary(BAVERONE.id, token),
    [BLUEY.id]: useBestiary(BLUEY.id, token),
  };
  const estadoBaverone = dados[BAVERONE.id].estado;
  const estadoBluey = dados[BLUEY.id].estado;
  const temBaverone = useMemo(() => consulta(estadoBaverone), [estadoBaverone]);
  const temBluey = useMemo(() => consulta(estadoBluey), [estadoBluey]);

  const lados: Record<string, Lado> = {
    [BAVERONE.id]: { player: BAVERONE, tem: temBaverone, marcar: dados[BAVERONE.id].marcar },
    [BLUEY.id]: { player: BLUEY, tem: temBluey, marcar: dados[BLUEY.id].marcar },
  };
  const este = lados[escolhido];
  const outro = lados[escolhido === BLUEY.id ? BAVERONE.id : BLUEY.id];
  const carregando = dados[BAVERONE.id].carregando || dados[BLUEY.id].carregando;

  const visiveis = useMemo(
    () => filtrar(catalogo, { classe, procura, filtro, nivel }, este.tem, outro.tem),
    [classe, procura, filtro, nivel, este.tem, outro.tem]
  );
  const compras = useMemo(
    () => listaCompras(filtrar(catalogo, { classe: null, procura, filtro: 'todas', nivel }, este.tem, outro.tem), este.tem, outro.tem),
    [procura, nivel, este.tem, outro.tem]
  );

  function escolher(id: CharacterId) {
    setEscolhido(id);
    try {
      localStorage.setItem(CHAVE_PERSONAGEM, id);
    } catch {
      // só não fica lembrado
    }
  }

  const aProcurar = procura.trim() !== '' || filtro !== 'todas' || nivel !== null;
  const mostraClasses = classe === null && !aProcurar;

  return (
    <>
      <section className="card">
        <div className="best-topo">
          <div className="best-pessoas" role="radiogroup" aria-label="Personagem">
            {PLAYERS.map((p) => {
              const n = contar(catalogo, lados[p.id].tem);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={escolhido === p.id}
                  className="best-pessoa"
                  style={{ '--cor': p.accentColor } as React.CSSProperties}
                  onClick={() => escolher(p.id)}
                >
                  <b>{p.name}</b>
                  <span>
                    Soul Cores {n.cores}/{n.coresTotal}
                  </span>
                  <span>
                    Echo {n.echo}/{n.echoTotal} · {n.pontosEcho} charm points
                  </span>
                </button>
              );
            })}
          </div>
          <div className="seg" role="tablist" aria-label="Vista">
            <button type="button" role="tab" aria-selected={vista === 'bestiary'} onClick={() => setVista('bestiary')}>
              Bestiary
            </button>
            <button type="button" role="tab" aria-selected={vista === 'compras'} onClick={() => setVista('compras')}>
              Soul Cores a comprar
            </button>
          </div>
        </div>
        {PLAYERS.map((p) => (
          <Falhas key={p.id} nome={p.name} b={dados[p.id]} />
        ))}
        <GithubTokenField
          hasToken={token !== null}
          setToken={(valor) => {
            setGithubToken(valor);
            setToken(getGithubToken());
          }}
        />
      </section>

      <section className="best-janela" aria-label={vista === 'bestiary' ? 'Bestiary' : 'Soul Cores a comprar'}>
        <div className="best-barra">{vista === 'bestiary' ? 'Bestiary' : `Soul Cores a comprar · ${este.player.name}`}</div>
        {/* Altura fixa: se a linha aparecesse e sumisse, os quadros fugiam debaixo do rato a meio dos cliques. */}
        <p className="best-gravacao" aria-live="polite">
          {textoGravacao(dados, token !== null)}
        </p>

        <div className="best-filtros">
          {vista === 'bestiary' && classe !== null && (
            <button type="button" className="best-botao" onClick={() => setClasse(null)}>
              ← Classes
            </button>
          )}
          <input
            type="search"
            aria-label="Procurar criatura"
            placeholder="Procurar criatura…"
            value={procura}
            onChange={(e) => setProcura(e.target.value)}
          />
          {vista === 'bestiary' && (
            <select aria-label="Mostrar" value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)}>
              {FILTROS.map(([id, rotulo]) => (
                <option key={id} value={id}>
                  {rotulo}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Dificuldade"
            value={nivel ?? ''}
            onChange={(e) => setNivel(e.target.value === '' ? null : (e.target.value as Nivel))}
          >
            <option value="">Todas as dificuldades</option>
            {NIVEIS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>

        {carregando ? (
          <p className="best-vazio">A ler os vistos…</p>
        ) : vista === 'compras' ? (
          <ComprasLista compras={compras} este={este} outro={outro} catalogo={catalogo} />
        ) : mostraClasses ? (
          <ClassesGrelha catalogo={catalogo} tem={este.tem} abrir={setClasse} />
        ) : (
          <>
            <p className="best-legenda">
              <b>{classe ?? 'Todas as classes'}</b> · {visiveis.length} criaturas · <i className="best-visto core on" aria-hidden="true" />{' '}
              Soul Core · <i className="best-visto echo on" aria-hidden="true" /> Echo Warden ·{' '}
              <i className="best-ponto" style={{ background: outro.player.accentColor }} aria-hidden="true" /> o {outro.player.name} já tem
            </p>
            {visiveis.length === 0 ? (
              <p className="best-vazio">Nenhuma criatura com estes filtros.</p>
            ) : (
              <ul className="best-grelha">
                {visiveis.map((c) => (
                  <CriaturaQuadro
                    key={c.id}
                    c={c}
                    core={este.tem(c, 'core')}
                    echo={este.tem(c, 'echo')}
                    outroCore={outro.tem(c, 'core')}
                    outroEcho={outro.tem(c, 'echo')}
                    outroNome={outro.player.name}
                    outroCor={outro.player.accentColor}
                    marcar={(marca, tem) => este.marcar(marca, chaveDe(c, marca), tem)}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </>
  );
}

const vistos = (n: number) => `${n} ${n === 1 ? 'visto' : 'vistos'}`;

function textoGravacao(dados: Record<string, Bestiary>, temChave: boolean): string {
  const comFalta = PLAYERS.filter((p) => dados[p.id].porEnviar > 0 && !dados[p.id].erroGravacao);
  if (comFalta.length === 0) return PLAYERS.some((p) => dados[p.id].erroGravacao) ? 'Há vistos por gravar' : 'Tudo gravado ✓';
  const quem = comFalta.map((p) => `${p.name}: ${vistos(dados[p.id].porEnviar)}`).join(' · ');
  return temChave ? `A gravar… ${quem}` : `Só neste aparelho, falta a chave — ${quem}`;
}

/** O que correu mal com um personagem, a ler ou a gravar. */
function Falhas({ nome, b }: { nome: string; b: Bestiary }) {
  const tentar = (
    <button type="button" className="btn sm" onClick={b.tentarOutraVez}>
      Tentar outra vez
    </button>
  );
  return (
    <div role="alert">
      {b.erro && (
        <p className="field-error">
          {nome}: não deu para ler o que está no GitHub ({b.erro}). O que vês pode estar incompleto. {tentar}
        </p>
      )}
      {b.erroGravacao && (
        <p className="field-error">
          {nome}: {vistos(b.porEnviar)} por enviar — {b.erroGravacao}. {tentar}
        </p>
      )}
      {b.semArmazenamento && b.porEnviar > 0 && (
        <p className="field-error">Este browser não guarda dados: não feches a página antes de gravar.</p>
      )}
    </div>
  );
}
