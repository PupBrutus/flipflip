import {
  BPM_MULTI_DEFAULT,
  BPM_MULTI_FORMAT,
  migrateBPMMultis,
  normalizeOldestSceneBPMMultis,
  SCENE_BPM_MULTI_KEYS,
} from "./bpmMulti";
import {
  BT,
  EA,
  GO,
  HTF,
  IF,
  IT,
  OF,
  OT,
  SC,
  SL,
  SOF,
  STF,
  TF,
  VO,
  VTF,
  WC,
  WF,
} from "./const";
import Overlay from "./Overlay";
import LibrarySource from "./LibrarySource";
import Audio from "./Audio";
import { AudioMapping } from "./audioMapping";
import { SceneBase } from "./SceneBase";

interface SceneSettingsI extends SceneBase {
  // migration only
  overlaySceneID: number;
  overlaySceneOpacity: number;
  gridView: boolean;
  grid: Array<Array<number>>;
  rotatePortrait: boolean;
}

interface RemoteSettingsI {
  [key: string]: string | Array<string> | boolean;
  tumblrKeys: Array<string>;
  tumblrSecrets: Array<string>;

  tumblrKey: string;
  tumblrSecret: string;
  tumblrOAuthToken: string;
  tumblrOAuthTokenSecret: string;
  silenceTumblrAlert: boolean;

  hydrusProtocol: string;
  hydrusDomain: string;
  hydrusPort: string;
  hydrusAPIKey: string;

  piwigoProtocol: string;
  piwigoHost: string;
  piwigoUsername: string;
  piwigoPassword: string;
}

interface CacheSettingsI {
  [key: string]: string | number | boolean;
  enabled: boolean;
  directory: string;
  maxSize: number;
}

interface DisplaySettingsI {
  [key: string]: number | boolean | Array<string>;
  alwaysOnTop: boolean;
  showMenu: boolean;
  fullScreen: boolean;
  clickToProgress: boolean;
  clickToProgressWhilePlaying: boolean;
  startImmediately: boolean;
  easingControls: boolean;
  audioAlert: boolean;
  cloneGridVideoElements: boolean;

  minImageSize: number;
  minVideoSize: number;
  maxInMemory: number;
  maxInHistory: number;
  maxLoadingAtOnce: number;

  ignoredTags: Array<string>;

  hydrusRenderAtScreenSize: boolean;
}

interface GeneralSettingsI {
  [key: string]: number | boolean | string;

  prioritizePerformance: boolean;
  portableMode: boolean;
  disableLocalSave: boolean;
  confirmSceneDeletion: boolean;
  confirmBlacklist: boolean;
  confirmFileDeletion: boolean;
  autoBackup: boolean;
  autoBackupDays: number;
  autoCleanBackup: boolean;
  autoCleanBackupDays: number;
  autoCleanBackupWeeks: number;
  autoCleanBackupMonths: number;
  cleanRetain: number;
  watermark: boolean;
  watermarkGrid: boolean;
  watermarkCorner: string;
  watermarkText: string;
  watermarkFontFamily: string;
  watermarkFontSize: number;
  watermarkColor: string;

  linkEnabled: boolean;
  linkQuantum: number;
  linkLeadMs: number;

  fosforaEnabled: boolean;
  fosforaPort: number;
  fosforaAllowFrom: string;
  fosforaClock: boolean;
  fosforaLeadMs: number;
  fosforaQuantum: number;
  fosforaFollowBar: boolean;
}

export class SceneSettings implements SceneSettingsI {
  [key: string]: string | number | boolean | Array<any>;

  sources: Array<LibrarySource> = [];
  timingFunction = TF.constant;
  timingConstant = 1000;
  timingMin = 200;
  timingMax = 1200;
  timingSinRate = 100;
  timingBPMMulti = BPM_MULTI_DEFAULT;
  // BPM multipliers are exponents (see common/bpmMulti.ts)
  bpmMultiFormat = BPM_MULTI_FORMAT;
  // Fosfora interlink: also change the image on a kick, onset, beat, beat 1
  // or drop ("" = off).
  fosforaTrigger = "";
  fosforaTriggerThreshold = 0.5;
  fosforaTriggerMinMs = 250;
  backForth = false;
  backForthTF = TF.constant;
  backForthConstant = 1000;
  backForthMin = 200;
  backForthMax = 1200;
  backForthSinRate = 100;
  backForthBPMMulti = BPM_MULTI_DEFAULT;
  imageTypeFilter = IF.any;
  imageOrientation = OT.original;
  videoOrientation = OT.original;
  weightFunction = WF.sources;
  sourceOrderFunction = SOF.random;
  orderFunction = OF.random;
  forceAll = false;
  forceAllSource = false;
  fullSource = false;
  regenerate = true;

