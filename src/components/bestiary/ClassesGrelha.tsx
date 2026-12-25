import { contar, type Criatura, type Tem } from '../../domain/bestiary/bestiary';

const PERGAMINHOS = import.meta.glob<string>('../../assets/tibia-ui/classes/*.png', { eager: true, query: '?url', import: 'default' });
const pergaminho = (classe: string) => PERGAMINHOS[`../../assets/tibia-ui/classes/${classe.toLowerCase().replace(/\s+/g, '_')}.png`];

export interface Classe {
  nome: string;
  criaturas: Criatura[];
}

/** O ecrã de entrada do Bestiary: o pergaminho de cada classe e o que já se tem dela. */
export function ClassesGrelha({ classes, tem, abrir }: { classes: Classe[]; tem: Tem; abrir: (classe: string) => void }) {
  return (
    <ul className="best-grelha">
      {classes.map(({ nome, criaturas }) => {
        const n = contar(criaturas, tem);
        return (
          <li key={nome} className="best-quadro">
            <button type="button" onClick={() => abrir(nome)}>
              <h3>{nome}</h3>
              <span className="best-moldura">
                <img src={pergaminho(nome)} alt="" width={64} height={64} />
              </span>
              <span className="best-linha">
                Cores: {n.cores}/{n.coresTotal}
              </span>
              <span className="best-linha">
                Echo: {n.echo}/{n.echoTotal}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
