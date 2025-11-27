import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Obtém as credenciais do Supabase das variáveis de ambiente
// Configure no arquivo .env: VITE_SUPABASE_URL e VITE_SUPABASE_KEY
const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY || '';

let supabaseInstance: SupabaseClient | null = null;

// Verifica se as chaves foram configuradas
if (SUPABASE_URL && SUPABASE_KEY) {
  try {
    supabaseInstance = createClient(SUPABASE_URL, SUPABASE_KEY);
  } catch (error) {
    console.error("Erro ao inicializar Supabase:", error);
  }
} else {
  console.warn("Supabase não configurado. O aplicativo funcionará em modo LocalStorage (apenas neste navegador). Configure as variáveis de ambiente VITE_SUPABASE_URL e VITE_SUPABASE_KEY.");
}

export const supabase = supabaseInstance;