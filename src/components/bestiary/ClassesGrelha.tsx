import { useMemo } from 'react';
import { contar, type Criatura, type Tem } from '../../domain/bestiary/bestiary';
import { ImagemCriatura } from './ImagemCriatura';

/** O ecrã de entrada do Bestiary: uma classe por quadro, com o que já se tem. */
export function ClassesGrelha({ catalogo, tem, abrir }: { catalogo: Criatura[]; tem: Tem; abrir: (classe: string) => void }) {
  const classes = useMemo(() => {
    const porClasse = new Map<string, Criatura[]>();
    for (const c of catalogo) porClasse.set(c.classe, [...(porClasse.get(c.classe) ?? []), c]);
    return [...porClasse].sort(([a], [b]) => a.localeCompare(b, 'en'));
  }, [catalogo]);
  return (
    <ul className="best-grelha">
      {classes.map(([nome, criaturas]) => {
        const n = contar(criaturas, tem);
        // A cara da classe: a criatura mais valiosa com imagem oficial.
        const cara = criaturas.filter((c) => c.img).sort((a, b) => b.pontos - a.pontos)[0] ?? criaturas[0];
        return (
          <li key={nome} className="best-quadro">
            <button type="button" onClick={() => abrir(nome)}>
              <h3>{nome}</h3>
              <span className="best-moldura">
                <ImagemCriatura c={cara} />
              </span>
              <span className="best-totais">
                <span>
                  Soul Cores{' '}
                  <b>
                    {n.cores}/{n.coresTotal}
                  </b>
                </span>
                <span>
                  Echo{' '}
                  <b>
                    {n.echo}/{n.echoTotal}
                  </b>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
