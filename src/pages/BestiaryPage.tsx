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
  ordemDoJogo,
  pagina,
  type Criatura,
  type Filtro,
  type Nivel,
} from '../domain/bestiary/bestiary';
import type { CharacterId } from '../domain/types';
import { useBestiary, type Bestiary } from '../hooks/useBestiary';
import { getGithubToken, setGithubToken } from '../storage/githubToken';
import { GithubTokenField } from '../components/skillTraining/GithubTokenField';
import { ClassesGrelha, type Classe } from '../components/bestiary/ClassesGrelha';
import { CriaturaQuadro } from '../components/bestiary/CriaturaQuadro';
import { ComprasLista } from '../components/bestiary/ComprasLista';
import type { Lado } from '../components/bestiary/lado';
import '../styles/bestiary.css';

const catalogo = (catalogoJson as Criatura[]).toSorted(ordemDoJogo);
const classes: Classe[] = [...new Set(catalogo.map((c) => c.classe))]
  .sort((a, b) => a.localeCompare(b, 'en'))
  .map((nome) => ({ nome, criaturas: catalogo.filter((c) => c.classe === nome) }));

/** Os separadores do Cyclopedia, pela ordem do cliente. Os que têm página no site levam lá. */
const ABAS_ANTES = ['items'];
const ABAS_DEPOIS = ['charms', 'map', 'houses', 'character', 'bosstiary', 'bossSlot', 'magical'];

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
 * O Bestiary (25/12/2026), igual à janela do Cyclopedia do jogo a pedido do
 * André: 5 × 3 quadros por página, as classes em pergaminho, as criaturas pela
 * ordem do cliente, e em cada uma os dois cantos — Soul Core à esquerda, Echo
 * Warden à direita. O que o jogo não tem (personagem, filtros, chave) fica fora
 * da janela. Os vistos ficam em data/bestiary/<id>.json.
 */
