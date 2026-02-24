declare module '@neondatabase/serverless' {
  export function createPool(connectionString?: string): any;
  export type Pool = any;
}

declare module 'node-fetch' {
  const fetch: any;
  export default fetch;
}

declare module '@vercel/node' {
  export type VercelRequest = any;
  export type VercelResponse = any;
}

interface ImportMetaEnv {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_ANON_KEY_ALT?: string;
  NEON_DATABASE_URL?: string;
  [key: string]: any;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
