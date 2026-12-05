/**
 * AEMEATH LINK — CAMADA DE AUTENTICAÇÃO, BANCO DE DADOS E STORAGE (SUPABASE)
 */

const AuthDB = (() => {
  const USERNAME_REGEX = /^[a-z0-9._-]{3,30}$/;
  const RESERVED_USERNAMES = [
    'admin', 'api', 'app', 'auth', 'css', 'js', 'assets', 'logo', 'wallpaper', 'supabase',
    'login', 'signup', 'register', 'logout', 'settings', 'dashboard',
    'index', 'index.html', 'privacy', 'privacidade', 'privacidade.html',
    'terms', 'termos', 'termos.html', 'support', 'help'
  ];

  function sanitizeUsername(raw) {
    return (raw || '')
      .trim()
      .replace(/^@+/, '')
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
  }

  function validateUsername(raw) {
    const clean = sanitizeUsername(raw);
    if (!clean || clean.length < 3) {
      return { valid: false, clean, message: 'O @usuário precisa ter pelo menos 3 caracteres.' };
    }
    if (clean.length > 30) {
      return { valid: false, clean, message: 'O @usuário pode ter no máximo 30 caracteres.' };
    }
    if (!USERNAME_REGEX.test(clean)) {
      return { valid: false, clean, message: 'Use apenas letras minúsculas, números, ponto, _ ou -.' };
    }
    if (RESERVED_USERNAMES.includes(clean)) {
      return { valid: false, clean, message: 'Este nome de usuário é reservado pelo sistema.' };
    }
    return { valid: true, clean, message: '' };
  }

  /**
   * Valida força mínima da senha (8+ caracteres, letra, número e caractere especial)
   */
  function validatePasswordStrength(password) {
    if (!password || password.length < 8) {
      return { valid: false, message: 'A senha precisa ter no mínimo 8 caracteres.' };
    }
    if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password) || !/[^a-zA-Z0-9\s]/.test(password)) {
      return { valid: false, message: 'A senha deve conter letras, números e pelo menos 1 caractere especial (ex.: !@#$%).' };
    }
    if (password.length > 128) {
      return { valid: false, message: 'A senha pode ter no máximo 128 caracteres.' };
    }
    return { valid: true, message: '' };
  }

  /**
   * Mapeia linha do PostgreSQL (snake_case) para o estado da UI (camelCase)
   */
  function mapDbToState(dbProfile, dbLinks = []) {
    return {
      profile: {
        id: dbProfile.id,
        name: dbProfile.name || '',
        handle: dbProfile.username || '',
        bio: dbProfile.bio || '',
        avatarUrl: dbProfile.avatar_url || '',
        avatarFrame: dbProfile.avatar_frame || 'frame-hologram',
        mascotStatus: dbProfile.mascot_status || 'gif:happy Online'
      },
      settings: {
        theme: dbProfile.theme || 'cyber-neon',
        buttonShape: dbProfile.button_shape || 'rounded-pill',
        wallpaper: dbProfile.wallpaper_url || 'none',
        wallpaperBlur: Number(dbProfile.wallpaper_blur ?? 0),
        wallpaperOverlay: Number(dbProfile.wallpaper_overlay ?? 40),
        bgEffect: dbProfile.bg_effect || 'none',
        cardOpacity: Number(dbProfile.card_opacity ?? 85),
        fontStyle: dbProfile.font_style || 'modern',
        featuredMediaUrl: dbProfile.featured_media_url || ''
      },
      links: (dbLinks || []).map((l, idx) => ({
        id: l.id,
        title: l.title || '',
        url: l.url || '',
        subtitle: l.subtitle || '',
        icon: l.icon || '',
        category: l.category || '',
        linkType: l.link_type === 'copy' ? 'copy' : 'url',
        copyValue: l.copy_value || '',
        displayMode: l.display_mode === 'carousel' ? 'carousel' : 'list',
        expiresAt: l.expires_at || null,
        highlight: Boolean(l.highlight),
        active: l.active !== false,
        position: typeof l.position === 'number' ? l.position : idx,
        clicks: Number(l.clicks || 0)
      }))
    };
  }

  /**
   * Verifica se o @usuario está disponível no banco
   */
  async function checkUsernameAvailable(rawUsername, excludeUserId = null) {
    const client = getSupabaseClient();
    if (!client) return { available: true, clean: sanitizeUsername(rawUsername) };

    const check = validateUsername(rawUsername);
    if (!check.valid) {
      return { available: false, clean: check.clean, message: check.message };
    }

    let query = client
      .from('profiles')
      .select('id')
      .eq('username', check.clean)
      .limit(1);

    if (excludeUserId) {
      query = query.neq('id', excludeUserId);
    }

    const { data, error } = await query;
    if (error) {
      return { available: false, clean: check.clean, message: 'Erro ao verificar disponibilidade.' };
    }

    const taken = Array.isArray(data) && data.length > 0;
    return {
      available: !taken,
      clean: check.clean,
      message: taken ? `O @${check.clean} já está em uso.` : `@${check.clean} está disponível!`
    };
  }

  /* ======================== AUTENTICAÇÃO ======================== */

  async function signUpWithEmail(email, password, rawUsername) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase não configurado.');

    const availability = await checkUsernameAvailable(rawUsername);
    if (!availability.available) {
      throw new Error(availability.message || 'Nome de usuário indisponível.');
    }

    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { username: availability.clean },
        emailRedirectTo: `${window.location.origin}/`
      }
    });

    if (error) throw error;
    return data;
  }

  async function signInWithEmail(email, password) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase não configurado.');

    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password
    });

    if (error) throw error;
    return data;
  }

  async function signInWithOAuth(provider) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase não configurado.');

    const redirectTo = `${window.location.origin}${window.location.pathname.replace(/\/index\.html$/, '') || '/'}`;
    const { data, error } = await client.auth.signInWithOAuth({
      provider, // 'google' ou 'discord'
      options: { redirectTo }
    });

    if (error) throw error;
    return data;
  }

  async function sendPasswordReset(email) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase não configurado.');

    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/?recovery=1`
    });
    if (error) throw error;
  }

  /**
   * Atualiza ou define a senha do usuário atual (usado no Reset de Senha e na aba Conta)
   */
  async function updatePassword(newPassword) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase não configurado.');

    const check = validatePasswordStrength(newPassword);
    if (!check.valid) throw new Error(check.message);

    const { data, error } = await client.auth.updateUser({ password: newPassword });
    if (error) throw error;
    return data;
  }

  /**
   * Exclui permanentemente a conta e todos os dados do usuário logado (LGPD/GDPR)
   */
  async function deleteOwnAccount() {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase não configurado.');

    const session = await getSession();
    if (session && session.user && session.user.id) {
      await Promise.all([
        cleanupUnusedMedia(session.user.id, 'avatars', []),
        cleanupUnusedMedia(session.user.id, 'wallpapers', []),
        cleanupUnusedMedia(session.user.id, 'icons', [])
      ]);
    }

    const { error } = await client.rpc('delete_own_account');
    if (error) throw error;
    await client.auth.signOut();
  }

  async function signOut() {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) throw error;
  }

  async function getSession() {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data, error } = await client.auth.getSession();
    if (error) return null;
    return data.session;
  }

  /**
   * Lista todas as identidades/provedores vinculados à conta atual (email, google, discord)
   */
  async function getUserIdentities() {
    const client = getSupabaseClient();
    if (!client) return [];
    const { data, error } = await client.auth.getUserIdentities();
    if (error) throw error;
    return (data && data.identities) ? data.identities : [];
  }

  /**
   * Vincula um novo provedor OAuth (Google ou Discord) à conta já logada
   */
  async function linkProvider(provider) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase não configurado.');

    const base = `${window.location.origin}${window.location.pathname.replace(/\/index\.html$/, '') || '/'}`;
    const redirectTo = `${base}?linked=${encodeURIComponent(provider)}`;

    const { data, error } = await client.auth.linkIdentity({
      provider,
      options: { redirectTo }
    });

    if (error) throw error;
    return data;
  }

  /**
   * Desvincula um provedor OAuth da conta atual (exige manter ao menos 1 método ativo)
   */
  async function unlinkIdentity(identity) {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase não configurado.');

    const { data, error } = await client.auth.unlinkIdentity(identity);
    if (error) throw error;
    return data;
  }

  function onAuthStateChange(callback) {
    const client = getSupabaseClient();
    if (!client) return { data: { subscription: { unsubscribe() {} } } };
    return client.auth.onAuthStateChange(callback);
  }

  /* ======================== LEITURA DE DADOS ======================== */

  async function fetchPublicProfileByUsername(rawUsername) {
    const client = getSupabaseClient();
    if (!client) return null;

    const clean = sanitizeUsername(rawUsername);
    if (!clean) return null;

    const { data: profile, error: profErr } = await client
      .from('profiles')
      .select('*')
      .eq('username', clean)
      .maybeSingle();

    if (profErr || !profile) return null;

    const { data: links, error: linksErr } = await client
      .from('links')
      .select('*')
      .eq('profile_id', profile.id)
      .order('position', { ascending: true });

    if (linksErr) {
      console.error('Erro ao buscar links públicos:', linksErr);
    }

    return mapDbToState(profile, links || []);
  }

  async function fetchOwnerData(userId) {
    const client = getSupabaseClient();
    if (!client || !userId) return null;

    // Pequena espera/retry caso o trigger de novo usuário esteja finalizando no banco
    let profile = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (!error && data) {
        profile = data;
        break;
      }
      await new Promise(r => setTimeout(r, 350));
    }

    if (!profile) return null;

    const { data: links } = await client
      .from('links')
      .select('*')
      .eq('profile_id', userId)
      .order('position', { ascending: true });

    return mapDbToState(profile, links || []);
  }

  /* ======================== ESCRITA DE DADOS ======================== */

  async function saveProfileAndSettings(userId, state) {
    const client = getSupabaseClient();
    if (!client || !userId) return { ok: false };

    const cleanHandle = sanitizeUsername(state.profile.handle);
    const payload = {
      name: state.profile.name || '',
      bio: state.profile.bio || '',
      avatar_url: state.profile.avatarUrl || '',
      avatar_frame: state.profile.avatarFrame || 'frame-hologram',
      mascot_status: state.profile.mascotStatus || 'gif:happy Online',
      theme: state.settings.theme || 'cyber-neon',
      button_shape: state.settings.buttonShape || 'rounded-pill',
      wallpaper_url: state.settings.wallpaper || 'none',
      wallpaper_blur: Number(state.settings.wallpaperBlur || 0),
      wallpaper_overlay: Number(state.settings.wallpaperOverlay || 40),
      bg_effect: state.settings.bgEffect || 'none',
      card_opacity: Math.max(25, Math.min(100, Number(state.settings.cardOpacity ?? 85))),
      font_style: state.settings.fontStyle || 'modern',
      featured_media_url: state.settings.featuredMediaUrl || ''
    };

    if (cleanHandle && USERNAME_REGEX.test(cleanHandle)) {
      payload.username = cleanHandle;
    }

    const { error } = await client
      .from('profiles')
      .update(payload)
      .eq('id', userId);

    if (error) {
      if (error.code === '23505') {
        throw new Error(`O nome @${cleanHandle} já está sendo usado por outra conta.`);
      }
      throw error;
    }
    return { ok: true };
  }

  function isMissingDisplayModeColumnError(error) {
    if (!error) return false;
    const msg = `${error.message || ''} ${error.details || ''} ${error.hint || ''}`.toLowerCase();
    return msg.includes('display_mode') && (error.code === '42703' || error.code === 'PGRST204' || msg.includes('column') || msg.includes('schema cache'));
  }

  async function createLink(userId, linkObj, position = 0) {
    const client = getSupabaseClient();
    if (!client || !userId) return null;

    const displayMode = linkObj.displayMode === 'carousel' ? 'carousel' : 'list';
    const basePayload = {
      profile_id: userId,
      title: linkObj.title,
      url: linkObj.linkType === 'copy' ? '' : (linkObj.url || ''),
      subtitle: linkObj.subtitle || '',
      icon: linkObj.icon || '',
      category: linkObj.category || '',
      link_type: linkObj.linkType === 'copy' ? 'copy' : 'url',
      copy_value: linkObj.linkType === 'copy' ? (linkObj.copyValue || '') : '',
      display_mode: displayMode,
      expires_at: linkObj.expiresAt || null,
      highlight: Boolean(linkObj.highlight),
      active: linkObj.active !== false,
      position
    };

    let { data, error } = await client
      .from('links')
      .insert(basePayload)
      .select()
      .single();

    if (error && isMissingDisplayModeColumnError(error)) {
      if (displayMode === 'carousel') {
        throw new Error('Execute o script supabase/v3-carousel-upgrade.sql no SQL Editor do Supabase para salvar links no Carrossel 3D.');
      }
      const fallbackPayload = { ...basePayload };
      delete fallbackPayload.display_mode;
      const retry = await client.from('links').insert(fallbackPayload).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    return data;
  }

  async function updateLink(linkId, linkObj) {
    const client = getSupabaseClient();
    if (!client || !linkId) return null;

    const displayMode = linkObj.displayMode === 'carousel' ? 'carousel' : 'list';
    const basePayload = {
      title: linkObj.title,
      url: linkObj.linkType === 'copy' ? '' : (linkObj.url || ''),
      subtitle: linkObj.subtitle || '',
      icon: linkObj.icon || '',
      category: linkObj.category || '',
      link_type: linkObj.linkType === 'copy' ? 'copy' : 'url',
      copy_value: linkObj.linkType === 'copy' ? (linkObj.copyValue || '') : '',
      display_mode: displayMode,
      expires_at: linkObj.expiresAt || null,
      highlight: Boolean(linkObj.highlight),
      active: linkObj.active !== false
    };

    let { data, error } = await client
      .from('links')
      .update(basePayload)
      .eq('id', linkId)
      .select()
      .single();

    if (error && isMissingDisplayModeColumnError(error)) {
      if (displayMode === 'carousel') {
        throw new Error('Execute o script supabase/v3-carousel-upgrade.sql no SQL Editor do Supabase para salvar links no Carrossel 3D.');
      }
      const fallbackPayload = { ...basePayload };
      delete fallbackPayload.display_mode;
      const retry = await client.from('links').update(fallbackPayload).eq('id', linkId).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) throw error;
    return data;
  }

  async function deleteLink(linkId) {
    const client = getSupabaseClient();
    if (!client || !linkId) return;
    const { error } = await client.from('links').delete().eq('id', linkId);
    if (error) throw error;
  }

  async function updateLinksOrder(links) {
    const client = getSupabaseClient();
    if (!client || !Array.isArray(links)) return;

    await Promise.all(
      links.map((link, index) =>
        client.from('links').update({ position: index }).eq('id', link.id)
      )
    );
  }

  async function incrementLinkClick(linkId) {
    const client = getSupabaseClient();
    if (!client || !linkId) return;
    try {
      await client.rpc('increment_link_click', { link_uuid: linkId });
    } catch (err) {
      console.warn('Falha silenciosa ao registrar clique:', err);
    }
  }

  /* ======================== HISTÓRICO DE VISITANTES LOGADOS ======================== */

  async function recordProfileVisit(targetProfileId) {
    const client = getSupabaseClient();
    if (!client || !targetProfileId) return;
    try {
      await client.rpc('record_profile_visit', { target_profile_id: targetProfileId });
    } catch (err) {
      console.warn('Falha silenciosa ao registrar visita:', err);
    }
  }

  async function fetchRecentVisitors(profileId, limit = 25) {
    const client = getSupabaseClient();
    if (!client || !profileId) return { items: [], missingTable: false };
    try {
      const { data, error } = await client
        .from('profile_visits')
        .select('id, visited_at, visitor_id, visitor:profiles!profile_visits_visitor_id_fkey(username, name, avatar_url)')
        .eq('profile_id', profileId)
        .order('visited_at', { ascending: false })
        .limit(limit);

      if (error) {
        if (error.code === '42P01' || (error.message && error.message.includes('profile_visits'))) {
          return { items: [], missingTable: true };
        }
        throw error;
      }
      return { items: data || [], missingTable: false };
    } catch (err) {
      console.warn('Erro ao buscar visitantes recentes:', err);
      return { items: [], missingTable: false };
    }
  }

  async function clearProfileVisits(profileId) {
    const client = getSupabaseClient();
    if (!client || !profileId) return;
    const { error } = await client
      .from('profile_visits')
      .delete()
      .eq('profile_id', profileId);
    if (error) throw error;
  }

  /* ======================== STORAGE (AVATAR, WALLPAPER E GIFS) ======================== */

  const ALLOWED_MEDIA_MIME = ['image/gif', 'image/png', 'image/jpeg', 'image/webp'];

  async function uploadMedia(userId, file, folder = 'general') {
    const client = getSupabaseClient();
    if (!client || !userId || !file) return null;

    if (!ALLOWED_MEDIA_MIME.includes(file.type)) {
      throw new Error('Formato não permitido. Envie apenas PNG, JPG, WebP ou GIF.');
    }

    if (file.size > 10 * 1024 * 1024) {
      throw new Error('O arquivo deve ter no máximo 10MB.');
    }

    const extMap = { 'image/gif': 'gif', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
    const ext = extMap[file.type] || 'png';
    const filePath = `${userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: uploadErr } = await client.storage
      .from('media')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type || undefined
      });

    if (uploadErr) throw uploadErr;

    const { data } = client.storage.from('media').getPublicUrl(filePath);
    return data.publicUrl;
  }

  /**
   * Extrai o caminho interno no bucket "media" a partir de uma URL pública do Supabase Storage
   */
  function extractStorageMediaPath(publicUrl) {
    if (!publicUrl || typeof publicUrl !== 'string') return null;
    const marker = '/storage/v1/object/public/media/';
    const idx = publicUrl.indexOf(marker);
    if (idx === -1) return null;
    const rawPath = publicUrl.slice(idx + marker.length).split('?')[0];
    try {
      return decodeURIComponent(rawPath);
    } catch (_) {
      return rawPath;
    }
  }

  /**
   * Mantém apenas os arquivos em uso na pasta informada (avatars, wallpapers ou icons)
   * e remove todos os arquivos antigos/não utilizados do usuário no bucket "media"
   */
  async function cleanupUnusedMedia(userId, folder, keepUrls = []) {
    const client = getSupabaseClient();
    const allowedFolders = ['avatars', 'wallpapers', 'icons'];
    if (!client || !userId || !allowedFolders.includes(folder)) return 0;

    const keepPaths = new Set(
      (keepUrls || [])
        .map(extractStorageMediaPath)
        .filter(Boolean)
    );

    const folderPrefix = `${userId}/${folder}`;

    try {
      const { data: items, error: listErr } = await client.storage
        .from('media')
        .list(folderPrefix, { limit: 100 });

      if (listErr || !Array.isArray(items) || items.length === 0) return 0;

      const toRemove = items
        .filter(item => item && item.name && item.name !== '.emptyFolderPlaceholder')
        .map(item => `${folderPrefix}/${item.name}`)
        .filter(fullPath => fullPath.startsWith(`${folderPrefix}/`) && !keepPaths.has(fullPath));

      if (toRemove.length === 0) return 0;

      const { error: removeErr } = await client.storage.from('media').remove(toRemove);
      if (removeErr) {
        console.warn(`Não foi possível limpar mídia antiga em ${folder}:`, removeErr.message || removeErr);
        return 0;
      }
      return toRemove.length;
    } catch (err) {
      console.warn(`Falha ao varrer mídia antiga em ${folder}:`, err);
      return 0;
    }
  }

  return {
    sanitizeUsername,
    validateUsername,
    validatePasswordStrength,
    checkUsernameAvailable,
    signUpWithEmail,
    signInWithEmail,
    signInWithOAuth,
    sendPasswordReset,
    updatePassword,
    deleteOwnAccount,
    signOut,
    getSession,
    getUserIdentities,
    linkProvider,
    unlinkIdentity,
    onAuthStateChange,
    fetchPublicProfileByUsername,
    fetchOwnerData,
    saveProfileAndSettings,
    createLink,
    updateLink,
    deleteLink,
    updateLinksOrder,
    incrementLinkClick,
    recordProfileVisit,
    fetchRecentVisitors,
    clearProfileVisits,
    uploadMedia,
    cleanupUnusedMedia
  };
})();
