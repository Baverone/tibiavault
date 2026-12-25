import { useState } from 'react';
import type { Criatura } from '../../domain/bestiary/bestiary';

function fontes(c: Criatura): string[] {
  const out: string[] = [];
  if (c.img) out.push(`https://static.tibia.com/images/library/${c.img}.gif`);
  if (c.look) {
    const [id, head, body, legs, feet, addons] = c.look;
    out.push(`https://outfit-images.ots.me/latest/outfit.php?id=${id}&head=${head}&body=${body}&legs=${legs}&feet=${feet}&addons=${addons}`);
  }
  return out;
}

/** A imagem oficial; se falhar, o outfit; se não houver nenhuma, a inicial. */
export function ImagemCriatura({ c }: { c: Criatura }) {
  const [falhas, setFalhas] = useState(0);
  const src = fontes(c)[falhas];
  if (!src) {
    return (
      <span className="best-inicial" aria-hidden="true">
        {c.nome[0]}
      </span>
    );
  }
  return (
    <img
      key={src}
      src={src}
      alt=""
      width={64}
      height={64}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFalhas((n) => n + 1)}
    />
  );
}
