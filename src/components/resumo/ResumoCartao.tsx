import type { CSSProperties } from 'react';
import type { PlayerMeta } from '../../constants/players';
import { MESES, nomeDoPeriodo, xpCurta, type DiaResumo, type Resumo } from '../../domain/resumo';
import { Icon } from '../shell/icons';
import type { IconName } from '../shell/iconPaths';

const inteiro = new Intl.NumberFormat('pt-PT', { useGrouping: true });

/** «16 de junho», sem passar por fusos: a chave já é o dia. */
function dataLonga(dia: string): string {
  return `${Number(dia.slice(8, 10))} de ${MESES[Number(dia.slice(5, 7)) - 1]}`;
}

const conta = (n: number, um: string, muitos: string) => `${inteiro.format(n)} ${n === 1 ? um : muitos}`;

const ICONE_DO_TITULO: Record<string, IconName> = {
  'Jogador constante': 'previsao',
  'Dia de glória': 'nivel',
  Sobrevivente: 'nivel',
  'Em grande subida': 'grafico',
  'Passo certo': 'previsao',
  'Em descanso': 'relogio',
};

function classeDoDia(d: DiaResumo, ultima: string): string {
  if (d.dia > ultima || d.xp === null) return 'vazio-dia';
  if (d.niveis >= 3) return 'l3';
  if (d.niveis > 0) return 'l1';
  return d.xp > 0 ? 'l0' : 'parado';
}

function textoDoDia(d: DiaResumo, ultima: string): string {
  if (d.dia > ultima) return `${dataLonga(d.dia)}: ainda por ler`;
  const partes = [d.xp === null ? 'sem leitura' : `${inteiro.format(d.xp)} XP`];
  if (d.niveis > 0) partes.push(conta(d.niveis, 'nível', 'níveis'));
  if (d.mortes > 0) partes.push(conta(d.mortes, 'morte', 'mortes'));
  return `${dataLonga(d.dia)}: ${partes.join(', ')}`;
}

