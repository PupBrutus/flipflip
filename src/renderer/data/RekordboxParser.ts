import {DOMParser} from "xmldom";
import {BeatGridEntry} from "./Audio";

export interface RekordboxTrack {
  trackId: string;
  location: string;  // Decoded local file path
  title: string;
  artist: string;
  album: string;
  trackNumber: number;
  bpm: number;
  duration: number;
  beatGrid: BeatGridEntry[];
}

export interface RekordboxPlaylist {
  name: string;
  trackIds: string[];
}

export interface RekordboxImportData {
  tracks: RekordboxTrack[];
  playlists: RekordboxPlaylist[];
}

export function decodeRekordboxLocation(location: string): string {
  // Strip file://localhost/ prefix and decode URI encoding
  let path = decodeURIComponent(location.replace("file://localhost/", ""));
  // Normalize forward slashes to backslashes for Windows
  path = path.replace(/\//g, "\\");
  return path;
}

export function parseRekordboxXml(xmlString: string): RekordboxImportData {
  const xml = new DOMParser().parseFromString(xmlString, "text/xml");

  // Parse tracks from COLLECTION
  const tracks: RekordboxTrack[] = [];
  const allTracks = xml.getElementsByTagName("TRACK");

  for (let i = 0; i < allTracks.length; i++) {
    const track = allTracks[i];
    const location = track.getAttribute("Location");

    // Skip tracks without Location or not from localhost (streaming/remote sources)
    if (!location || !location.startsWith("file://localhost/")) continue;

    // Skip tracks inside PLAYLISTS (those only have a Key attribute, no Location)
    const trackId = track.getAttribute("TrackID");
    if (!trackId) continue;

    // Parse TEMPO child elements into beat grid
    const beatGrid: BeatGridEntry[] = [];
    const tempos = track.getElementsByTagName("TEMPO");
    for (let t = 0; t < tempos.length; t++) {
      const tempo = tempos[t];
      beatGrid.push({
        time: parseFloat(tempo.getAttribute("Inizio") || "0"),
        bpm: parseFloat(tempo.getAttribute("Bpm") || "0"),
        meter: tempo.getAttribute("Metro") || "4/4",
        beat: parseInt(tempo.getAttribute("Battito") || "1", 10),
      });
    }

    tracks.push({
      trackId,
      location: decodeRekordboxLocation(location),
      title: track.getAttribute("Name") || "",
      artist: track.getAttribute("Artist") || "",
      album: track.getAttribute("Album") || "",
      trackNumber: parseInt(track.getAttribute("TrackNumber") || "0", 10),
      bpm: parseFloat(track.getAttribute("AverageBpm") || "0"),
      duration: parseInt(track.getAttribute("TotalTime") || "0", 10),
      beatGrid,
    });
  }

  // Parse playlists from PLAYLISTS section
  const playlists: RekordboxPlaylist[] = [];
  const playlistsEl = xml.getElementsByTagName("PLAYLISTS");
  if (playlistsEl.length > 0) {
    // Find ROOT node (Type="0")
    const nodes = playlistsEl[0].getElementsByTagName("NODE");
    for (let n = 0; n < nodes.length; n++) {
      const node = nodes[n];
      // Only process playlist nodes (Type="1"), not folder nodes (Type="0")
      if (node.getAttribute("Type") !== "1") continue;

      const name = node.getAttribute("Name") || "";
      const entries = parseInt(node.getAttribute("Entries") || "0", 10);
      if (entries === 0) continue;

      const trackIds: string[] = [];
      const playlistTracks = node.getElementsByTagName("TRACK");
      for (let t = 0; t < playlistTracks.length; t++) {
        const key = playlistTracks[t].getAttribute("Key");
        if (key) trackIds.push(key);
      }

      if (trackIds.length > 0) {
        playlists.push({name, trackIds});
      }
    }
  }

  return {tracks, playlists};
}
