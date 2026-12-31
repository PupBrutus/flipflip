import { TF } from "./const";
import Tag from "./Tag";
import {
  AUDIO_BPM_MULTI_KEYS,
  BPM_MULTI_DEFAULT,
  BPM_MULTI_FORMAT,
  migrateBPMMultis,
  normalizeOldAudioBPMMultis,
} from "./bpmMulti";

export default class Audio {
  id: number = 0;
  url: string = "";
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
  tickBPMMulti: number = BPM_MULTI_DEFAULT;
  // BPM multipliers are exponents (see common/bpmMulti.ts)
  bpmMultiFormat: number = BPM_MULTI_FORMAT;
  bpm: number = 0;

  thumb: string | null = null;
  name: string | null = null;
  artist: string | null = null;
  album: string | null = null;
  trackNum: number | null = null;
  duration: number | null = null;
  comment: string | null = null;
  playedCount: number = 0;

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
    normalizeOldAudioBPMMultis(
      this as unknown as Record<string, unknown>,
      init as Record<string, unknown> | undefined,
    );
    migrateBPMMultis(
      this as unknown as Record<string, unknown>,
      init as Record<string, unknown> | undefined,
      AUDIO_BPM_MULTI_KEYS,
    );
  }
}
