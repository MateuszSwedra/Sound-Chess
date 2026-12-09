import { createServer } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import osc from "osc";

const WS_PORT = Number(process.env.BRIDGE_PORT ?? 8787);
const OSC_HOST = process.env.SONIC_PI_HOST ?? "127.0.0.1";
const OSC_PORT = Number(process.env.SONIC_PI_PORT ?? 4560);

type ChessOscMessage = {
  address: string;
  args?: Array<string | number | boolean>;
};

const udpPort = new osc.UDPPort({
  localAddress: "127.0.0.1",
  localPort: 0,
  remoteAddress: OSC_HOST,
  remotePort: OSC_PORT,
  metadata: true,
});

udpPort.open();

udpPort.on("ready", () => {
  console.log(`[bridge] OSC → ${OSC_HOST}:${OSC_PORT}`);
});

udpPort.on("error", (...args: unknown[]) => {
  const err = args[0];
  const message = err instanceof Error ? err.message : String(err);
  console.error("[bridge] OSC error:", message);
});

function toOscArgs(args: Array<string | number | boolean> = []) {
  return args.map((value) => {
    if (typeof value === "number") {
      return Number.isInteger(value)
        ? { type: "i" as const, value }
        : { type: "f" as const, value };
    }
    if (typeof value === "boolean") {
      return { type: value ? ("T" as const) : ("F" as const) };
    }
    return { type: "s" as const, value: String(value) };
  });
}

function sendOsc(message: ChessOscMessage) {
  if (!message.address?.startsWith("/")) {
    console.warn("[bridge] invalid OSC address:", message.address);
    return;
  }

  udpPort.send({
    address: message.address,
    args: toOscArgs(message.args),
  });
}

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Sound Chess OSC bridge\n");
});

const wss = new WebSocketServer({ server: httpServer });

wss.on("connection", (socket: WebSocket) => {
  console.log("[bridge] client connected");
  socket.send(JSON.stringify({ type: "hello", osc: `${OSC_HOST}:${OSC_PORT}` }));

  socket.on("message", (raw) => {
    try {
      const data = JSON.parse(String(raw)) as ChessOscMessage;
      sendOsc(data);
    } catch (err) {
      console.error("[bridge] bad message:", err);
    }
  });

  socket.on("close", () => {
    console.log("[bridge] client disconnected");
  });
});

httpServer.listen(WS_PORT, "127.0.0.1", () => {
  console.log(`[bridge] WebSocket ws://127.0.0.1:${WS_PORT}`);
});
