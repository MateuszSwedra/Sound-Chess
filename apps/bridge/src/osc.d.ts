declare module "osc" {
  type OscArg =
    | { type: "i" | "f" | "s"; value: number | string }
    | { type: "T" | "F" };

  type OscMessage = {
    address: string;
    args?: OscArg[];
  };

  class UDPPort {
    constructor(options: {
      localAddress?: string;
      localPort?: number;
      remoteAddress?: string;
      remotePort?: number;
      metadata?: boolean;
    });
    open(): void;
    send(message: OscMessage): void;
    on(event: "ready" | "error" | "message", listener: (...args: unknown[]) => void): void;
  }

  const osc: {
    UDPPort: typeof UDPPort;
  };

  export default osc;
}
