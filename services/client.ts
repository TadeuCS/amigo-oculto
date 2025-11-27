import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Substitua pelos dados do seu projeto Supabase
// Você pode obter esses dados em "Project Settings > API" no painel do Supabase
const SUPABASE_URL: string = 'https://kvojlhxwmussymtvzjex.supabase.co'; 
const SUPABASE_KEY: string = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2b2psaHh3bXVzc3ltdHZ6amV4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQxOTExNjIsImV4cCI6MjA3OTc2NzE2Mn0.0LLu1gZnjNUTLT7yn-yu5YBRzLSmh9CQqOMT1-PuC7M';

let supabaseInstance: SupabaseClient | null = null;

// Verifica se as chaves foram alteradas dos valores padrão
if (SUPABASE_URL && SUPABASE_URL !== 'SUA_URL_SUPABASE' && SUPABASE_KEY && SUPABASE_KEY !== 'SUA_ANON_KEY_SUPABASE') {
  try {
    supabaseInstance = createClient(SUPABASE_URL, SUPABASE_KEY);
  } catch (error) {
    console.error("Erro ao inicializar Supabase:", error);
  }
} else {
  console.warn("Supabase não configurado. O aplicativo funcionará em modo LocalStorage (apenas neste navegador). Configure services/client.ts para persistência na nuvem.");
}

export const supabase = supabaseInstance;