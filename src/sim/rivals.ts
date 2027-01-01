// The computer's racers: a Bot each, and a pace that bends a little toward the player so the race stays close.
import { Bot } from './bot.ts';
import { NO_INPUT, type Input, type Race } from './race.ts';

// all of them good, a hair apart: it has to be a contest
export const RIVALS = [
  { name: 'Chipote', skill: 0.97, pace: 1.02 },
  { name: 'Buñuelo', skill: 0.95, pace: 1.01 },
  { name: 'Moño', skill: 0.94, pace: 1.01 },
  { name: 'Tamal', skill: 0.92, pace: 1.0 },
  { name: 'Canuto', skill: 0.91, pace: 1.0 },
  { name: 'Bodoque', skill: 0.9, pace: 0.99 },
  { name: 'Pelusa', skill: 0.88, pace: 0.99 },
];
/** How good they are: × their skill; what their pace gains; and what it bends at most, reached 150 m apart: waiting for whoever is behind, catching up with whoever is ahead. */
export const LEVELS = {
  easy: { skill: 0.45, pace: -0.13, waits: 0.18, chases: 0.03 },
  normal: { skill: 0.78, pace: -0.06, waits: 0.15, chases: 0.08 },
  hard: { skill: 1, pace: 0, waits: 0.12, chases: 0.12 },
  wild: { skill: 1.04, pace: 0.05, waits: 0.04, chases: 0.15 },
};
export type Level = keyof typeof LEVELS;

export class Rivals {
  private bots: Bot[] = [];
  private rnd: () => number;
  private level: () => Level;
  /** `level` is asked at every step: changed in the pause, it is so from there on. */
  constructor(rnd: () => number, level: () => Level = () => 'hard') {
    this.rnd = rnd;
    this.level = level;
    RIVALS.forEach((_, i) => this.bot(1 + i));
  }
  /** Whoever takes that place (`Ball.berth`). The player's own, the first, only among friends. */
  private bot(berth: number): Bot {
    const n = (berth || RIVALS.length) - 1;
    return (this.bots[berth] ??= Object.assign(new Bot(RIVALS[n].skill, this.rnd), { lane: ((n * 3) % 7) / 6 - 0.5 }));
  }
  /** Everyone's inputs: the player's first. `people` = whom they keep close to: among friends, a few rivals each. */
  inputs(race: Race, player: Input, people = [race.balls[0]]): Input[] {
    const level = LEVELS[this.level()];
    return race.balls.map((b, i) => {
      if (!i) return player;
      if (b.led) return NO_INPUT; // (moved elsewhere)
      const { s } = people[b.berth % people.length];
      const { skill, pace } = RIVALS[(b.berth || RIVALS.length) - 1], apart = Math.max(-1, Math.min(1, (s - b.s) / 150)), bot = this.bot(b.berth);
      b.pace = pace + level.pace + apart * (apart < 0 ? level.waits : level.chases);
      bot.skill = skill * level.skill;
      return bot.think(race, b);
    });
  }
}
