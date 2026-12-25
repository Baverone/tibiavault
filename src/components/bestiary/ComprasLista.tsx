import { useState } from 'react';
import { chaveDe, type Compras, type Criatura } from '../../domain/bestiary/bestiary';
import { ImagemCriatura } from './ImagemCriatura';
import type { Lado } from './lado';

interface Props {
  compras: Compras;
  este: Lado;
  outro: Lado;
  catalogo: Criatura[];
}

/**
 * As Soul Cores que faltam ao personagem escolhido: primeiro as que faltam aos
 * dois, depois as que só lhe faltam a ele. Um visto tira a linha da lista; o
 * «Desfazer» é para o clique enganado.
 */
export function ComprasLista({ compras, este, outro, catalogo }: Props) {
  const [ultimo, setUltimo] = useState<{ c: Criatura; lado: Lado; tem: boolean } | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);

  function marcar(c: Criatura, lado: Lado, tem: boolean) {
    lado.marcar('core', chaveDe(c, 'core'), tem);
    setUltimo({ c, lado, tem });
  }

  async function copiar(core: string) {
    try {
      await navigator.clipboard.writeText(core);
      setCopiado(core);
    } catch {
      setCopiado(null);
    }
  }

  const grupo = (titulo: string, nota: string, linhas: Criatura[]) => (
    <section className="best-grupo">
      <h3>
        {titulo} <b>{linhas.length}</b>
      </h3>
      <p>{nota}</p>
      <ul>
        {linhas.map((c) => (
          <li key={c.core}>
            <ImagemCriatura c={c} />
            <span className="best-item">
              <button type="button" title="Copiar o nome para procurar no Market" onClick={() => void copiar(c.core)}>
                {c.core}
              </button>
              <small>
                {c.classe} · {c.nivel}
                {copiado === c.core && ' · copiado ✓'}
              </small>
            </span>
            <span className="best-tenho">
              {[este, outro].map((lado) => (
                <label key={lado.player.id} style={{ '--cor': lado.player.accentColor } as React.CSSProperties}>
                  <input
                    type="checkbox"
                    checked={lado.tem(c, 'core')}
                    aria-label={`${lado.player.name} já tem ${c.core}`}
                    onChange={(e) => marcar(c, lado, e.target.checked)}
                  />
                  {lado.player.name.split(' ')[0]}
                </label>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );

  // A criatura pode ter saído do filtro entretanto; o nome vem do catálogo.
  const desfazer = ultimo && catalogo.includes(ultimo.c) ? ultimo : null;
  return (
    <>
      {desfazer && (
        <p className="best-desfazer" role="status">
          {desfazer.c.core}: {desfazer.tem ? 'marcada' : 'desmarcada'} no {desfazer.lado.player.name}.{' '}
          <button
            type="button"
            className="best-botao"
            onClick={() => {
              const lado = desfazer.lado.player.id === este.player.id ? este : outro;
              lado.marcar('core', chaveDe(desfazer.c, 'core'), !desfazer.tem);
              setUltimo(null);
            }}
          >
            Desfazer
          </button>
        </p>
      )}
      {grupo('Faltam aos dois', 'As melhores compras: indo os dois juntos ao Soulpit, uma core serve a ambos.', compras.aosDois)}
      {grupo(`Só faltam ao ${este.player.name}`, `O ${outro.player.name} já tem estas.`, compras.soAEste)}
    </>
  );
}
