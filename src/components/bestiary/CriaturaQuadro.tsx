import { temEcho, type Criatura, type Marca } from '../../domain/bestiary/bestiary';
import { ImagemCriatura } from './ImagemCriatura';

interface Props {
  c: Criatura;
  core: boolean;
  echo: boolean;
  outroCore: boolean;
  outroEcho: boolean;
  outroNome: string;
  outroCor: string;
  marcar: (marca: Marca, tem: boolean) => void;
}

/**
 * Uma criatura como no jogo: o triângulo da Soul Core no canto esquerdo da
 * moldura e o do Echo Warden no direito, apagados até se carregar neles.
 */
export function CriaturaQuadro({ c, core, echo, outroCore, outroEcho, outroNome, outroCor, marcar }: Props) {
  const canto = (marca: Marca, rotulo: string, tem: boolean, outroTem: boolean) => {
    const estado = `${rotulo}: ${tem ? 'já tens' : 'falta'}${outroTem ? ` · o ${outroNome} já tem` : ''}`;
    return (
      <label className={`best-canto ${marca}`} title={estado}>
        <input
          type="checkbox"
          checked={tem}
          aria-label={`${rotulo}: ${c.nome}${outroTem ? ` (o ${outroNome} já tem)` : ''}`}
          onChange={(e) => marcar(marca, e.target.checked)}
        />
        <i className={`best-visto ${marca}`} aria-hidden="true" />
        {outroTem && <i className="best-ponto" style={{ background: outroCor }} aria-hidden="true" />}
      </label>
    );
  };
  const total = temEcho(c) ? 2 : 1;
  const feitos = Number(core) + Number(echo && temEcho(c));
  return (
    <li className="best-quadro">
      <h3 title={`${c.nome} · ${c.nivel} · ${c.ocorrencia}`}>{c.nome}</h3>
      <div className="best-moldura">
        <ImagemCriatura c={c} />
        {canto('core', 'Soul Core', core, outroCore)}
        {temEcho(c) && canto('echo', 'Echo Warden', echo, outroEcho)}
      </div>
      {feitos === total ? <i className="best-feito" role="img" aria-label="Completa" /> : <span className="best-linha">{`${feitos} / ${total}`}</span>}
    </li>
  );
}
