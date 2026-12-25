// O Bestiary de cada personagem (25/12/2026): que Soul Cores já tem e de que
// criaturas já matou o Echo Warden. Pedido do André: os vistos à esquerda e à
// direita de cada criatura, e saber que Soul Cores comprar para o Monk —
// primeiro as que o Paladin também não tem (o Soulpit dá a mastery a quem
// estiver vivo no fim, até 5 personagens, por isso uma core pode servir aos dois).

export type Nivel = 'Harmless' | 'Trivial' | 'Easy' | 'Medium' | 'Hard' | 'Challenging';
export type Ocorrencia = 'Common' | 'Uncommon' | 'Rare' | 'Very Rare';

export interface Criatura {
  id: string;
  nome: string;
  classe: string;
  nivel: Nivel;
  ocorrencia: Ocorrencia;
  /** Charm points de completar a criatura no Bestiary. */
  pontos: number;
  /** O nome do item no Market. As variantes (Nomad, Horse, Butterfly) partilham a mesma. */
  core: string;
  /** O ficheiro na biblioteca oficial (static.tibia.com). */
  img: string | null;
  /** [tipo, cabeça, corpo, pernas, pés, addons], para as que a biblioteca não tem. */
  look: number[] | null;
  /** A ordem das criaturas no cliente: o raceId, ou a posição vista numa captura. Falta em algumas recentes. */
  ordem: number | null;
}

export type Marca = 'core' | 'echo';

/** Gravado em data/bestiary/<personagem>.json. */
export interface EstadoBestiary {
  /** As chaves das Soul Cores (`chaveDe`), por ordem alfabética. */
  cores: string[];
  /** Os ids das criaturas com o Echo Warden já morto. */
  echo: string[];
}

/** Um visto posto ou tirado. Diz o valor final: aplicá-lo duas vezes dá o mesmo. */
export interface Alteracao {
  marca: Marca;
  chave: string;
  tem: boolean;
}

export const VAZIO: EstadoBestiary = { cores: [], echo: [] };

export const NIVEIS: readonly Nivel[] = ['Harmless', 'Trivial', 'Easy', 'Medium', 'Hard', 'Challenging'];
const OCORRENCIAS: readonly Ocorrencia[] = ['Common', 'Uncommon', 'Rare', 'Very Rare'];

/** Charm points da primeira morte do Echo Warden, pela dificuldade da criatura. */
const PONTOS_ECHO: Record<Nivel, number> = { Harmless: 1, Trivial: 2, Easy: 5, Medium: 10, Hard: 15, Challenging: 30 };

export const estrelas = (nivel: Nivel): number => NIVEIS.indexOf(nivel);
export const raridade = (ocorrencia: Ocorrencia): number => OCORRENCIAS.indexOf(ocorrencia) + 1;

/** Só as criaturas Common e Uncommon aparecem nos Echo Raids. */
export const temEcho = (c: Criatura): boolean => c.ocorrencia === 'Common' || c.ocorrencia === 'Uncommon';
export const pontosEcho = (c: Criatura): number => (temEcho(c) ? PONTOS_ECHO[c.nivel] : 0);

export function chaveDe(c: Criatura, marca: Marca): string {
  return marca === 'core' ? c.core.replace(/ soul core$/i, '') : c.id;
}

const lista = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x !== ''))].sort() : [];

export function limparEstado(raw: unknown): EstadoBestiary {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return { cores: lista(r.cores), echo: lista(r.echo) };
}

export function aplicar(estado: EstadoBestiary, alteracoes: readonly Alteracao[]): EstadoBestiary {
  const cores = new Set(estado.cores);
  const echo = new Set(estado.echo);
  for (const a of alteracoes) {
    const alvo = a.marca === 'core' ? cores : echo;
    if (a.tem) alvo.add(a.chave);
    else alvo.delete(a.chave);
  }
  return { cores: [...cores].sort(), echo: [...echo].sort() };
}

