/**
 * AEMEATH LINK — CONFIGURAÇÃO DO SUPABASE
 *
 * Como preencher:
 * 1. Crie um projeto gratuito em https://supabase.com
 * 2. Vá em Project Settings -> API
 * 3. Copie "Project URL" e "anon public" key e cole abaixo.
 *
 * Obs: A chave "anon" é pública por design no Supabase — toda a segurança
 * é garantida pelas regras de Row Level Security (RLS) em supabase/schema.sql.
 */

const SUPABASE_CONFIG = {
  url: 'COLE_SUA_SUPABASE_URL_AQUI',        // Ex: https://abcdefghijklm.supabase.co
  anonKey: 'COLE_SUA_SUPABASE_ANON_KEY_AQUI' // Ex: eyJhbGciOiJIUzI1NiIsInR5cCI6...
};

let _supabaseClient = null;

/**
 * Verifica se as credenciais do Supabase já foram configuradas
 */
function isSupabaseConfigured() {
  return (
    Boolean(SUPABASE_CONFIG.url) &&
    Boolean(SUPABASE_CONFIG.anonKey) &&
    SUPABASE_CONFIG.url.startsWith('https://') &&
    !SUPABASE_CONFIG.url.includes('COLE_SUA') &&
    !SUPABASE_CONFIG.anonKey.includes('COLE_SUA') &&
    typeof window.supabase !== 'undefined'
  );
}

/**
 * Retorna a instância singleton do cliente Supabase
 */
function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!_supabaseClient) {
    _supabaseClient = window.supabase.createClient(
      SUPABASE_CONFIG.url,
      SUPABASE_CONFIG.anonKey,
      {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true
        }
      }
    );
  }
  return _supabaseClient;
}
