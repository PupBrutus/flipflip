import * as React from "react";

import {
  Button,
  Collapse,
  FormControl,
  FormControlLabel,
  Grid,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  SelectChangeEvent,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";

import { GeneralSettings } from "../../../common/Config";
import { FosforaStatus } from "../../../common/FosforaState";
import {
  fosforaBarOffset,
  fosforaPhaseAt,
  getFosforaFit,
  getFosforaStatus,
  getLatestFosforaFrame,
  isFosforaBeatReady,
  onFosforaStatus,
  resetFosforaBeat1,
  setFosforaBeat1Now,
} from "../../data/FosforaClock";
import { beatClockSource } from "../../data/BeatClock";

const QUANTUMS = [1, 2, 3, 4, 5, 6, 7, 8, 12, 16];
const STATUS_REFRESH_MS = 100;

interface FosforaCardProps {
  settings: GeneralSettings;
  onUpdateSettings: (fn: (settings: GeneralSettings) => void) => void;
}

interface FosforaCardState {
  status?: FosforaStatus;
  line: string;
  port: string;
  allowFrom: string;
  leadMs: string;
  barOffset: number;
}

export default class FosforaCard extends React.Component<
  FosforaCardProps,
  FosforaCardState
> {
  _unsubscribe?: () => void = undefined;
  _interval?: number = undefined;

  constructor(props: FosforaCardProps) {
    super(props);
    this.state = {
      status: getFosforaStatus(),
      line: "",
      port: String(props.settings.fosforaPort ?? 9101),
      allowFrom: props.settings.fosforaAllowFrom ?? "",
      leadMs: String(props.settings.fosforaLeadMs ?? 0),
      barOffset: fosforaBarOffset(),
    };
  }

  componentDidMount() {
    this._unsubscribe = onFosforaStatus((status) => this.setState({ status }));
    this._interval = window.setInterval(() => {
      const line = this.statusLine();
      if (
        line !== this.state.line ||
        fosforaBarOffset() !== this.state.barOffset
      ) {
        this.setState({ line, barOffset: fosforaBarOffset() });
      }
    }, STATUS_REFRESH_MS);
  }

  componentWillUnmount() {
    this._unsubscribe?.();
    window.clearInterval(this._interval);
  }

  statusLine(): string {
    const s = this.state.status;
    if (!s || !s.enabled) return "";
    if (s.error) return `Can't listen on UDP ${s.port}: ${s.error}`;
    if (!s.listening) return `Opening UDP ${s.port}…`;
    const age = s.lastAt
      ? performance.timeOrigin + performance.now() - s.lastAt
      : Infinity;
    if (!(age < 2000)) return `Listening on UDP ${s.port} · nothing heard yet`;
    const frame = getLatestFosforaFrame();
    const fit = getFosforaFit();
    const parts = [`${s.rate.toFixed(0)} ticks/s from ${s.from ?? "?"}`];
    if (frame?.effect) parts.push(frame.effect);
    if (!fit) {
      parts.push(
        frame?.audio.beat_locked ? "finding the beat…" : "no beat lock",
      );
    } else {
      const beat =
        Math.floor(fosforaPhaseAt(performance.timeOrigin + performance.now())) +
        1;
      parts.push(
        `${fit.tempo.toFixed(1)} BPM`,
        `beat ${beat}/${this.props.settings.fosforaQuantum ?? 4}`,
        `±${fit.residualMs.toFixed(0)} ms`,
      );
      if (!isFosforaBeatReady()) parts.push("too unsteady to time by");
    }
    if (this.props.settings.fosforaClock) {
      parts.push(
        beatClockSource() === "fosfora"
          ? "timing follows Fosfora"
          : "timing falls back",
      );
    }
    return parts.join(" · ");
  }

  render() {
    const settings = this.props.settings;
    const on = !!settings.fosforaEnabled;
    return (
      <Grid container spacing={2} alignItems="center">
        <Grid item xs={12}>
          <Tooltip
            disableInteractive
            title={
              <div>
                Listen to Fosfora&apos;s audio analysis (its OSC output) on this
                network. Turn on OSC output in Fosfora and point it at this
                computer and port. FlipFlip only listens; it sends nothing back.
                Scenes can then use the music&apos;s beat for BPM timing and map
                Fosfora&apos;s values onto effects (Scene → Effects → Audio
                mappings).
              </div>
            }
          >
            <FormControlLabel
              control={
                <Switch
                  checked={on}
                  onChange={(e) =>
                    this.changeKey("fosforaEnabled", e.currentTarget.checked)
                  }
                />
              }
              label="Fosfora audio analysis"
            />
          </Tooltip>
        </Grid>
        <Grid item xs={12}>
          <Collapse in={on}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12}>
                <Typography variant="body2" color="textSecondary">
                  {this.state.line || "…"}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Tooltip
                  disableInteractive
                  title="The UDP port Fosfora sends its OSC output to (Fosfora: OSC → output port)."
                >
                  <TextField
                    variant="standard"
                    label="Listen on port"
                    value={this.state.port}
                    onChange={(e) => this.setState({ port: e.target.value })}
                    onBlur={() => this.commitPort()}
                    inputProps={{ min: 1024, max: 65535, type: "number" }}
                  />
                </Tooltip>
              </Grid>
              <Grid item xs={6}>
                <Tooltip
                  disableInteractive
                  title="Only accept packets from this IP address (Fosfora's machine). Leave empty to accept any sender."
                >
                  <TextField
                    variant="standard"
                    label="Only from (IP)"
                    placeholder="any"
                    value={this.state.allowFrom}
                    onChange={(e) =>
                      this.setState({ allowFrom: e.target.value })
                    }
                    onBlur={() =>
                      this.changeKey(
                        "fosforaAllowFrom",
                        this.state.allowFrom.trim(),
                      )
                    }
                  />
                </Tooltip>
              </Grid>
              <Grid item xs={12}>
                <Tooltip
                  disableInteractive
                  title="Use the beat Fosfora hears in the music for every BPM timing (slides, strobe, fades, pans, zooms), ahead of Ableton Link. While Fosfora isn't locked on a beat, timing falls back to Link, then to the audio track's BPM."
                >
                  <FormControlLabel
                    control={
                      <Switch
                        checked={!!settings.fosforaClock}
                        onChange={(e) =>
                          this.changeKey(
                            "fosforaClock",
                            e.currentTarget.checked,
                          )
                        }
                      />
                    }
                    label="Time BPM changes by Fosfora's beat"
                  />
                </Tooltip>
              </Grid>
              <Grid item xs={4}>
                <Tooltip
                  disableInteractive
                  title="Beats per bar for FlipFlip's grid. Grid points are laid out from beat 1."
                >
                  <FormControl variant="standard" fullWidth>
                    <InputLabel>Beats per bar</InputLabel>
                    <Select
                      variant="standard"
                      value={settings.fosforaQuantum ?? 4}
                      onChange={(e: SelectChangeEvent<number>) =>
                        this.changeKey("fosforaQuantum", Number(e.target.value))
                      }
                    >
                      {QUANTUMS.map((q) => (
                        <MenuItem key={q} value={q}>
                          {q}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Tooltip>
              </Grid>
              <Grid item xs={4}>
                <Tooltip
                  disableInteractive
                  title="Fire beat-synced changes and pulses this much early, to cover delay on the way to the screen (e.g. FlipFlip's picture reaching Fosfora through a capture card)."
                >
                  <TextField
                    variant="standard"
                    label="Lead"
                    value={this.state.leadMs}
                    onChange={(e) => this.setState({ leadMs: e.target.value })}
                    onBlur={() => this.commitLead()}
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">ms</InputAdornment>
                      ),
                    }}
                    inputProps={{ min: 0, max: 1000, step: 5, type: "number" }}
                  />
                </Tooltip>
              </Grid>
              <Grid item xs={4}>
                <Tooltip
                  disableInteractive
                  title="Take beat 1 from Fosfora's downbeat detection. It guesses from accents (often right on 4/4 dance music, arbitrary on an even click); FlipFlip only moves its bar after Fosfora agrees for several seconds. Off: beat 1 is wherever Set beat 1 puts it."
                >
                  <FormControlLabel
                    control={
                      <Switch
                        checked={settings.fosforaFollowBar !== false}
                        onChange={(e) =>
                          this.changeKey(
                            "fosforaFollowBar",
                            e.currentTarget.checked,
                          )
                        }
                      />
                    }
                    label="Fosfora's beat 1"
                  />
                </Tooltip>
              </Grid>
              <Grid item xs={12}>
                <Tooltip
                  disableInteractive
                  title="Make this moment beat 1 of FlipFlip's bar (click on the music's beat 1). In the player, press 1."
                >
                  <span>
                    <Button
                      variant="outlined"
                      size="small"
                      disabled={!getFosforaFit()}
                      onClick={(e) => {
                        setFosforaBeat1Now(e.timeStamp);
                        this.setState({ barOffset: fosforaBarOffset() });
                      }}
                      sx={{ mr: 1 }}
                    >
                      Set beat 1
                    </Button>
                  </span>
                </Tooltip>
                <Button
                  size="small"
                  disabled={!this.state.barOffset}
                  onClick={() => {
                    resetFosforaBeat1();
                    this.setState({ barOffset: 0 });
                  }}
                >
                  Reset
                </Button>
                {!!this.state.barOffset && (
                  <Typography
                    variant="caption"
                    color="textSecondary"
                    component="span"
                    sx={{ ml: 1 }}
                  >
                    {`moved ${this.state.barOffset} ${this.state.barOffset == 1 ? "beat" : "beats"}`}
                  </Typography>
                )}
              </Grid>
            </Grid>
          </Collapse>
        </Grid>
      </Grid>
    );
  }

  commitPort() {
    const value = Number.parseInt(this.state.port, 10);
    const port =
      Number.isInteger(value) && value >= 1024 && value <= 65535 ? value : 9101;
    this.setState({ port: String(port) });
    this.changeKey("fosforaPort", port);
  }

  commitLead() {
    const value = Number.parseInt(this.state.leadMs, 10);
    const leadMs = Number.isFinite(value)
      ? Math.max(0, Math.min(1000, value))
      : 0;
    this.setState({ leadMs: String(leadMs) });
    this.changeKey("fosforaLeadMs", leadMs);
  }

  changeKey(key: string, value: number | boolean | string) {
    this.props.onUpdateSettings((s) => (s[key] = value));
  }
}