  zoom = false;
  zoomStart = 1;
  zoomStartMax = 1;
  zoomStartMin = 0.5;
  zoomEnd = 2;
  zoomEndMax = 2;
  zoomEndMin = 1.5;
  zoomRandom = false;
  horizTransType = HTF.none;
  horizTransLevel = 10;
  horizTransLevelMax = 10;
  horizTransLevelMin = 5;
  horizTransRandom = false;
  vertTransType = VTF.none;
  vertTransLevel = 10;
  vertTransLevelMax = 10;
  vertTransLevelMin = 5;
  vertTransRandom = false;
  transTF = TF.constant;
  transDuration = 5000;
  transDurationMin = 1000;
  transDurationMax = 7000;
  transSinRate = 100;
  transBPMMulti = BPM_MULTI_DEFAULT;
  transEase = EA.linear;
  transExp = 6;
  transAmp = 20;
  transPer = 6;
  transOv = 3;
  crossFade = false;
  crossFadeAudio = false;
  fadeTF = TF.constant;
  fadeDuration = 500;
  fadeDurationMin = 100;
  fadeDurationMax = 700;
  fadeSinRate = 100;
  fadeBPMMulti = BPM_MULTI_DEFAULT;
  fadeEase = EA.linear;
  fadeExp = 6;
  fadeAmp = 20;
  fadePer = 6;
  fadeOv = 3;
  slide = false;
  slideTF = TF.constant;
  slideType = STF.left;
  slideDistance = 100;
  slideDuration = 500;
  slideDurationMin = 100;
  slideDurationMax = 700;
  slideSinRate = 100;
  slideBPMMulti = BPM_MULTI_DEFAULT;
  slideEase = EA.linear;
  slideExp = 6;
  slideAmp = 20;
  slidePer = 6;
  slideOv = 3;
  fadeInOut = false;
  fadeIOPulse = false;
  fadeIOTF = TF.constant;
  fadeIODuration = 2000;
  fadeIODurationMin = 2000;
  fadeIODurationMax = 5000;
  fadeIOSinRate = 100;
  fadeIOBPMMulti = BPM_MULTI_DEFAULT;
  fadeIODelayTF = TF.constant;
  fadeIODelay = 2000;
  fadeIODelayMin = 2000;
  fadeIODelayMax = 5000;
  fadeIODelaySinRate = 100;
  fadeIODelayBPMMulti = BPM_MULTI_DEFAULT;
  fadeIOStartOpacity = 100;
  fadeIOStartEase = EA.linear;
  fadeIOStartExp = 6;
  fadeIOStartAmp = 20;
  fadeIOStartPer = 6;
  fadeIOStartOv = 3;
  fadeIOEndOpacity = 0;
  fadeIOEndEase = EA.linear;
  fadeIOEndExp = 6;
  fadeIOEndAmp = 20;
  fadeIOEndPer = 6;
  fadeIOEndOv = 3;
  panning = false;
  panTF = TF.constant;
  panDuration = 2000;
  panDurationMin = 2000;
  panDurationMax = 5000;
  panSinRate = 100;
  panBPMMulti = BPM_MULTI_DEFAULT;
  panHorizTransType = HTF.none;
  panHorizTransImg = false;
  panHorizTransLevel = 10;
  panHorizTransLevelMax = 10;
  panHorizTransLevelMin = 5;
  panHorizTransRandom = false;
  panVertTransType = VTF.none;
  panVertTransImg = false;
  panVertTransLevel = 10;
  panVertTransLevelMax = 10;
  panVertTransLevelMin = 5;
  panVertTransRandom = false;
  panStartEase = EA.linear;
  panStartExp = 6;
  panStartAmp = 20;
  panStartPer = 6;
  panStartOv = 3;
  panEndEase = EA.linear;
  panEndExp = 6;
  panEndAmp = 20;
  panEndPer = 6;
  panEndOv = 3;

  imageType = IT.fitBestNoClip;
  backgroundType = BT.blur;
  backgroundColor = "#000000";
  backgroundColorSet: Array<string> = [];
  backgroundBlur = 8;
  gifOption = GO.none;
  gifTimingConstant = 3000;
  gifTimingMin = 1000;
  gifTimingMax = 3000;
  videoOption = VO.none;
  videoTimingConstant = 3000;
  videoTimingFunction = TF.constant;
  videoBPMMulti = -2;
  videoTimingMin = 1000;
  videoTimingMax = 3000;
  randomVideoStart = false;
  continueVideo = false;
  playVideoClips = true;
  skipVideoStart = 0;
  skipVideoEnd = 0;
  videoVolume = 0;
  videoSpeed = 10;
  videoRandomSpeed = false;
  videoSpeedMin = 5;
  videoSpeedMax = 20;
  videoSkip = 10;
  generatorMax = 100;
  overlayEnabled: boolean = false;
  overlays: Array<Overlay> = [];
  nextSceneID = 0;
  nextSceneTime = 900000;
  nextSceneAllImages = false;
  persistAudio = false;
  persistText = false;
  nextSceneRandoms: Array<number> = [];

