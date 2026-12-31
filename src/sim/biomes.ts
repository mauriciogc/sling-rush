// The biomes and their sections: how each is drawn is in land.ts; what may join them, in pieces.ts.
import { FORTRESS } from './well.ts';

export const BIOME = {
  Velocidad: ['Salida', 'Eses', 'Rampa', 'Vuelta en U', 'Hueco', 'Doble hélice', 'Sacacorchos', 'Tubo por fuera', 'Tubo', 'Espiral', 'Aspas', 'Media luna', 'Vuelo de arcos', 'Flechas', 'Ventiladores', 'Caracol', 'Los Cables', 'Final'],
  Fortaleza: FORTRESS,
  Pradera: ['Botadores', 'Balanza', 'Rodillo', 'Cruce', 'Hongos', 'La estampida', 'Lomas', 'Aspas altas', 'La Ladera'],
  'Los Rápidos': ['Río bravo', 'Torrente', 'El Delta'],
  'Las Alturas': ['Salto al vacío', 'Vuelo libre', 'La Tormenta', 'La Alfombra'],
};
export type Biome = keyof typeof BIOME;
export const biomeOf = (section: string): Biome => (Object.keys(BIOME) as Biome[]).find((b) => BIOME[b].includes(section))!;
