// What the rooms' server (room.ts, src/cloud/) and the pages (link.ts) say to each other, and the numbers both go by.
import type { Recipe } from '../sim/pieces.ts';
import type { Look } from './look.ts';

export const PATH = '/sala', SEATS = 8, LEAST = 2; // (fewer than that is not with friends)
export const START = 3600; // ms from the host's word to the start: the lights' three seconds and a bit
export const LETTERS = 'BCDFGHKLMNPRSTX', LONG = 4; // of a code: with no vowels it never spells a word, and none sounds like another one

/** Who is in the room, by seat: all of them, those who said "Listo", those in this race; who gives the start and moves the balls of whoever isn't in it; and which of the eight balls each seat is, the empty ones too: never two the same, and for one that is painted, the one kept out of the race for it: the most like it, if nobody is that one; how each painted one looks, null = it is one of the eight; and how many sections the course the host made has, 0 = by luck. */
export interface Who { people: number[]; set: number[]; racing: number[]; host: number; skins: number[]; looks: (Look | null)[]; own: number }
/** At PATH: whether rooms can be made there, and which version of the game it goes with. */
export interface Door { rooms: boolean; version: string }
/** To make a room (POST at PATH), and what comes back: its code, or why not: the password, too many tries, too many rooms (`most`), no races left today, another version of the game. */
export interface Wants { key: string; version: string; seed: number }
export type Made = { code: string } | { no: 'key' | 'wait' | 'spent' | 'version' } | { no: 'rooms'; most: number };
/** What the server says; and each page. `said` goes through as it is. */
export type Tells =
  | { kind: 'hello'; code: string; seat: number; delay: number }
  | { kind: 'no'; why: 'full' | 'none' | 'version' }
  | { kind: 'pong'; sent: number; now: number }
  | ({ kind: 'who' } & Who)
  | { kind: 'delay'; ms: number }
  | { kind: 'course'; round: number; which: number | Recipe } // (its seed, or the one the host made; to load it, on the ramp: all who are in the room)
  | { kind: 'near' } // (everybody has: into the clouds)
  | { kind: 'back' } // (to the room)
  | { kind: 'spent' } // (no more races today)
  | { kind: 'closed' } // (nobody was using it)
  | { kind: 'go'; round: number; at: number }
  | { kind: 'balls'; round: number; said: unknown[] };
export type Asks =
  | { kind: 'ping'; sent: number }
  | { kind: 'skin'; skin: number; look?: string } // (`look` = it is painted, so (look.ts, `spelt`), and `skin` the most like it)
  | { kind: 'set'; on: boolean }
  | { kind: 'own'; recipe: Recipe | null } // (these three, only the host: the course they made, or by luck again)
  | { kind: 'begin' }
  | { kind: 'back' }
  | { kind: 'near' } // (the course is all but loaded)
  | { kind: 'ready' } // (on its place at the start)
  | { kind: 'delay'; ms: number }
  | { kind: 'balls'; round: number; said: unknown[] };
