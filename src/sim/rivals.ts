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
const BEND = 0.12; // at most, reached 150 m apart

export class Rivals {
  private bots: Bot[] = [];
  private rnd: () => number;
  constructor(rnd: () => number) {
    this.rnd = rnd;
    RIVALS.forEach((_, i) => this.bot(1 + i));
  }
  /** Whoever takes that place (`Ball.berth`). The player's own, the first, only among friends. */
  private bot(berth: number): Bot {
    const n = (berth || RIVALS.length) - 1;
    return (this.bots[berth] ??= Object.assign(new Bot(RIVALS[n].skill, this.rnd), { lane: ((n * 3) % 7) / 6 - 0.5 }));
  }
  /** Everyone's inputs: the player's first. `people` = whom they keep close to: among friends, a few rivals each. */
  inputs(race: Race, player: Input, people = [race.balls[0]]): Input[] {
    return race.balls.map((b, i) => {
      if (!i) return player;
      if (b.led) return NO_INPUT; // (moved elsewhere)
      const { s } = people[b.berth % people.length];
      b.pace = RIVALS[(b.berth || RIVALS.length) - 1].pace + Math.max(-BEND, Math.min(BEND, ((s - b.s) / 150) * BEND));
      return this.bot(b.berth).think(race, b);
    });
  }
}
