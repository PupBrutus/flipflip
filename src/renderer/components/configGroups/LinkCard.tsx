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
import LinkState from "../../../common/LinkState";
import {
  getLinkState,
  linkPhaseAt,
  onLinkStateChange,
  resetLinkBeat1,
  setLinkBeat1Now,
} from "../../data/LinkClock";

const QUANTUMS = [1, 2, 3, 4, 5, 6, 7, 8, 12, 16];
const STATUS_REFRESH_MS = 100;

interface LinkCardProps {
  settings: GeneralSettings;
  onUpdateSettings: (fn: (settings: GeneralSettings) => void) => void;
}

interface LinkCardState {
  link?: LinkState;
  beatInBar: number;
  leadMs: string;
}

export default class LinkCard extends React.Component<
  LinkCardProps,
  LinkCardState
> {
  _unsubscribe?: () => void = undefined;
  _interval?: number = undefined;

  constructor(props: LinkCardProps) {
    super(props);
    this.state = {
      link: getLinkState(),
      beatInBar: 0,
      leadMs: String(props.settings.linkLeadMs ?? 0),
    };
  }

  componentDidMount() {
    this._unsubscribe = onLinkStateChange((link) => this.setState({ link }));
    this._interval = window.setInterval(() => {
      const link = getLinkState();
      if (link?.enabled) {
        const beatInBar =
          Math.floor(linkPhaseAt(performance.timeOrigin + performance.now())) +
          1;
        if (beatInBar !== this.state.beatInBar) {
          this.setState({ beatInBar });
        }
      }
    }, STATUS_REFRESH_MS);
  }

  componentWillUnmount() {
    this._unsubscribe?.();
    window.clearInterval(this._interval);
  }

  render() {
    const settings = this.props.settings;
    const link = this.state.link;
    const unavailable = link != null && !link.available;

    return (
      <Grid container spacing={2} alignItems="center">
        <Grid item xs={12}>
          <Tooltip
            disableInteractive
            title={
              <div>
                Join the Ableton Link session on this network. While on, every
                BPM timing (slides, strobe, fades, pans, zooms, captions) uses
                the session tempo instead of the audio track&apos;s BPM, and
                repeating changes land on the session&apos;s beat grid.
              </div>
            }
          >
            <FormControlLabel
              control={
                <Switch
                  checked={!!settings.linkEnabled}
                  disabled={unavailable}
                  onChange={(e) =>
                    this.changeKey("linkEnabled", e.currentTarget.checked)
                  }
                />
              }
              label="Ableton Link"
            />
          </Tooltip>
        </Grid>
        {unavailable && (
          <Grid item xs={12}>
            <Typography variant="caption" color="error">
              Link is unavailable in this build
              {link.error ? `: ${link.error}` : ""}
            </Typography>
          </Grid>
        )}
        <Grid item xs={12}>
          <Collapse in={!!settings.linkEnabled && !unavailable}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12}>
                <Typography variant="body2" color="textSecondary">
                  {link?.enabled
                    ? `${link.peers} ${link.peers == 1 ? "peer" : "peers"} · ${link.tempo.toFixed(1)} BPM · beat ${this.state.beatInBar}/${link.quantum}`
                    : "Joining…"}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Tooltip
                  disableInteractive
                  title="Beats per bar. Grid points are laid out from the bar's downbeat, which Link aligns across all peers."
                >
                  <FormControl variant="standard" fullWidth>
                    <InputLabel>Beats per bar</InputLabel>
                    <Select
                      variant="standard"
                      value={settings.linkQuantum ?? 4}
                      onChange={(e: SelectChangeEvent<number>) =>
                        this.changeKey("linkQuantum", Number(e.target.value))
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
              <Grid item xs={6}>
                <Tooltip
                  disableInteractive
                  title="Fire beat-synced changes this much early, to cover delay further down the video chain (capture card, video mixer)."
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
              <Grid item xs={12}>
                <Tooltip
                  disableInteractive
                  title="Make this moment beat 1 for FlipFlip's changes, for a session whose beat 1 isn't the music's. Click on the music's beat 1. Only FlipFlip moves; the Link session and other apps don't. In the player, press 1."
                >
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={!link?.enabled}
                    onClick={(e) => setLinkBeat1Now(e.timeStamp)}
                    sx={{ mr: 1 }}
                  >
                    Set beat 1
                  </Button>
                </Tooltip>
                <Button
                  size="small"
                  disabled={!link?.barOffset}
                  onClick={() => resetLinkBeat1()}
                >
                  Reset
                </Button>
                {!!link?.barOffset && (
                  <Typography
                    variant="caption"
                    color="textSecondary"
                    component="span"
                    sx={{ ml: 1 }}
                  >
                    {`moved ${link.barOffset.toFixed(2)} beats from Link's beat 1`}
                  </Typography>
                )}
              </Grid>
            </Grid>
          </Collapse>
        </Grid>
      </Grid>
    );
  }

  commitLead() {
    const value = Number.parseInt(this.state.leadMs, 10);
    const leadMs = Number.isFinite(value)
      ? Math.max(0, Math.min(1000, value))
      : 0;
    this.setState({ leadMs: String(leadMs) });
    this.changeKey("linkLeadMs", leadMs);
  }

  changeKey(key: string, value: number | boolean) {
    this.props.onUpdateSettings((s) => (s[key] = value));
  }
}
