/**
 * AEMEATH LINK — CONFIGURAÇÃO DO SUPABASE
 *
 * Usa exclusivamente a Project URL e a Publishable Key (pública e segura com RLS).
 * NUNCA coloque a Secret Key (sb_secret_...) em arquivos do frontend!
 */

const SUPABASE_CONFIG = {
  url: 'https://pxriybemryiksqdwhtxt.supabase.co',
  anonKey: 'sb_publishable_uVi_2y7OryeIBKvtHCXKzA_UbeIN4Yo'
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
          flowType: 'pkce',
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true
        }
      }
    );
  }
  return _supabaseClient;
}
