import * as React from "react";
import {remote} from "electron";
import * as fs from "fs";

import {
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControlLabel,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Theme,
  Typography,
} from "@mui/material";

import createStyles from '@mui/styles/createStyles';
import withStyles from '@mui/styles/withStyles';

import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';

import {parseRekordboxXml, RekordboxImportData} from "../../data/RekordboxParser";

const styles = (theme: Theme) => createStyles({
  dialogContent: {
    minWidth: 500,
  },
  listContainer: {
    maxHeight: 300,
    overflow: 'auto',
  },
  summary: {
    marginTop: theme.spacing(2),
    marginBottom: theme.spacing(1),
  },
  existsIcon: {
    color: theme.palette.success.main,
    minWidth: 36,
  },
  missingIcon: {
    color: theme.palette.error.main,
    minWidth: 36,
  },
  sectionTitle: {
    marginTop: theme.spacing(2),
    marginBottom: theme.spacing(1),
  },
});

class RekordboxDialog extends React.Component {
  readonly props: {
    classes: any,
    open: boolean,
    onClose(): void,
    onImport(data: RekordboxImportData): void,
  };

  readonly state = {
    importData: null as RekordboxImportData,
    xmlPath: "",
    error: "",
    loading: false,
    importPlaylists: true,
  };

  render() {
    const classes = this.props.classes;
    const data = this.state.importData;

    return (
      <Dialog
        open={this.props.open}
        onClose={this.props.onClose.bind(this)}
        maxWidth="md"
        aria-labelledby="rekordbox-import-title">
        <DialogTitle id="rekordbox-import-title">Import from Rekordbox</DialogTitle>
        <DialogContent className={classes.dialogContent}>
          {!data && !this.state.loading && (
            <React.Fragment>
              <DialogContentText>
                Select your rekordbox.xml file to import tracks with beat grid data and playlists.
              </DialogContentText>
              <Button variant="outlined" onClick={this.onSelectFile.bind(this)}>
                Choose rekordbox.xml...
              </Button>
              {this.state.error && (
                <Typography color="error" variant="body2" className={classes.summary}>
                  {this.state.error}
                </Typography>
              )}
            </React.Fragment>
          )}

          {this.state.loading && (
            <React.Fragment>
              <CircularProgress />
              <Typography variant="body2">Parsing XML...</Typography>
            </React.Fragment>
          )}

          {data && (
            <React.Fragment>
              <Typography variant="body2" className={classes.summary}>
                Found <strong>{data.tracks.length}</strong> local tracks
                {data.tracks.length > 0 && (
                  <span>
                    {" "}({data.tracks.filter((t) => fs.existsSync(t.location)).length} files exist locally)
                  </span>
                )}
                {" \u2022 "}
                {data.tracks.reduce((sum, t) => sum + t.beatGrid.length, 0)} beat grid entries total
              </Typography>

              <Typography variant="subtitle2" className={classes.sectionTitle}>
                Tracks ({data.tracks.length})
              </Typography>
              <div className={classes.listContainer}>
                <List dense>
                  {data.tracks.map((track, i) => (
                    <ListItem key={i}>
                      <ListItemIcon className={fs.existsSync(track.location) ? classes.existsIcon : classes.missingIcon}>
                        {fs.existsSync(track.location) ? <CheckCircleIcon fontSize="small" /> : <ErrorIcon fontSize="small" />}
                      </ListItemIcon>
                      <ListItemText
                        primary={track.title || track.location.substring(track.location.lastIndexOf("\\") + 1)}
                        secondary={`${track.artist || "Unknown"} \u2022 ${track.bpm} BPM \u2022 ${track.beatGrid.length} grid entries`}
                      />
                    </ListItem>
                  ))}
                </List>
              </div>

              {data.playlists.length > 0 && (
                <React.Fragment>
                  <Divider />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={this.state.importPlaylists}
                        onChange={this.onTogglePlaylists.bind(this)}
                      />
                    }
                    label={`Import ${data.playlists.length} playlists`}
                  />
                  {this.state.importPlaylists && (
                    <div className={classes.listContainer}>
                      <List dense>
                        {data.playlists.map((pl, i) => (
                          <ListItem key={i}>
                            <ListItemText
                              primary={pl.name}
                              secondary={`${pl.trackIds.length} tracks`}
                            />
                          </ListItem>
                        ))}
                      </List>
                    </div>
                  )}
                </React.Fragment>
              )}
            </React.Fragment>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={this.props.onClose.bind(this)} color="secondary">
            Cancel
          </Button>
          <Button
            disabled={!data || data.tracks.length === 0}
            onClick={this.onImport.bind(this)}
            color="primary">
            Import
          </Button>
        </DialogActions>
      </Dialog>
    );
  }

  onSelectFile() {
    const result = remote.dialog.showOpenDialog(remote.getCurrentWindow(), {
      filters: [{name: 'Rekordbox XML', extensions: ['xml']}],
      properties: ['openFile'],
    });
    if (!result || !result.length) return;

    this.setState({loading: true, error: ""});
    try {
      const xmlString = fs.readFileSync(result[0], "utf-8");
      const importData = parseRekordboxXml(xmlString);
      this.setState({importData, xmlPath: result[0], loading: false});
    } catch (err) {
      this.setState({loading: false, error: "Failed to parse XML: " + (err as Error).message});
    }
  }

  onTogglePlaylists() {
    this.setState({importPlaylists: !this.state.importPlaylists});
  }

  onImport() {
    const data = this.state.importData;
    if (!data) return;
    // If user unchecked playlists, strip them before importing
    const importData: RekordboxImportData = {
      tracks: data.tracks,
      playlists: this.state.importPlaylists ? data.playlists : [],
    };
    this.props.onImport(importData);
    this.props.onClose();
  }
}

(RekordboxDialog as any).displayName = "RekordboxDialog";
export default withStyles(styles)(RekordboxDialog as any);
