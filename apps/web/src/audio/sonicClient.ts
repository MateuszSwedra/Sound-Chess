export type SonicConnectionState = "connecting" | "connected" | "disconnected";

type Listener = (state: SonicConnectionState) => void;

class SonicClient {
  private socket: WebSocket | null = null;
  private state: SonicConnectionState = "disconnected";
  private listeners = new Set<Listener>();
  private reconnectTimer: number | null = null;
  private shouldReconnect = true;

  connect() {
    this.shouldReconnect = true;
    this.open();
  }

  disconnect() {
    this.shouldReconnect = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.socket?.close();
    this.socket = null;
    this.setState("disconnected");
  }

  getState() {
    return this.state;
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  send(address: string, args: Array<string | number | boolean> = []) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.socket.send(JSON.stringify({ address, args }));
    return true;
  }

  private open() {
    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.setState("connecting");
    const url = import.meta.env.DEV
      ? "ws://127.0.0.1:8787"
      : `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws`;
    const socket = new WebSocket(url);
    this.socket = socket;

    socket.addEventListener("open", () => {
      if (this.socket === socket) {
        this.setState("connected");
      }
    });

    socket.addEventListener("close", () => {
      if (this.socket === socket) {
        this.socket = null;
        this.setState("disconnected");
        this.scheduleReconnect();
      }
    });

    socket.addEventListener("error", () => {
      socket.close();
    });
  }

  private scheduleReconnect() {
    if (!this.shouldReconnect || this.reconnectTimer !== null) {
      return;
    }
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.open();
    }, 1500);
  }

  private setState(state: SonicConnectionState) {
    this.state = state;
    for (const listener of this.listeners) {
      listener(state);
    }
  }
}

export const sonicClient = new SonicClient();

export function squareToMidi(square: string): number {
  const file = square.charCodeAt(0) - "a".charCodeAt(0);
  const rank = Number(square[1]) - 1;
  return 48 + file + rank * 2;
}

export function pieceCode(piece: string): number {
  const map: Record<string, number> = {
    p: 1,
    n: 2,
    b: 3,
    r: 4,
    q: 5,
    k: 6,
  };
  return map[piece] ?? 0;
}

export function colorCode(color: string): number {
  return color === "w" ? 0 : 1;
}
