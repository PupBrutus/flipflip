import * as React from "react";

import {
  Button,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";

import { SceneBase } from "../../../common/SceneBase";
import {
  AUDIO_SOURCES,
  AUDIO_TARGETS,
  AudioMapping,
  newAudioMapping,
  sanitizeMappings,
} from "../../../common/audioMapping";

interface AudioMappingsCardProps<T extends SceneBase> {
  scene: T;
  onUpdateScene: (scene: T, fn: (scene: T) => void) => void;
}

/**
 * Scene → Effects → Audio mappings: map Fosfora's audio analysis (the
 * Fosfora interlink, Settings) onto the picture.
 */
export default class AudioMappingsCard<
  T extends SceneBase,
> extends React.Component<AudioMappingsCardProps<T>> {
  render() {
    const mappings = sanitizeMappings(this.props.scene.audioMappings);
    return (
      <Grid container spacing={2} alignItems="center">
        <Grid item xs={12}>
          <Tooltip
            disableInteractive
            title="Map Fosfora's audio analysis onto the picture: zoom on the kick, brighten on each beat, shift hue with the bass… Needs Settings → Fosfora audio analysis on. Pulses follow the beat clock and its lead; with no Fosfora signal every mapping eases back to its 'at 0' amount."
          >
            <Typography variant="h6">Audio mappings (Fosfora)</Typography>
          </Tooltip>
        </Grid>
        {mappings.length === 0 && (
          <Grid item xs={12}>
            <Typography variant="body2" color="textSecondary">
              None yet.
            </Typography>
          </Grid>
        )}
        {mappings.map((m) => this.renderRow(m))}
        <Grid item xs={12}>
          <Button size="small" startIcon={<AddIcon />} onClick={this.add}>
            Add mapping
          </Button>
        </Grid>
      </Grid>
    );
  }

  renderRow(m: AudioMapping) {
    const target = AUDIO_TARGETS[m.target];
    const unit = target?.unit ? ` (${target.unit})` : "";
    return (
      <React.Fragment key={m.id}>
        <Grid
          item
          xs={12}
          sx={{ display: "flex", alignItems: "center", gap: 1 }}
        >
          <Switch
            size="small"
            checked={m.enabled}
            onChange={(e) =>
              this.change(m.id, { enabled: e.currentTarget.checked })
            }
          />
          <FormControl variant="standard" sx={{ minWidth: 150, flex: 1 }}>
            <InputLabel>Follow</InputLabel>
            <Select
              variant="standard"
              value={m.source}
              onChange={(e) =>
                this.change(m.id, { source: String(e.target.value) })
              }
            >
              {Object.entries(AUDIO_SOURCES).map(([key, info]) => (
                <MenuItem key={key} value={key}>
                  {info.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl variant="standard" sx={{ minWidth: 130, flex: 1 }}>
            <InputLabel>Change</InputLabel>
            <Select
              variant="standard"
              value={m.target}
              onChange={(e) => {
                const t = AUDIO_TARGETS[String(e.target.value)];
                this.change(m.id, {
                  target: String(e.target.value),
                  min: t.defaultMin,
                  max: t.defaultMax,
                });
              }}
            >
              {Object.entries(AUDIO_TARGETS).map(([key, info]) => (
                <MenuItem key={key} value={key}>
                  {info.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <IconButton
            size="small"
            aria-label="Delete mapping"
            onClick={() => this.remove(m.id)}
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Grid>
        <Grid item xs={12} sx={{ display: "flex", gap: 1, pl: 6 }}>
          {this.numberField(
            m,
            "min",
            `At 0${unit}`,
            "The amount when the value is 0 (and with no Fosfora signal).",
          )}
          {this.numberField(
            m,
            "max",
            `At 1${unit}`,
            "The amount when the value is at its peak.",
          )}
          {this.numberField(
            m,
            "attackMs",
            "Rise (ms)",
            "Smoothing as the value rises: 0 follows it at once.",
          )}
          {this.numberField(
            m,
            "releaseMs",
            "Fall (ms)",
            "Smoothing as the value falls: longer gives a softer tail.",
          )}
          {this.numberField(
            m,
            "curve",
            "Curve",
            "1 = straight. Below 1 boosts small values; above 1 leaves only the peaks.",
          )}
        </Grid>
      </React.Fragment>
    );
  }

  numberField(
    m: AudioMapping,
    key: keyof AudioMapping,
    label: string,
    help: string,
  ) {
    return (
      <Tooltip disableInteractive title={help}>
        <TextField
          variant="standard"
          label={label}
          type="number"
          // Uncontrolled so a half-typed number ("-", "1.") survives; the
          // key resets it when the mapping changes from outside.
          key={`${m.id}-${key}-${m[key]}`}
          defaultValue={m[key] as number}
          onBlur={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v))
              this.change(m.id, { [key]: v } as Partial<AudioMapping>);
          }}
          inputProps={{
            step: key === "curve" ? 0.1 : key.endsWith("Ms") ? 10 : 0.01,
          }}
          sx={{ width: 90 }}
        />
      </Tooltip>
    );
  }

  add = () => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    this.update((s) => {
      s.audioMappings = [
        ...sanitizeMappings(s.audioMappings),
        newAudioMapping(id),
      ];
    });
  };

  remove(id: string) {
    this.update((s) => {
      s.audioMappings = sanitizeMappings(s.audioMappings).filter(
        (m) => m.id !== id,
      );
    });
  }

  change(id: string, patch: Partial<AudioMapping>) {
    this.update((s) => {
      s.audioMappings = sanitizeMappings(s.audioMappings).map((m) =>
        m.id === id ? { ...m, ...patch } : m,
      );
    });
  }

  update(fn: (scene: T) => void) {
    this.props.onUpdateScene(this.props.scene, fn);
  }
}