export function BestiaryPage() {
  const [token, setToken] = useState<string | null>(() => getGithubToken());
  const [escolhido, setEscolhido] = useState<CharacterId>(personagemGuardado);
  const [vista, setVista] = useState<'bestiary' | 'compras'>('bestiary');
  const [classe, setClasse] = useState<string | null>(null);
  const [procura, setProcura] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [nivel, setNivel] = useState<Nivel | null>(null);
  const [pedida, setPedida] = useState(1);
  // Os vistos mexidos nesta página («core:dragon»): as criaturas deles (e as
  // variantes que partilham a core) ficam no sítio mesmo que o filtro já as
  // tirasse, senão os quadros andavam para trás debaixo do rato.
  const [mexidas, setMexidas] = useState<ReadonlySet<string>>(new Set());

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

  const visiveis = useMemo(() => {
    const passam = new Set(filtrar(catalogo, { classe, procura, filtro, nivel }, este.tem, outro.tem));
    if (mexidas.size === 0) return [...passam];
    return filtrar(catalogo, { classe, procura, filtro: 'todas', nivel }, este.tem, outro.tem).filter(
      (c) => passam.has(c) || mexidas.has(`core:${chaveDe(c, 'core')}`) || mexidas.has(`echo:${chaveDe(c, 'echo')}`)
    );
  }, [classe, procura, filtro, nivel, este.tem, outro.tem, mexidas]);
  const compras = useMemo(
    () => listaCompras(filtrar(catalogo, { classe: null, procura, filtro: 'todas', nivel }, este.tem, outro.tem), este.tem, outro.tem),
    [procura, nivel, este.tem, outro.tem]
  );

  function irPara(n: number) {
    setPedida(n);
    setMexidas(new Set());
  }

  function escolher(id: CharacterId) {
    setEscolhido(id);
    setMexidas(new Set());
    try {
      localStorage.setItem(CHAVE_PERSONAGEM, id);
    } catch {
      // só não fica lembrado
    }
  }

  const aFiltrar = procura.trim() !== '' || filtro !== 'todas' || nivel !== null;
  const naEntrada = vista === 'bestiary' && classe === null && !aFiltrar;
  const pagClasses = pagina(classes, pedida);
  const pagCriaturas = pagina(visiveis, pedida);
  const pag = naEntrada ? pagClasses : pagCriaturas;
  const conta = contar(catalogo, este.tem);

  /** O botão de voltar do jogo: das criaturas ou da procura para as classes. */
  function voltar() {
    setClasse(null);
    setProcura('');
    setFiltro('todas');
    setNivel(null);
    setVista('bestiary');
    irPara(1);
  }

  function verCompras() {
    setVista('compras');
    setProcura('');
  }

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
          <div className="best-filtros">
            <select
              aria-label="Mostrar"
              value={filtro}
              disabled={vista === 'compras'}
              onChange={(e) => {
                setFiltro(e.target.value as Filtro);
                irPara(1);
              }}
            >
              {FILTROS.map(([id, rotulo]) => (
                <option key={id} value={id}>
                  {rotulo}
                </option>
              ))}
            </select>
            <select
              aria-label="Dificuldade"
              value={nivel ?? ''}
              onChange={(e) => {
                setNivel(e.target.value === '' ? null : (e.target.value as Nivel));
                irPara(1);
              }}
            >
              <option value="">Todas as dificuldades</option>
              {NIVEIS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div className="seg" role="tablist" aria-label="Vista">
            <button type="button" role="tab" aria-selected={vista === 'bestiary'} onClick={voltar}>
              Bestiary
            </button>
            <button type="button" role="tab" aria-selected={vista === 'compras'} onClick={verCompras}>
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
        <div className="best-barra">Cyclopedia</div>
        <div className="best-abas">
          {ABAS_ANTES.map((a) => (
            <i key={a} className={`best-aba ${a}`} aria-hidden="true" />
          ))}
          <button type="button" className="best-aba bestiary" onClick={voltar}>
            <span className="best-sr">Bestiary: voltar às classes</span>
          </button>
          {ABAS_DEPOIS.map((a) =>
            a === 'bosstiary' ? (
              <a key={a} className={`best-aba ${a}`} href="#bosses" title="Bosses" aria-label="Bosses e Bosstiary" />
            ) : a === 'character' ? (
              <a key={a} className={`best-aba ${a}`} href={`#${este.player.id === BLUEY.id ? 'bluey' : 'baverone'}`} title={este.player.name} aria-label={este.player.name} />
            ) : (
              <i key={a} className={`best-aba ${a}`} aria-hidden="true" />
            )
          )}
        </div>

        <div className="best-poco">
          {carregando ? (
            <p className="best-vazio">A ler os vistos…</p>
          ) : vista === 'compras' ? (
            <ComprasLista compras={compras} este={este} outro={outro} catalogo={catalogo} />
          ) : naEntrada ? (
            <ClassesGrelha
              classes={pagClasses.itens}
              tem={este.tem}
              abrir={(nome) => {
                setClasse(nome);
                irPara(1);
              }}
            />
          ) : visiveis.length === 0 ? (
            <p className="best-vazio">Nenhuma criatura com estes filtros.</p>
          ) : (
            <ul className="best-grelha">
              {pagCriaturas.itens.map((c) => (
                <CriaturaQuadro
                  key={c.id}
                  c={c}
                  core={este.tem(c, 'core')}
                  echo={este.tem(c, 'echo')}
                  outroCore={outro.tem(c, 'core')}
                  outroEcho={outro.tem(c, 'echo')}
                  outroNome={outro.player.name}
                  outroCor={outro.player.accentColor}
                  marcar={(marca, tem) => {
                    este.marcar(marca, chaveDe(c, marca), tem);
                    setMexidas((atual) => new Set(atual).add(`${marca}:${chaveDe(c, marca)}`));
                  }}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="best-fundo">
          <div className="best-paginas">
            <button type="button" className="best-voltar" aria-label="Voltar às classes" disabled={naEntrada} onClick={voltar} />
            {vista === 'bestiary' && (
              <>
                <button type="button" className="best-seta esq" aria-label="Página anterior" disabled={pag.n <= 1} onClick={() => irPara(pag.n - 1)} />
                <span aria-live="polite">
                  {pag.n} / {pag.total}
                </span>
                <button type="button" className="best-seta dir" aria-label="Página seguinte" disabled={pag.n >= pag.total} onClick={() => irPara(pag.n + 1)} />
              </>
            )}
          </div>
          {/* A lista já se filtra ao escrever; o botão é o do jogo, e no telemóvel fecha o teclado. */}
          <form
            className="best-procura"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              (document.activeElement as HTMLElement | null)?.blur();
            }}
          >
            <input
              type="search"
              aria-label="Procurar criatura"
              placeholder="Type to search"
              value={procura}
              onChange={(e) => {
                setProcura(e.target.value);
                irPara(1);
              }}
            />
            <button type="submit" className="best-botao" disabled={procura.trim() === ''}>
              Search
            </button>
          </form>
        </div>

        <div className="best-rodape">
          <span className="best-caixa" title={`Soul Cores do ${este.player.name}`}>
            {conta.cores}/{conta.coresTotal} <i className="best-visto core on" aria-hidden="true" />
            <span className="best-sr">Soul Cores</span>
          </span>
          <span className="best-caixa" title={`Echo Wardens do ${este.player.name}: ${conta.pontosEcho} charm points`}>
            {conta.echo}/{conta.echoTotal} <i className="best-visto echo on" aria-hidden="true" />
            <span className="best-sr">Echo Wardens</span>
          </span>
          <button type="button" className="best-botao" onClick={vista === 'compras' ? voltar : verCompras}>
            {vista === 'compras' ? 'Bestiary' : 'Soul Cores a comprar'}
          </button>
          <span className="best-gravacao" aria-live="polite">
            {textoGravacao(dados, token !== null)}
          </span>
        </div>
      </section>
    </>
  );
}

const vistos = (n: number) => `${n} ${n === 1 ? 'visto' : 'vistos'}`;

function textoGravacao(dados: Record<string, Bestiary>, temChave: boolean): string {
  const comFalta = PLAYERS.filter((p) => dados[p.id].porEnviar > 0 && !dados[p.id].erroGravacao);
  if (comFalta.length === 0) return PLAYERS.some((p) => dados[p.id].erroGravacao) ? 'Há vistos por gravar' : 'Tudo gravado';
  const n = vistos(comFalta.reduce((soma, p) => soma + dados[p.id].porEnviar, 0));
  return temChave ? `A gravar ${n}…` : `${n} só neste aparelho`;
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