/** Segunda = 0 … domingo = 6. */
const diaDaSemana = (dia: string) => (new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7;

/** O calendário: o ano em semanas (colunas), o mês como uma folha de calendário. */
function Calendario({ resumo }: { resumo: Resumo }) {
  const anual = resumo.periodo.length === 4;
  const inicio = diaDaSemana(resumo.dias[0].dia);
  const rotulos = anual
    ? MESES.map((mes, i) => {
        const n = resumo.dias.findIndex((d) => Number(d.dia.slice(5, 7)) === i + 1);
        return { nome: mes.slice(0, 3), coluna: Math.floor((n + inicio) / 7) + 1 };
      })
    : [];
  return (
    <div className={anual ? 'rc-cal ano' : 'rc-cal mes'}>
      {rotulos.map((r) => (
        <span key={r.nome} className="rc-mes" style={{ gridColumn: `${r.coluna} / span 4`, gridRow: 1 }}>
          {r.nome}
        </span>
      ))}
      {!anual &&
        ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((s, i) => (
          <span key={i} className="rc-mes centro" aria-hidden="true">
            {s}
          </span>
        ))}
      {resumo.dias.map((d, i) => {
        const n = i + inicio;
        const lugar: CSSProperties = anual
          ? { gridColumn: Math.floor(n / 7) + 1, gridRow: (n % 7) + 2 }
          : { gridColumn: (n % 7) + 1, gridRow: Math.floor(n / 7) + 2 };
        return (
          <span key={d.dia} className={`rc-dia ${classeDoDia(d, resumo.ultimaLeitura)}`} style={lugar} title={textoDoDia(d, resumo.ultimaLeitura)}>
            {!anual && <i>{Number(d.dia.slice(8, 10))}</i>}
            {d.mortes > 0 && <b className="rc-morte" />}
          </span>
        );
      })}
    </div>
  );
}

/** O cartão de um mês ou de um ano, ao jeito do «Ano no Tibia» do GuildStats. */
export function ResumoCartao({ player, resumo: r }: { player: PlayerMeta; resumo: Resumo }) {
  const anual = r.periodo.length === 4;
  const doPeriodo = anual ? 'do ano' : 'do mês';
  const niveis = `${r.niveisGanhos > 0 ? '+' : ''}${inteiro.format(r.niveisGanhos)}`;
  const minimo = r.mortesMinimo && r.mortes > 0 ? '≥ ' : '';
  // «0 mortes» de antes do registo era uma afirmação que os dados não dão.
  const mortes = r.mortesMinimo && r.mortes === 0 ? '—' : `${minimo}${inteiro.format(r.mortes)}`;

  const notas: string[] = [];
  if (r.dadosDesde) notas.push(`Há leituras desde ${dataLonga(r.dadosDesde)}: o que se fez antes não está contado.`);
  if (r.mortesMinimo) {
    notas.push(
      r.mortes > 0
        ? 'As mortes são o mínimo: até 22 de novembro só se veem as dos dias em que a XP desceu.'
        : 'Nenhum dia com a XP a descer; as mortes só têm registo completo desde 22 de novembro.'
    );
  }

  return (
    <article className="rc" style={{ '--rc-cor': player.accentColor } as CSSProperties} aria-label={`${player.name}, ${nomeDoPeriodo(r.periodo)}`}>
      <p className="rc-marca">TibiaVault</p>
      <p className="rc-sobre">{anual ? 'Ano no Tibia' : 'Mês no Tibia'}</p>
      <h2 className={anual ? 'rc-periodo' : 'rc-periodo longo'}>{nomeDoPeriodo(r.periodo)}</h2>
      <h3 className="rc-nome">{player.name}</h3>
      <p className="rc-sub">
        {player.vocation} · Celesta · Level {inteiro.format(r.nivelFinal)}
      </p>

      <div className="rc-caixa rc-titulo">
        <span className="rc-selo">
          <Icon name={ICONE_DO_TITULO[r.titulo.nome] ?? 'nivel'} size={30} />
        </span>
        <div>
          <p className="rc-rotulo">Título {doPeriodo}</p>
          <p className="rc-nome-titulo">{r.titulo.nome}</p>
          <p className="rc-frase">{r.titulo.frase}</p>
        </div>
      </div>

      <dl className="rc-numeros">
        <div className="rc-caixa verde">
          <dd>{niveis}</dd>
          <dt>{r.niveisGanhos === 1 ? 'nível ganho' : 'níveis ganhos'}</dt>
        </div>
        <div className="rc-caixa azul">
          <dd>{xpCurta(r.xpGanha)}</dd>
          <dt>XP ganha</dt>
        </div>
        <div className="rc-caixa vermelho">
          <dd>{mortes}</dd>
          <dt>{r.mortes === 1 ? 'morte' : 'mortes'}</dt>
        </div>
        <div className="rc-caixa verde">
          <dd>{inteiro.format(r.diasSemMorrer)}</dd>
          <dt>
            {r.diasSemMorrer === 1 ? 'dia' : 'dias'} {r.semMorrerCerto ? 'sem morrer' : 'sem morte conhecida'}
          </dt>
        </div>
      </dl>

      <div className="rc-calh">
        <p className="rc-rotulo">{anual ? 'O ano dia a dia' : 'O mês dia a dia'}</p>
        <span>Dias com level up: {r.diasComLevelUp}</span>
      </div>
      <Calendario resumo={r} />
      <p className="rc-legenda">
        <span><i className="rc-dia l0" /> XP</span>
        <span><i className="rc-dia l1" /> 1–2 níveis</span>
        <span><i className="rc-dia l3" /> 3 ou mais</span>
        <span><i className="rc-dia"><b className="rc-morte" /></i> morte</span>
      </p>

      <ul className="rc-chips">
        {r.melhorDia && (
          <li>
            Melhor dia: {dataLonga(r.melhorDia.dia)}, {xpCurta(r.melhorDia.xp)}
          </li>
        )}
        {r.marco && <li>Level {inteiro.format(r.marco)} alcançado</li>}
      </ul>

      {notas.length > 0 && <p className="rc-notas">{notas.join(' ')}</p>}
      <p className="rc-pe">Leituras até {dataLonga(r.ultimaLeitura)} · tibia.baverone.com</p>
    </article>
  );
}
