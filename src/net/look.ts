// What a ball somebody paints is made of, all by name: it is what the room hands round. Their colours: game/mine.ts; how the patterns are drawn: game/skin.ts.
export const FLAVOURS = ['Vainilla', 'Coco', 'Durazno', 'Mango', 'Limón', 'Pistache', 'Menta', 'Turquesa', 'Mora azul', 'Zarzamora', 'Uva', 'Chicle', 'Fresa', 'Coral', 'Cereza', 'Chocolate'] as const;
export type Flavour = (typeof FLAVOURS)[number];
/** By their number in the shader: none, and those of an ice cream: only that, no animals nor balls (user). They roll with it, under a face that stays put; still, they are as drawn here. Each goes on whole under the face or stops short of it by its own shape: never cut out round it (user: "se ve rara"). */
export const PATTERNS = ['plain', 'drip', 'swirl', 'sprinkles', 'halves', 'waffle', 'ripple', 'cookie', 'dipped', 'lolly', 'cane', 'splashed'] as const;
export type Pattern = (typeof PATTERNS)[number];
export interface Look { body: Flavour; cheek: Flavour; pattern: Pattern; second: Flavour }

/** In one line, as it is sent; and back: null = there is none, or a name isn't one of ours. */
export const spelt = ({ body, cheek, pattern, second }: Look): string => [body, cheek, pattern, second].join();
export function lookOf(x: unknown): Look | null {
  if (typeof x !== 'string') return null;
  const [body, cheek, pattern, second, ...more] = x.split(','), flavour = (n: string): n is Flavour => (FLAVOURS as readonly string[]).includes(n);
  return !more.length && flavour(body) && flavour(cheek) && flavour(second) && (PATTERNS as readonly string[]).includes(pattern) ? { body, cheek, pattern: pattern as Pattern, second } : null;
}