  audioMappings: Array<AudioMapping> = [];

  strobe = false;
  strobePulse = false;
  strobeLayer = SL.top;
  strobeOpacity = 1;
  strobeTF = TF.constant;
  strobeTime = 200;
  strobeTimeMin = 100;
  strobeTimeMax = 300;
  strobeSinRate = 100;
  strobeBPMMulti = BPM_MULTI_DEFAULT;
  strobeDelayTF = TF.constant;
  strobeDelay = 200;
  strobeDelayMin = 100;
  strobeDelayMax = 300;
  strobeDelaySinRate = 100;
  strobeDelayBPMMulti = BPM_MULTI_DEFAULT;
  strobeColorType = SC.color;
  strobeColor = "#FFFFFF";
  strobeColorSet: Array<string> = [];
  strobeEase = EA.linear;
  strobeExp = 6;
  strobeAmp = 20;
  strobePer = 6;
  strobeOv = 3;

  // migration only
  overlaySceneID = 0;
  overlaySceneOpacity = 0.5;
  gridView = false;
  grid: Array<Array<number>> = [[]];
  audios: Array<Audio> = [];
  rotatePortrait = false;
}

export class RemoteSettings implements RemoteSettingsI {
  [key: string]: string | Array<string> | boolean;

  tumblrKeys = [
    "BaQquvlxQeRhKRyViknF98vseIdcBEyDrzJBpHxvAiMPHCKR2l",
    "G4iZd6FBiyDxHVUpNqtOTDu4woWzfp8WuH3tTrT3MC16GTmNzq",
    "y5uUQJYTCp15Nj3P80cLmNFqwSr1mxIhm3C4PCsGAfReydkF9m",
    "IZiOt6PYazf4g0sYWVfpfebMITRFWmtlKq2UKe6l0RsqKHPgui",
    "ATtwOUlruyVl8bEiHTnYcRpByEAzov2LtLEWOfDLqhPRZFmT4X",
  ];
  tumblrSecrets = [
    "XWVCo7t0GMGkOAd9wsxMMkKPhQbl3RqauGzQtnzAnmHCJ7WdSn",
    "RmoWUh844NqVdw7btWI6EYldJ91KhwJyfCKPtAIcuVokFtRYgS",
    "xiEV5sJISJAwegJHTTLWtxnmFUkowxgMk2gOq4mc20VNLM2TpJ",
    "Iw3yKgjfMvrKPNCcqdUyRuxCkYWYyRlrMdFUojRHVkSSADOKCT",
    "cMM7xqJV1roUudEdBiZeOqv3n1H0pzNnGY1iAbp3oo3c29MXGq",
  ];

  tumblrKey = "";
  tumblrSecret = "";
  tumblrOAuthToken = "";
  tumblrOAuthTokenSecret = "";
  silenceTumblrAlert = false;

  hydrusProtocol = "http";
  hydrusDomain = "localhost";
  hydrusPort = "45869";
  hydrusAPIKey = "";

  piwigoProtocol = "http";
  piwigoHost = "";
  piwigoUsername = "";
  piwigoPassword = "";
}

export class CacheSettings implements CacheSettingsI {
  [key: string]: string | number | boolean;

  enabled = true;
  directory = "";
  maxSize = 500; // Size in MB
}

export class DisplaySettings implements DisplaySettingsI {
  [key: string]: number | boolean | Array<string>;

  alwaysOnTop = false;
  showMenu = true;
  fullScreen = false;
  clickToProgress = true;
  clickToProgressWhilePlaying = false;
  startImmediately = false;
  easingControls = false;
  audioAlert = true;
  cloneGridVideoElements = false;

  minVideoSize = 200;
  minImageSize = 200;
  maxInMemory = 40;
  maxInHistory = 120;
  maxLoadingAtOnce = 5;

  ignoredTags = new Array<string>();

  // Hydrus stills are rendered by Hydrus as JPEGs just large enough for the
  // screen, and sources list files without fetching every file's metadata
  // first. Off: original files, as before.
  hydrusRenderAtScreenSize = true;
}

export class GeneralSettings implements GeneralSettingsI {
  [key: string]: number | boolean | string;

