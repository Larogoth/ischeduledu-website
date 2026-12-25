declare module "pako" {
  export interface DeflateFunctionOptions { level?: number; strategy?: number }
  export function deflateRaw(data: Uint8Array, options?: DeflateFunctionOptions): Uint8Array;
  export function deflate(data: Uint8Array): Uint8Array;
  export function inflateRaw(data: Uint8Array): Uint8Array;
  export class Inflate {
    constructor(options?: { raw?: boolean });
    onData: (chunk: Uint8Array) => void;
    push(data: Uint8Array, last?: boolean): boolean;
    err: number;
  }
}
declare module "web-push" {
  const webpush: {
    setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
    sendNotification(device: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string, options: { TTL: number; urgency: string }): Promise<unknown>;
  };
  export default webpush;
}

declare module "*.ttf?url" {
  const url: string;
  export default url;
}
