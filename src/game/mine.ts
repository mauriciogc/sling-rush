// Your own ball: what it is painted with, kept in this browser, and the sheet of the panel it is painted in.
import type { Choice, Panel, Sheet } from './panel.ts';
import { FLAVOURS as NAMES, type Flavour, type Look, type Pattern } from '../net/look.ts';
import { dyed, type Skin, SKINS } from './skin.ts';

const KEY = 'racer.mine';
const own = (base: number, shade: number): Pick<Skin, 'base' | 'shade' | 'glint'> => ({ base, shade, glint: dyed(base).glint });
/** Flavours, each with its shade: the eight's, and eight more. None so dark that the eyes would be lost on it. */
const FLAVOURS: Record<Flavour, Pick<Skin, 'base' | 'shade' | 'glint'>> = {
  Vainilla: SKINS[0], Coco: own(0xeef1fb, 0xb3bfe0), Durazno: own(0xffc3a0, 0xe08a72), Mango: SKINS[2], Limón: SKINS[3], Pistache: own(0xbfe07a, 0x82ab45), Menta: SKINS[4], Turquesa: own(0x3fd0d8, 0x1f93ad),
  'Mora azul': SKINS[5], Zarzamora: own(0x7d74e8, 0x5147b4), Uva: SKINS[6], Chicle: SKINS[7], Fresa: SKINS[1], Coral: own(0xff7466, 0xcf4257), Cereza: own(0xe8446e, 0xa82458), Chocolate: own(0xa86a4a, 0x74402f),
};
const DRAWN: Record<Pattern, string> = { plain: 'Liso', drip: 'Chorreado', swirl: 'Remolino', sprinkles: 'Chispas', halves: 'Mitades', waffle: 'Barquillo', ripple: 'Vetas', cookie: 'Galleta', dipped: 'Bañado', lolly: 'Paleta', cane: 'Bastón', splashed: 'Salpicado' };
/** `on` = it is the one you are. */
export interface Mine extends Look { on: boolean }

/** As it was saved; until then, as in the user's picture. */
export function mine(): Mine {
  let was: Partial<Mine> = {};
  try {
    was = JSON.parse(localStorage.getItem(KEY) ?? '') ?? {};
  } catch { /* none yet */ }
  const flavour = (x: Flavour | undefined, or: Flavour) => (NAMES.includes(x!) ? x! : or);
  return { body: flavour(was.body, 'Fresa'), cheek: flavour(was.cheek, 'Coral'), pattern: Object.hasOwn(DRAWN, was.pattern ?? '') ? was.pattern! : 'drip', second: flavour(was.second, 'Vainilla'), on: was.on === true };
}
export const keeps = (m: Mine): void => localStorage.setItem(KEY, JSON.stringify(m));
export function dressed({ body, cheek, pattern, second }: Look): Skin {
  const { base, shade, glint } = FLAVOURS[body], over = FLAVOURS[second];
  return { base, shade, glint, cheek: FLAVOURS[cheek].base, pattern, second: over.base, under: over.shade, name: pattern === 'plain' || second === body ? body : `${body} con ${second}` };
}

const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
/** Each row's drawing, in the colour it is at (user's picture, dev/docs/estilo-la-tuya.png): menu.ts sets --body, --cheek and --second. */
const DRAWINGS = {
  body: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="var(--body)"/><ellipse cx="22" cy="19" rx="8" ry="4.5" transform="rotate(-38 22 19)" fill="#fffaf0"/></svg>',
  cheek: '<svg viewBox="0 0 64 64"><g fill="var(--cheek)"><ellipse cx="17" cy="34" rx="14" ry="10" transform="rotate(-14 17 34)"/><ellipse cx="47" cy="34" rx="14" ry="10" transform="rotate(14 47 34)"/></g></svg>',
  pattern: '<svg viewBox="0 0 64 64"><path d="M6 24Q6 10 20 10H44Q58 10 58 24V33a5 5 0 0 1-10 0V30q0-4-3.5-4T41 30V52a6 6 0 0 1-12 0V34q0-4-3.5-4T22 34v6a5 5 0 0 1-10 0V31q0-3-3-3t-3-4z"/></svg>',
  second: '<svg viewBox="0 0 64 64"><path d="M32 5Q52 29 52 41a20 20 0 0 1-40 0Q12 29 32 5z" fill="var(--second)"/></svg>',
};
type Part = keyof typeof DRAWINGS;

/** Opens it in that panel; what is changed is changed in `m`, there and then. */
export function paints(panel: Panel, m: Mine, { changes, back, keep }: { changes: () => void; back: () => void; keep: () => void }): void {
  const row = <T extends string>(what: Part, text: string, all: readonly T[], shown: string[], at: () => T, set: (x: T) => void, off?: string): Choice => ({
    text, icon: DRAWINGS[what], off, value: { all: shown, at: () => all.indexOf(at()) },
    does: (by = 1) => (set(all[(all.indexOf(at()) + by + all.length) % all.length]), changes()),
  });
  const flavours = NAMES.map((x) => `<u style="background: ${hex(FLAVOURS[x].base)}"></u>${x}`), patterns = Object.keys(DRAWN) as Pattern[];
  const sheet = (): Sheet => ({
    title: 'LA TUYA', kind: 'mine', back, keep: { text: 'Guardar', does: keep },
    choices: [
      row('body', 'Cuerpo', NAMES, flavours, () => m.body, (x) => (m.body = x)),
      row('cheek', 'Cachetes', NAMES, flavours, () => m.cheek, (x) => (m.cheek = x)),
      row('pattern', 'Dibujo', patterns, patterns.map((x) => DRAWN[x]), () => m.pattern, (x) => {
        const was = m.pattern;
        m.pattern = x;
        if ((was === 'plain') !== (x === 'plain')) panel.renew(sheet()); // (plain, there is no second colour)
      }),
      row('second', 'Segundo color', NAMES, flavours, () => m.second, (x) => (m.second = x), m.pattern === 'plain' ? 'Sin dibujo no se usa' : undefined),
    ],
  });
  panel.open(sheet());
}