/** O estado pronto a consultar por criatura. */
export type Tem = (c: Criatura, marca: Marca) => boolean;

export function consulta(estado: EstadoBestiary): Tem {
  const cores = new Set(estado.cores);
  const echo = new Set(estado.echo);
  return (c, marca) => (marca === 'core' ? cores : echo).has(chaveDe(c, marca));
}

export interface Contagem {
  cores: number;
  coresTotal: number;
  echo: number;
  echoTotal: number;
  pontosEcho: number;
}

/** As cores contam-se por item: as três Butterfly são uma. */
export function contar(criaturas: readonly Criatura[], tem: Tem): Contagem {
  const total = new Set<string>();
  const minhas = new Set<string>();
  const out: Contagem = { cores: 0, coresTotal: 0, echo: 0, echoTotal: 0, pontosEcho: 0 };
  for (const c of criaturas) {
    total.add(c.core);
    if (tem(c, 'core')) minhas.add(c.core);
    if (!temEcho(c)) continue;
    out.echoTotal += 1;
    if (tem(c, 'echo')) {
      out.echo += 1;
      out.pontosEcho += pontosEcho(c);
    }
  }
  out.cores = minhas.size;
  out.coresTotal = total.size;
  return out;
}

export type Filtro = 'todas' | 'sem-core' | 'sem-core-dois' | 'sem-echo';

export interface Criterios {
  classe: string | null;
  procura: string;
  filtro: Filtro;
  nivel: Nivel | null;
}

export function filtrar(criaturas: readonly Criatura[], { classe, procura, filtro, nivel }: Criterios, tem: Tem, temOutro: Tem): Criatura[] {
  const texto = procura.trim().toLowerCase();
  return criaturas.filter((c) => {
    if (classe && c.classe !== classe) return false;
    if (nivel && c.nivel !== nivel) return false;
    if (texto && !c.nome.toLowerCase().includes(texto)) return false;
    if (filtro === 'sem-core') return !tem(c, 'core');
    if (filtro === 'sem-core-dois') return !tem(c, 'core') && !temOutro(c, 'core');
    if (filtro === 'sem-echo') return temEcho(c) && !tem(c, 'echo');
    return true;
  });
}

/** Como no cliente do Tibia: pelo raceId; as que não o têm vão para o fim, por nome. */
export const ordemDoJogo = (a: Criatura, b: Criatura): number =>
  (a.ordem ?? Infinity) === (b.ordem ?? Infinity) ? a.nome.localeCompare(b.nome, 'en') : (a.ordem ?? Infinity) - (b.ordem ?? Infinity);

/** Os quadros de uma página da janela: 5 por 3, como no jogo. */
export const POR_PAGINA = 15;

export function pagina<T>(itens: readonly T[], pedida: number): { itens: T[]; n: number; total: number } {
  const total = Math.max(1, Math.ceil(itens.length / POR_PAGINA));
  const n = Math.min(Math.max(1, pedida), total);
  return { itens: itens.slice((n - 1) * POR_PAGINA, n * POR_PAGINA), n, total };
}

export interface Compras {
  aosDois: Criatura[];
  soAEste: Criatura[];
}

/** As Soul Cores que faltam a quem compra, uma linha por item, das criaturas mais fáceis para as mais difíceis. */
export function listaCompras(criaturas: readonly Criatura[], tem: Tem, temOutro: Tem): Compras {
  const out: Compras = { aosDois: [], soAEste: [] };
  const vistas = new Set<string>();
  const ordenadas = [...criaturas].sort((a, b) => estrelas(a.nivel) - estrelas(b.nivel) || a.nome.localeCompare(b.nome, 'en'));
  for (const c of ordenadas) {
    if (vistas.has(c.core) || tem(c, 'core')) continue;
    vistas.add(c.core);
    (temOutro(c, 'core') ? out.soAEste : out.aosDois).push(c);
  }
  return out;
}
