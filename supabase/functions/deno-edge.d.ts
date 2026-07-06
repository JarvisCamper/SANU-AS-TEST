declare namespace Deno {
  export interface Env {
    get(key: string): string | undefined;
  }

  export const env: Env;

  export interface Conn {
    readonly readable: ReadableStream<Uint8Array>;
    readonly writable: WritableStream<Uint8Array>;
    close(): void;
  }

  export function connectTls(options: { hostname: string; port: number }): Promise<Conn>;
  export function connect(options: { hostname: string; port: number }): Promise<Conn>;
  export function startTls(conn: Conn, options: { hostname: string }): Promise<Conn>;

  export function serve(
    handler: (request: Request) => Response | Promise<Response>,
  ): void;
}

declare const EdgeRuntime: {
  waitUntil: (promise: Promise<unknown>) => void;
} | undefined;

declare module "https://esm.sh/@supabase/supabase-js@2.45.0" {
  export function createClient(url: string, key: string, options?: unknown): any;
}

