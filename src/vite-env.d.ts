/// <reference types="vite/client" />

declare module '@supabase/supabase-js' {
  export function createClient(url: string, anonKey: string, options?: any): any;
}
