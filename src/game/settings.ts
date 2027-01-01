// What the player sets, kept in this browser, and its sheets of the panel, for the menu and the pause: Ajustes, and in it Controles.
import type { Level } from '../sim/rivals.ts';
import { cap, FLY, PAD, PODIUM, SCREEN, SHAKE, type Choice, type Panel, type Sheet } from './panel.ts';

const KEY = 'racer.settings';
/** Each with what it can be, the first being how it comes (but the rivals: `comes`). */
const ALL = {
  /** How good they are (user, 2027-01-01: so nobody gets frustrated). Among friends, those of whoever moves them: the host. */
  rivals: { text: 'Rivales', icon: PODIUM, can: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil', wild: 'Superdifícil' } satisfies Record<Level, string> },
  /** The camera's, at blows, turbos and falls. */
  shake: { text: 'Sacudidas', icon: SHAKE, can: { full: 'Normales', soft: 'Suaves', none: 'Ninguna' } },
  /** Where up on the stick takes it, flying: down as in a plane, or up. */
  flight: { text: 'Al volar, arriba', icon: FLY, can: { down: 'Baja', up: 'Sube' } },
  image: { text: 'Imagen', icon: SCREEN, can: { sharp: 'Nítida', light: 'Ligera' } },
};
type Name = keyof typeof ALL;
type Values = { [K in Name]: keyof (typeof ALL)[K]['can'] };
const NAMES = Object.keys(ALL) as Name[], can = (n: Name): Record<string, string> => ALL[n].can;

function saved(): Partial<Record<Name, string>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') ?? {};
  } catch {
    return {};
  }
}
const was = saved();
/** How each comes: the first; the rivals, hard, as they always were (user); on a phone, the light picture. */
const comes = (n: Name): string => (n === 'rivals' ? 'hard' : n === 'image' && matchMedia('(pointer: coarse)').matches ? 'light' : Object.keys(can(n))[0]);
export const settings = Object.fromEntries(NAMES.map((n) => [n, was[n]! in can(n) ? was[n] : comes(n)])) as Values;

/** What a hard blow shakes, and the s it is shown for on choosing how much (a real one is gone too soon to compare). */
export const BLOW = 0.5, SHOWN = 0.5;
const SHAKES = { full: 1, soft: 0.35, none: 0 };
export const shaken = (): number => SHAKES[settings.shake];
/** Pixels drawn for each of the page's. Light: under half as many. */
export const points = (): number => Math.min(devicePixelRatio, 1.5) * (settings.image === 'light' ? 0.66 : 1);

function turn(n: Name, by: number): void {
  const all = Object.keys(can(n));
  Object.assign(settings, { [n]: all[(all.indexOf(settings[n]) + by + all.length) % all.length] });
  localStorage.setItem(KEY, JSON.stringify(settings));
}
/** The rivals' level, on whatever starts a race (user: nobody would look for it in Ajustes). */
export const LEVEL = { value: { all: Object.values(can('rivals')), at: () => Object.keys(can('rivals')).indexOf(settings.rivals) }, sets: (by: number) => turn('rivals', by) };
const HOW = [['W A S D', 'Palanca', 'Rodar'], ['Espacio', 'A', 'Saltar'], ['E', 'X', 'Manita'], ['Q', 'B', 'Poder'], ['C', 'R3', 'Mirar atrás'], ['T', 'Select', 'Último punto'], ['R', 'Y', 'Reiniciar'], ['Esc', 'Start', 'Pausa']];
/** What each key does, or each button of the pad: those of whichever was used last. */
const controls = (back: () => void): Sheet => ({
  title: 'CONTROLES', choices: [], back,
  more: `<div class="how">${HOW.map(([keys, pad, does]) => `<p>${does}<span>${cap(keys, pad)}</span></p>`).join('')}</div>`,
});
/** Opens them in that panel, Controles under them (user: not in the pause, so it isn't so long); `back` = to what was there; `shake` = shows a hard blow's, on changing how much it shakes (user: "no sé cómo verlas"). */
export function adjust(panel: Panel, back: () => void, shake: () => void, at = 0): void {
  const values = NAMES.map((n): Choice => ({ text: ALL[n].text, icon: ALL[n].icon, value: { all: Object.values(can(n)), at: () => Object.keys(can(n)).indexOf(settings[n]) }, does: (by = 1) => (turn(n, by), n === 'shake' && shake()) }));
  panel.open({ title: 'AJUSTES', back, at, choices: [...values, { text: 'Controles', icon: PAD, does: () => panel.open(controls(() => adjust(panel, back, shake, values.length))) }] });
}
