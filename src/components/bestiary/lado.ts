import type { PlayerMeta } from '../../constants/players';
import type { Marca, Tem } from '../../domain/bestiary/bestiary';

/** Um personagem na página do Bestiary: o que tem, e como lhe pôr um visto. */
export interface Lado {
  player: PlayerMeta;
  tem: Tem;
  marcar: (marca: Marca, chave: string, tem: boolean) => void;
}
