import * as dgram from "dgram";

const BROADCAST_ADDR = "255.255.255.255";
const PROBE_TIMEOUT_MS = 500;

function dbg(...args: any[]) {
  console.log("[BpmSync]", ...args);
}

export class BpmSyncManager {
  private static _instance: BpmSyncManager;

  private _masterSocket: dgram.Socket = null;
  private _slaveSocket: dgram.Socket = null;
  private _masterPort: number = 0;
  private _slavePort: number = 0;
  private _lastRemoteBpm: number = null;

  static getInstance(): BpmSyncManager {
    if (!BpmSyncManager._instance) {
      BpmSyncManager._instance = new BpmSyncManager();
    }
    return BpmSyncManager._instance;
  }

  get isMasterRunning(): boolean {
    return this._masterSocket != null;
  }

  get isSlaveRunning(): boolean {
    return this._slaveSocket != null;
  }

  get remoteBpm(): number {
    return this._lastRemoteBpm;
  }

  /**
   * Probe the port for 500ms to detect an existing BPM stream,
   * then start broadcasting if no existing stream is found.
   */
  startMaster(port: number): Promise<{ ok: boolean; error?: string }> {
    if (this._masterSocket) {
      return Promise.resolve({ ok: true });
    }

    dbg("Master: probing port", port, "for existing stream...");
    return new Promise((resolve) => {
      const probe = dgram.createSocket({ type: "udp4", reuseAddr: true });
      let found = false;

      probe.on("message", () => {
        found = true;
        dbg("Master: existing BPM stream detected on port", port);
        probe.close();
        resolve({
          ok: false,
          error: "Port " + port + " already has an active BPM stream",
        });
      });

      probe.on("error", (err: Error) => {
        dbg("Master: probe error:", err.message);
        resolve({ ok: false, error: "Probe failed: " + err.message });
      });

      probe.bind(port, () => {
        setTimeout(() => {
          if (found) return;
          probe.close();
          dbg("Master: port", port, "is clear, starting broadcast socket");
          // No existing stream — start the master sender
          const sock = dgram.createSocket({ type: "udp4", reuseAddr: true });
          sock.on("error", (err: Error) => {
            dbg("Master: socket error:", err.message);
            this._masterSocket = null;
          });
          sock.bind(() => {
            sock.setBroadcast(true);
            this._masterSocket = sock;
            this._masterPort = port;
            dbg("Master: broadcasting on port", port);
            resolve({ ok: true });
          });
        }, PROBE_TIMEOUT_MS);
      });
    });
  }

  stopMaster(): void {
    if (this._masterSocket) {
      dbg("Master: stopping broadcast on port", this._masterPort);
      try {
        this._masterSocket.close();
      } catch (_e) {
        // ignore
      }
      this._masterSocket = null;
      this._masterPort = 0;
    }
  }

  private _lastLoggedBpm: number = null;
  broadcastBpm(bpm: number): void {
    if (!this._masterSocket) return;
    if (bpm !== this._lastLoggedBpm) {
      dbg("Master: TX bpm =", bpm);
      this._lastLoggedBpm = bpm;
    }
    const msg = JSON.stringify({ bpm: bpm, t: Date.now() });
    const buf = Buffer.from(msg);
    this._masterSocket.send(buf, 0, buf.length, this._masterPort, BROADCAST_ADDR);
  }

  private _lastRecvBpm: number = null;
  startSlave(port: number, onBpm: (bpm: number) => void): void {
    if (this._slaveSocket) return;

    dbg("Slave: listening on port", port);
    const sock = dgram.createSocket({ type: "udp4", reuseAddr: true });

    sock.on("message", (raw: Buffer) => {
      try {
        const data = JSON.parse(raw.toString());
        if (typeof data.bpm === "number" && data.bpm > 0) {
          if (data.bpm !== this._lastRecvBpm) {
            dbg("Slave: RX bpm =", data.bpm);
            this._lastRecvBpm = data.bpm;
          }
          this._lastRemoteBpm = data.bpm;
          onBpm(data.bpm);
        }
      } catch (_e) {
        dbg("Slave: malformed packet", raw.toString());
      }
    });

    sock.on("error", (err: Error) => {
      dbg("Slave: socket error:", err.message);
      this._slaveSocket = null;
    });

    sock.bind(port, () => {
      this._slaveSocket = sock;
      this._slavePort = port;
      dbg("Slave: bound to port", port);
    });
  }

  stopSlave(): void {
    if (this._slaveSocket) {
      dbg("Slave: stopping listener on port", this._slavePort);
      try {
        this._slaveSocket.close();
      } catch (_e) {
        // ignore
      }
      this._slaveSocket = null;
      this._slavePort = 0;
      this._lastRemoteBpm = null;
      this._lastRecvBpm = null;
    }
  }
}