  prioritizePerformance = true;
  portableMode = false;
  disableLocalSave = false;
  confirmSceneDeletion = true;
  confirmBlacklist = true;
  confirmFileDeletion = true;
  autoBackup = false;
  autoBackupDays = 1;
  autoCleanBackup = false;
  autoCleanBackupDays = 14;
  autoCleanBackupWeeks = 8;
  autoCleanBackupMonths = 6;
  cleanRetain = 1;
  watermark = false;
  watermarkGrid = false;
  watermarkCorner = WC.bottomRight;
  watermarkText = "";
  watermarkFontFamily = "Arial Black,Arial Bold,Gadget,sans-serif";
  watermarkFontSize = 14;
  watermarkColor = "#FFFFFF";

  // Ableton Link: follow the session's tempo and beat in all BPM timing.
  linkEnabled = false;
  // Beats per bar; grid points are laid out from the bar's downbeat.
  linkQuantum = 4;
  // Fire beat-synced changes this many ms early, to cover output latency
  // (e.g. a capture card and a video mixer downstream).
  linkLeadMs = 0;

  // Fosfora interlink: listen to Fosfora's OSC audio analysis (UDP). Off by
  // default; nothing is sent back to Fosfora.
  fosforaEnabled = false;
  fosforaPort = 9101;
  // Only accept packets from this address ("" = any sender).
  fosforaAllowFrom = "";
  // Use Fosfora's beat (the music it hears) for BPM timing, ahead of Link.
  fosforaClock = false;
  // Fire beat-synced changes this many ms early (e.g. FlipFlip's picture
  // reaching Fosfora through a capture card).
  fosforaLeadMs = 0;
  fosforaQuantum = 4;
  // Take beat 1 from Fosfora's downbeat detection (else from "Set beat 1").
  fosforaFollowBar = true;
}

export class Tutorials {
  [key: string]: string | null;

  scenePicker: string | null = null;
  sceneDetail: string | null = null;
  player: string | null = null;
  library: string | null = null;
  audios: string | null = null;
  scripts: string | null = null;
  scriptor: string | null = null;
  sceneGenerator: string | null = null;
  sceneGrid: string | null = null;
  videoClipper: string | null = null;
}

export default class Config {
  defaultScene = new SceneSettings();
  remoteSettings = new RemoteSettings();
  caching = new CacheSettings();
  displaySettings = new DisplaySettings();
  generalSettings = new GeneralSettings();
  tutorials = new Tutorials();
  clientID = "";
  newWindowAlerted = false;

  constructor(init?: Partial<Config>) {
    Object.assign(this, init);

    // Convert old x10 BPM multipliers before missing keys (and the format
    // marker) are filled in from the defaults below.
    if (init?.defaultScene != null) {
      normalizeOldestSceneBPMMultis(
        this.defaultScene as Record<string, unknown>,
        init.defaultScene as Record<string, unknown>,
      );
      migrateBPMMultis(
        this.defaultScene as Record<string, unknown>,
        init.defaultScene as Record<string, unknown>,
        SCENE_BPM_MULTI_KEYS,
      );
    }

    // Add any missing keys (keeps config up-to-date)
    for (const key of Object.keys(new SceneSettings())) {
      if (this.defaultScene[key] == null) {
        this.defaultScene[key] = new SceneSettings()[key];
      }
    }
    for (const key of Object.keys(new RemoteSettings())) {
      if (this.remoteSettings[key] == null) {
        this.remoteSettings[key] = new RemoteSettings()[key];
      }
    }
    for (const key of Object.keys(new CacheSettings())) {
      if (this.caching[key] == null) {
        this.caching[key] = new CacheSettings()[key];
      }
    }
    for (const key of Object.keys(new DisplaySettings())) {
      if (this.displaySettings[key] == null) {
        this.displaySettings[key] = new DisplaySettings()[key];
      }
    }
    for (const key of Object.keys(new GeneralSettings())) {
      if (this.generalSettings[key] == null) {
        this.generalSettings[key] = new GeneralSettings()[key];
      }
    }
    for (const key of Object.keys(new Tutorials())) {
      if (this.tutorials[key] == null) {
        this.tutorials[key] = new Tutorials()[key];
      }
    }

    if (this.defaultScene && this.defaultScene.overlaySceneID != 0)
      this.defaultScene.overlaySceneID = 0;
    if (this.defaultScene && this.defaultScene.rotatePortrait) {
      this.defaultScene.videoOrientation = OT.forceLandscape;
      this.defaultScene.rotatePortrait = false;
    }
    if (
      this.displaySettings &&
      (this.displaySettings as any).portableMode == true
    ) {
      (this.displaySettings as any).portableMode = undefined;
      this.generalSettings.portableMode = true;
    }
  }
}
