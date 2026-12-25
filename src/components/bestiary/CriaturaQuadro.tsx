import { estrelas, raridade, temEcho, type Criatura, type Marca } from '../../domain/bestiary/bestiary';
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

/** Uma criatura, com a Soul Core no canto esquerdo e o Echo Warden no direito. */
export function CriaturaQuadro({ c, core, echo, outroCore, outroEcho, outroNome, outroCor, marcar }: Props) {
  const canto = (marca: Marca, rotulo: string, tem: boolean, outroTem: boolean) => (
    <span className={`best-canto ${marca}`}>
      <label title={outroTem ? `${rotulo} · o ${outroNome} já tem` : rotulo}>
        <input
          type="checkbox"
          checked={tem}
          aria-label={`${rotulo}: ${c.nome}${outroTem ? ` (o ${outroNome} já tem)` : ''}`}
          onChange={(e) => marcar(marca, e.target.checked)}
        />
        <i className={`best-visto ${marca}${tem ? ' on' : ''}`} aria-hidden="true" />
      </label>
      {outroTem && <i className="best-ponto" style={{ background: outroCor }} aria-hidden="true" />}
    </span>
  );
  const n = estrelas(c.nivel);
  return (
    <li className={`best-quadro${core && (echo || !temEcho(c)) ? ' completo' : ''}`}>
      <h3 title={c.nome}>{c.nome}</h3>
      <div className="best-moldura">
        {canto('core', 'Soul Core', core, outroCore)}
        <ImagemCriatura c={c} />
        {temEcho(c) && canto('echo', 'Echo Warden', echo, outroEcho)}
      </div>
      <div className="best-pe">
        <span title={`Dificuldade: ${c.nivel}`}>
          <span className="best-estrelas" aria-hidden="true">
            {'★'.repeat(n)}
            <i>{'★'.repeat(5 - n)}</i>
          </span>
          <span className="best-sr">{c.nivel}</span>
        </span>
        <span title={`Ocorrência: ${c.ocorrencia}`}>
          <span className="best-raridade" aria-hidden="true">
            {'◆'.repeat(raridade(c.ocorrencia))}
            <i>{'◆'.repeat(4 - raridade(c.ocorrencia))}</i>
          </span>
          <span className="best-sr">{c.ocorrencia}</span>
        </span>
      </div>
    </li>
  );
}
