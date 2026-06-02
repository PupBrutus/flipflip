import {TF} from "./const";
import Tag from "./Tag";

export interface BeatGridEntry {
  time: number;   // Seconds (from rekordbox TEMPO Inizio)
  bpm: number;    // BPM at this point
  meter: string;  // Time signature e.g. "4/4"
  beat: number;   // Beat number within bar (1-4 for 4/4)
}

export default class Audio {
  id: number = 0;
  url: string;
  marked: boolean = false;
  tags: Array<Tag> = [];

  volume: number = 100;
  speed: number = 10;
  stopAtEnd: boolean = false;
  nextSceneAtEnd: boolean = false;
  tick: boolean = false;
  tickMode: string = TF.constant;
  tickDelay: number = 1000;
  tickMinDelay: number = 500;
  tickMaxDelay: number = 5000;
  tickSinRate: number = 100;
  tickBPMMulti: number = 0; // Power-of-2 exponent: 2^0 = 1x
  bpm: number = 0;

  thumb: string;
  name: string;
  artist: string;
  album: string;
  trackNum: number;
  duration: number;
  comment: string;
  playedCount: number = 0;
  beatGrid: BeatGridEntry[] = [];

  constructor(init?: Partial<Audio>) {
    Object.assign(this, init);
    if (this.tickMode == "at.constant") {
      this.tickMode = "tf.c";
    } else if (this.tickMode == "at.random") {
      this.tickMode = "tf.random";
    } else if (this.tickMode == "at.sin") {
      this.tickMode = "tf.sin";
    } else if (this.tickMode == "at.scene") {
      this.tickMode = "tf.scene";
    }

    // Migrate old tickBPMMulti format (-8..10) to new power-of-2 exponent format (-4..3)
    // Old positive (1-10): direct multiplier. Old negative/zero: fraction via 1/(-1*(v-2))
    if (this.tickBPMMulti > 3 || this.tickBPMMulti < -4) {
      let oldMulti: number;
      if (this.tickBPMMulti > 0) {
        oldMulti = this.tickBPMMulti; // was direct multiplier
      } else {
        oldMulti = 1 / (-1 * (this.tickBPMMulti - 2)); // was fraction
      }
      this.tickBPMMulti = Math.max(-4, Math.min(3, Math.round(Math.log2(oldMulti))));
    }
  }
}