/**
 * AEMEATH LINK — APLICAÇÃO PRINCIPAL
 * Sistema de Contas (Supabase Auth OAuth: Google, Discord, Twitch e GitHub),
 * Banco de Dados PostgreSQL, Storage para GIFs/Imagens,
 * Roteamento /@usuario e ?u=usuario, Painel Lateral em Tempo Real.
 */

const STORAGE_KEY = 'aemeath_link_data_v1';
const PROFILES_STORAGE_KEY = 'aemeath_link_profiles_v1';
const USERNAME_COOLDOWN_DAYS = 7;
const USERNAME_COOLDOWN_MS = USERNAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

// Estado inicial limpo
const CLEAN_INITIAL_DATA = {
  profile: {
    id: null,
    name: '',
    handle: '',
    usernameChangedAt: null,
    bio: '',
    avatarUrl: '',
    avatarFrame: 'frame-hologram',
    mascotStatus: 'gif:happy Online'
  },
  settings: {
    theme: 'cyber-neon',
    buttonShape: 'rounded-pill',
    wallpaper: 'none',
    wallpaperBlur: 0,
    wallpaperOverlay: 40,
    bgEffect: 'none',
    cardOpacity: 85,
    fontStyle: 'cyber',
    featuredMediaUrl: '',
    featuredMediaPosition: 'below',
    featuredMediaCompact: true
  },
  links: []
};

// Estado de Execução Global
let appState = JSON.parse(JSON.stringify(CLEAN_INITIAL_DATA));
let currentSession = null;
let isLocalFallbackMode = false;
let isOwnerViewing = false;
let viewingUsername = null;
let profileSyncTimer = null;
let authBootstrapped = false;
let loadedDashboardUserId = null;
let lastAdminTab = 'tab-links';
let hasPendingLinkIconUpload = false;
let adminLinksFilter = 'all';

const CAROUSEL_AUTOPLAY_MS = 3600;

const carousel3dState = {
  links: [],
  activeIndex: 0,
  hoverDir: 0,
  hoverTimer: null,
  repeatTimer: null,
  autoPlayTimer: null,
  hoverPaused: false,
  focusPaused: false,
  touchPaused: false,
  stageBound: false,
  touchStartX: null,
  touchStartY: null,
  wheelCooldown: 0
};

/* ========================================================
   ROTEAMENTO: EXTRAI USUARIO DA URL (/usuario, /@usuario OU ?u=usuario)
   ======================================================== */
function getRequestedUsernameFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const queryUser = params.get('u');
  if (queryUser && queryUser.trim() !== '') {
    return AuthDB.sanitizeUsername(queryUser);
  }

  // Suporte a URL limpa: /username (e também /@username por compatibilidade)
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!path || path.toLowerCase() === 'index.html') return null;

  // Ignora subcaminhos internos
  const firstSegment = path.split('/')[0];
  if (['css', 'js', 'assets', 'aemeath', 'logo', 'wallpaper', 'supabase'].includes(firstSegment.toLowerCase())) {
    return null;
  }

  return AuthDB.sanitizeUsername(firstSegment);
}

function isLocalhostEnv() {
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || window.location.protocol === 'file:';
}

function buildPublicUrlForHandle(rawHandle) {
  const handle = AuthDB.sanitizeUsername(rawHandle);
  const origin = window.location.origin;

  if (!handle) return `${origin}/`;
  if (isLocalhostEnv()) {
    return `${origin}/?u=${encodeURIComponent(handle)}`;
  }
  return `${origin}/${encodeURIComponent(handle)}`;
}

function buildPublicPathForHandle(rawHandle) {
  const handle = AuthDB.sanitizeUsername(rawHandle);
  if (!handle) return '/';
  if (isLocalhostEnv()) {
    return `/?u=${encodeURIComponent(handle)}`;
  }
  return `/${encodeURIComponent(handle)}`;
}

function getPublicPageUrl() {
  const handle = appState.profile && appState.profile.handle
    ? AuthDB.sanitizeUsername(appState.profile.handle)
    : '';
  return buildPublicUrlForHandle(handle);
}

/* ========================================================
   CONTROLE DE TELAS (LOADING / AUTH / 404 / PROFILE)
   ======================================================== */
function setActiveView(viewName) {
  const loadingView = document.getElementById('loadingView');
  const authView = document.getElementById('authView');
  const notFoundView = document.getElementById('notFoundView');
  const pageWrapper = document.getElementById('pageWrapper');

  const navActions = document.getElementById('navActions');
  const sharePageBtn = document.getElementById('sharePageBtn');
  const openAdminBtn = document.getElementById('openAdminBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const visitorCreateBtn = document.getElementById('visitorCreateBtn');

  if (loadingView) loadingView.style.display = viewName === 'loading' ? 'flex' : 'none';
  if (authView) authView.style.display = viewName === 'auth' ? 'flex' : 'none';
  if (notFoundView) notFoundView.style.display = viewName === 'not-found' ? 'flex' : 'none';
  if (pageWrapper) pageWrapper.style.display = viewName === 'profile' ? 'flex' : 'none';

  document.body.classList.toggle('auth-screen-active', viewName === 'auth');
  document.body.classList.toggle('viewing-public-profile', viewName === 'profile');

  if (viewName !== 'profile') {
    closeAdminModal(false);
    stopCarouselHoverScroll();
    stopCarouselAutoPlay();
    renderFeaturedMedia('');
    document.body.classList.remove('font-style-modern', 'font-style-cyber', 'font-style-elegant');
    document.body.classList.add('font-style-cyber');
    document.documentElement.style.removeProperty('--card-alpha');
    stopBgEffectAnimation();
    document.documentElement.setAttribute('data-theme', 'cyber-neon');
    document.documentElement.setAttribute('data-theme-mode', 'dark');
    if (viewName === 'auth') {
      applyAuthScreenWallpaper();
      initLivepixWidgetState();
    } else {
      clearWallpaperVisual();
    }
  }

  if (viewName === 'profile') {
    if (navActions) navActions.style.display = 'flex';
    if (sharePageBtn) sharePageBtn.style.display = 'flex';
    if (openAdminBtn) openAdminBtn.style.display = isOwnerViewing ? 'flex' : 'none';
    if (logoutBtn) logoutBtn.style.display = (isOwnerViewing && (currentSession || isLocalFallbackMode)) ? 'flex' : 'none';
    if (visitorCreateBtn) visitorCreateBtn.style.display = !isOwnerViewing ? 'flex' : 'none';
  } else if (viewName === 'not-found') {
    if (navActions) navActions.style.display = 'flex';
    if (sharePageBtn) sharePageBtn.style.display = 'none';
    if (openAdminBtn) openAdminBtn.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (visitorCreateBtn) visitorCreateBtn.style.display = 'flex';
  } else {
    if (navActions) navActions.style.display = 'none';
    if (sharePageBtn) sharePageBtn.style.display = 'none';
    if (openAdminBtn) openAdminBtn.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (visitorCreateBtn) visitorCreateBtn.style.display = 'none';
  }

  refreshLucideIcons();
}

const LIVEPIX_PREF_KEY = 'aemeath_livepix_widget_state';
let livepixSlowTimer = null;

function resetLivepixSkeletonUi(isSlowOrError = false) {
  const skeleton = document.getElementById('livepixSkeleton');
  const qrPlaceholder = document.getElementById('livepixSkeletonQr');
  const textEl = document.getElementById('livepixSkeletonText');
  const slowActions = document.getElementById('livepixSlowActions');
  if (!skeleton) return;

  skeleton.style.display = 'flex';
  if (qrPlaceholder) qrPlaceholder.style.display = isSlowOrError ? 'none' : 'block';
  if (textEl) {
    textEl.textContent = isSlowOrError
      ? 'Demorando para carregar o QR Code LivePix.'
      : 'Carregando QR Code LivePix...';
  }
  if (slowActions) slowActions.style.display = isSlowOrError ? 'flex' : 'none';
}

function loadLivepixIframe(forceReload = false) {
  const iframe = document.getElementById('livepixIframe');
  if (!iframe || !iframe.dataset.src) return;
  if (!forceReload && iframe.getAttribute('src')) return;

  if (livepixSlowTimer) {
    clearTimeout(livepixSlowTimer);
    livepixSlowTimer = null;
  }

  iframe.classList.remove('is-loaded');
  resetLivepixSkeletonUi(false);

  const baseSrc = iframe.dataset.src;
  const targetSrc = forceReload
    ? `${baseSrc}${baseSrc.includes('?') ? '&' : '?'}r=${Date.now()}`
    : baseSrc;
  iframe.setAttribute('src', targetSrc);

  // Não esconde o skeleton como carregado no timeout: exibe opção de tentar novamente ou abrir fora
  livepixSlowTimer = setTimeout(() => {
    if (!iframe.classList.contains('is-loaded')) {
      resetLivepixSkeletonUi(true);
    }
  }, 6000);
}

function setLivepixWidgetExpanded(expanded, persist = false) {
  const card = document.getElementById('livepixSupportCard');
  const expandBtn = document.getElementById('btnExpandLivepix');
  const toggleBtn = document.getElementById('btnToggleLivepix');
  if (!card || !expandBtn) return;

  const isExpanded = Boolean(expanded);
  card.style.display = isExpanded ? 'flex' : 'none';
  expandBtn.style.display = isExpanded ? 'none' : 'inline-flex';
  expandBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  if (toggleBtn) toggleBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');

  if (isExpanded) {
    loadLivepixIframe(false);
  }

  if (persist) {
    try {
      localStorage.setItem(LIVEPIX_PREF_KEY, isExpanded ? 'expanded' : 'minimized');
    } catch (_) {}
  }
}

function initLivepixWidgetState() {
  // Inicia sempre recolhido por padrão (e sempre recolhido no mobile para não cobrir conteúdo)
  let saved = 'minimized';
  try {
    saved = localStorage.getItem(LIVEPIX_PREF_KEY) || 'minimized';
  } catch (_) {}
  const shouldExpand = saved === 'expanded' && window.innerWidth >= 1120;
  setLivepixWidgetExpanded(shouldExpand, false);
}

function applyAuthScreenWallpaper() {
  const layer = document.getElementById('wallpaperLayer');
  const overlayEl = document.getElementById('wallpaperOverlay');
  if (layer) {
    layer.style.backgroundImage = 'url("/Wallpaper/Wallpaper.jpg")';
    layer.style.backgroundPosition = 'center 22%';
    layer.style.filter = 'none';
    layer.classList.add('active');
  }
  if (overlayEl) {
    overlayEl.style.backgroundColor = 'rgba(8, 6, 20, 0.44)';
    overlayEl.classList.add('active');
  }
}

function clearWallpaperVisual() {
  const layer = document.getElementById('wallpaperLayer');
  const overlayEl = document.getElementById('wallpaperOverlay');
  if (layer) {
    layer.style.backgroundImage = 'none';
    layer.style.backgroundPosition = '';
    layer.style.filter = '';
    layer.classList.remove('active');
  }
  if (overlayEl) overlayEl.classList.remove('active');
}

/* ========================================================
   PERSISTÊNCIA (CLOUD SUPABASE + FALLBACK LOCAL)
   ======================================================== */
function findLocalProfileSuggestionsByUsername(rawUsername) {
  const variants = AuthDB.getUsernameVariants(rawUsername);
  if (variants.all.length === 0) {
    return { directMatches: [], suggestions: [] };
  }
  try {
    const allProfiles = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '{}');
    const toMeta = (username) => {
      const entry = allProfiles[username];
      if (!entry || !entry.profile) return null;
      return {
        username,
        name: entry.profile.name || username,
        avatar_url: entry.profile.avatarUrl || ''
      };
    };
    const directMatches = variants.direct.map(toMeta).filter(Boolean);
    const suggestions = variants.all.map(toMeta).filter(Boolean);
    return { directMatches, suggestions };
  } catch (_) {
    return { directMatches: [], suggestions: [] };
  }
}

function renderNotFoundSuggestions(suggestions = []) {
  const box = document.getElementById('notFoundSuggestionBox');
  const listEl = document.getElementById('notFoundSuggestionsList');
  if (!box || !listEl) return;

  listEl.innerHTML = '';
  if (!Array.isArray(suggestions) || suggestions.length === 0) {
    box.style.display = 'none';
    return;
  }

  suggestions.forEach(item => {
    const cleanHandle = AuthDB.sanitizeUsername(item.username);
    if (!cleanHandle) return;

    const link = document.createElement('a');
    link.href = buildPublicPathForHandle(cleanHandle);
    link.className = 'not-found-suggestion-btn';

    const left = document.createElement('div');
    left.className = 'not-found-suggestion-meta';

    const handleStrong = document.createElement('strong');
    handleStrong.textContent = `@${cleanHandle}`;
    left.appendChild(handleStrong);

    if (item.name && item.name.trim() && item.name.trim().toLowerCase() !== cleanHandle) {
      const nameSpan = document.createElement('span');
      nameSpan.textContent = item.name.trim();
      left.appendChild(nameSpan);
    }

    const action = document.createElement('span');
    action.className = 'not-found-suggestion-cta';
    action.textContent = 'Abrir perfil';

    link.appendChild(left);
    link.appendChild(action);
    listEl.appendChild(link);
  });

  box.style.display = listEl.children.length > 0 ? 'flex' : 'none';
}

function loadLocalState(requestedUser = null) {
  try {
    if (requestedUser) {
      const allProfiles = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '{}');
      if (allProfiles[requestedUser]) {
        return allProfiles[requestedUser];
      }
      return null;
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        profile: { ...CLEAN_INITIAL_DATA.profile, ...(parsed.profile || {}) },
        settings: { ...CLEAN_INITIAL_DATA.settings, ...(parsed.settings || {}) },
        links: Array.isArray(parsed.links)
          ? parsed.links.map(l => ({ ...l, displayMode: l.displayMode === 'carousel' ? 'carousel' : 'list' }))
          : []
      };
    }
  } catch (err) {
    console.error('Erro ao ler LocalStorage:', err);
  }
  return JSON.parse(JSON.stringify(CLEAN_INITIAL_DATA));
}

function saveLocalCache() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    if (appState.profile && appState.profile.handle) {
      const handle = AuthDB.sanitizeUsername(appState.profile.handle);
      if (handle) {
        const allProfiles = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '{}');
        allProfiles[handle] = JSON.parse(JSON.stringify(appState));
        localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(allProfiles));
      }
    }
    return true;
  } catch (err) {
    console.error('Erro ao salvar cache local:', err);
    if (!currentSession) {
      showToast('Arquivo muito grande para o armazenamento local. Use uma URL ou conecte o Supabase Storage.', 'error');
    }
    return false;
  }
}

/**
 * Sincroniza perfil e configurações visuais (imediato ou debounced para sliders)
 */
function syncProfileSettings(debounced = false) {
  saveLocalCache();
  if (!currentSession || !isSupabaseConfigured()) return;

  const doSave = async () => {
    try {
      await AuthDB.saveProfileAndSettings(currentSession.user.id, appState);
    } catch (err) {
      console.error('Erro ao sincronizar perfil:', err);
      showToast(err.message || 'Erro ao salvar na nuvem.', 'error');
    }
  };

  if (debounced) {
    clearTimeout(profileSyncTimer);
    profileSyncTimer = setTimeout(doSave, 450);
  } else {
    doSave();
  }
}

/* ========================================================
   INICIALIZAÇÃO E BOOTSTRAP
   ======================================================== */
document.addEventListener('DOMContentLoaded', () => {
  renderPlatformPicker();
  renderAemeathStickerPicker();
  renderMascotBadgePicker();
  initEventHandlers();
  initAuthHandlers();
  bootstrapApp();
});

async function bootstrapApp() {
  setActiveView('loading');
  try {
    const cloudReady = isSupabaseConfigured();
    viewingUsername = getRequestedUsernameFromUrl();

    if (cloudReady) {
      currentSession = await AuthDB.getSession();

      // Escuta mudanças de login/logout (inclusive retorno do OAuth Google/Discord)
      if (!authBootstrapped) {
        authBootstrapped = true;
        AuthDB.onAuthStateChange(async (event, session) => {
          currentSession = session;
          const uid = session && session.user ? session.user.id : null;

          if (event === 'SIGNED_IN' && !viewingUsername) {
            // Evita recarregar o painel ao simplesmente trocar de guia no navegador!
            if (loadedDashboardUserId !== uid) {
              await openOwnerDashboard();
            }
          } else if (event === 'SIGNED_OUT') {
            loadedDashboardUserId = null;
            lastAdminTab = 'tab-links';
            isOwnerViewing = false;
            isLocalFallbackMode = false;
            if (!viewingUsername) {
              setActiveView('auth');
            }
          }
        });
      }
    }

    // CASO 1: Visitando um perfil específico (/@usuario ou ?u=usuario)
    if (viewingUsername) {
      let loadedProfile = null;
      let redirectedFromHandle = '';

      if (cloudReady) {
        loadedProfile = await AuthDB.fetchPublicProfileByUsername(viewingUsername);
      } else {
        loadedProfile = loadLocalState(viewingUsername);
      }

      if (!loadedProfile) {
        const variantResult = cloudReady
          ? await AuthDB.findProfileSuggestionsByUsername(viewingUsername)
          : findLocalProfileSuggestionsByUsername(viewingUsername);

        // Redireciona automaticamente somente quando houver correspondência única e sem ambiguidade
        if (variantResult.directMatches.length === 1 && variantResult.suggestions.length === 1) {
          const targetHandle = variantResult.directMatches[0].username;
          const resolvedProfile = cloudReady
            ? await AuthDB.fetchPublicProfileByUsername(targetHandle)
            : loadLocalState(targetHandle);

          if (resolvedProfile) {
            redirectedFromHandle = viewingUsername;
            viewingUsername = targetHandle;
            loadedProfile = resolvedProfile;
            try {
              window.history.replaceState({}, document.title, buildPublicPathForHandle(targetHandle));
            } catch (_) {}
          }
        }

        if (!loadedProfile) {
          const notFoundHandle = document.getElementById('notFoundHandle');
          if (notFoundHandle) notFoundHandle.textContent = `@${viewingUsername}`;
          renderNotFoundSuggestions(variantResult.suggestions);
          const claimBtn = document.getElementById('btnClaimUsername');
          const claimCheck = AuthDB.validateUsername(viewingUsername);
          if (claimBtn) {
            if (claimCheck.valid) {
              claimBtn.style.display = 'inline-flex';
              claimBtn.onclick = () => {
                window.location.href = `/?claim=${encodeURIComponent(claimCheck.clean)}`;
              };
            } else {
              claimBtn.style.display = 'none';
              claimBtn.onclick = null;
            }
          }
          setActiveView('not-found');
          return;
        }
      }

      appState = loadedProfile;
      isOwnerViewing = Boolean(
        (currentSession && loadedProfile.profile.id && currentSession.user.id === loadedProfile.profile.id) ||
        (!cloudReady && isLocalFallbackMode)
      );

      // Registra visita no histórico do dono com deduplicação por conta/sessão (5 min) e rollback se a RPC falhar
      if (cloudReady && currentSession && !isOwnerViewing && loadedProfile.profile.id) {
        const visitStorageKey = getScopedDedupStorageKey('aemeath_visit_dedup_v1');
        const targetId = loadedProfile.profile.id;
        if (shouldRecordRateLimitedEvent(visitStorageKey, targetId, 5 * 60 * 1000)) {
          AuthDB.recordProfileVisit(targetId).then(ok => {
            if (!ok) clearRateLimitedEvent(visitStorageKey, targetId);
          });
        }
      }

      applyVisualSettingsOnly();
      renderPublicView();
      setActiveView('profile');
      if (redirectedFromHandle) {
        showToast(`Redirecionado de @${redirectedFromHandle} para @${viewingUsername}`);
      }
      return;
    }

    // CASO 2: Raiz (/) — se estiver logado, abre painel direto; senão, abre Login/Cadastro
    if (cloudReady && currentSession) {
      await openOwnerDashboard();
    } else {
      showAuthScreen(!cloudReady);
    }
  } catch (err) {
    console.error('Erro na inicialização:', err);
    showAuthScreen(!isSupabaseConfigured());
    showToast('Erro ao conectar ao servidor. Tente novamente.', 'error');
  }
}

function showAuthScreen(showSetupNotice) {
  const notice = document.getElementById('supabaseSetupNotice');
  if (notice) notice.style.display = showSetupNotice ? 'flex' : 'none';

  // Verifica se veio do botão "Reivindicar @usuario" da tela 404 (validando tamanho, formato e nomes reservados)
  const params = new URLSearchParams(window.location.search);
  const claim = params.get('claim');
  const claimNotice = document.getElementById('claimUsernameNotice');
  const claimLabel = document.getElementById('claimUsernameLabel');
  const claimUrlPreview = document.getElementById('claimPublicUrlPreview');
  const btnCopyClaimUrl = document.getElementById('btnCopyClaimUrl');
  if (claim && claimNotice && claimLabel) {
    const validation = AuthDB.validateUsername(claim);
    if (validation.valid) {
      const claimUrl = buildPublicUrlForHandle(validation.clean);
      claimLabel.textContent = `@${validation.clean}`;
      if (claimUrlPreview) claimUrlPreview.textContent = claimUrl;
      if (btnCopyClaimUrl) {
        btnCopyClaimUrl.disabled = false;
        btnCopyClaimUrl.onclick = () => copyToClipboard(claimUrl, `${claimUrl} copiado!`);
      }
      claimNotice.style.display = 'flex';
      try { sessionStorage.setItem('aemeath_claim_username', validation.clean); } catch (_) {}
    } else {
      claimNotice.style.display = 'none';
      if (btnCopyClaimUrl) {
        btnCopyClaimUrl.disabled = true;
        btnCopyClaimUrl.onclick = null;
      }
      try { sessionStorage.removeItem('aemeath_claim_username'); } catch (_) {}
      showToast(validation.message || 'Este @usuário não pode ser reivindicado.', 'error');
    }
  } else if (claimNotice) {
    claimNotice.style.display = 'none';
  }

  setActiveView('auth');
}

async function openOwnerDashboard() {
  setActiveView('loading');

  if (currentSession && isSupabaseConfigured()) {
    const ownerData = await AuthDB.fetchOwnerData(currentSession.user.id);
    if (ownerData) {
      appState = ownerData;
    } else {
      appState = JSON.parse(JSON.stringify(CLEAN_INITIAL_DATA));
      appState.profile.id = currentSession.user.id;
    }
    isOwnerViewing = true;
    isLocalFallbackMode = false;
    loadedDashboardUserId = currentSession.user.id;
  } else {
    appState = loadLocalState();
    isOwnerViewing = true;
    isLocalFallbackMode = true;
    loadedDashboardUserId = 'local';
  }

  applyVisualSettingsOnly();
  renderPublicView();
  setActiveView('profile');

  // Verifica se acabou de retornar da vinculação de conta (Google / Discord)
  const params = new URLSearchParams(window.location.search);
  const linkedProvider = params.get('linked');
  const oauthError = params.get('error_description');

  if (oauthError) {
    showToast(translateAuthError({ message: oauthError }), 'error');
    window.history.replaceState({}, document.title, window.location.pathname);
    openAdminModal('tab-account');
    return;
  }

  if (linkedProvider) {
    const providerLabels = { google: 'Google', discord: 'Discord', twitch: 'Twitch', github: 'GitHub' };
    const label = providerLabels[linkedProvider] || linkedProvider;
    showToast(`Conta ${label} vinculada com sucesso!`);
    window.history.replaceState({}, document.title, window.location.pathname);
    openAdminModal('tab-account');
    return;
  }

  // Se veio de "Reivindicar @usuario", abre direto na aba Perfil com aviso amigável
  let claimedHandle = '';
  try {
    claimedHandle = sessionStorage.getItem('aemeath_claim_username') || '';
    if (claimedHandle) sessionStorage.removeItem('aemeath_claim_username');
  } catch (_) {}

  if (claimedHandle && appState.profile.handle !== claimedHandle) {
    openAdminModal('tab-profile');
    const cooldown = getUsernameCooldownStatus(appState.profile.usernameChangedAt);
    const inputHandle = document.getElementById('inputHandle');
    if (cooldown.locked) {
      showToast(`Seu @usuário só poderá ser alterado em ${formatFullDateTimeBr(cooldown.unlockDate)}.`, 'error');
    } else {
      if (inputHandle) inputHandle.value = claimedHandle;
      updateProfileHandleUrlPreview(claimedHandle);
      showToast(`Personalize e salve para usar @${claimedHandle}!`);
    }
    return;
  }

  openAdminModal('tab-links');
}

function applyVisualSettingsOnly() {
  applyTheme(appState.settings.theme, false);
  applyButtonShape(appState.settings.buttonShape, false);
  applyCardOpacity(appState.settings.cardOpacity ?? 85, false);
  applyFontStyle(appState.settings.fontStyle || 'cyber', false);
  applyBgEffect(appState.settings.bgEffect || 'none', false);
  applyFeaturedMediaLayout(
    appState.settings.featuredMediaPosition || 'below',
    appState.settings.featuredMediaCompact !== false,
    false
  );
  applyWallpaper(
    appState.settings.wallpaper,
    appState.settings.wallpaperBlur,
    appState.settings.wallpaperOverlay,
    false
  );
}

function refreshLucideIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

/* ========================================================
   EVENTOS DE AUTENTICAÇÃO (OAUTH: GOOGLE, DISCORD, TWITCH E GITHUB)
   ======================================================== */
function initAuthHandlers() {
  // Botão Testar Modo Local (caso Supabase ainda não esteja configurado)
  const btnEnterLocalMode = document.getElementById('btnEnterLocalMode');
  if (btnEnterLocalMode) {
    btnEnterLocalMode.addEventListener('click', () => {
      isLocalFallbackMode = true;
      openOwnerDashboard();
      showToast('Modo local ativado. Conecte o Supabase para salvar na nuvem!');
    });
  }

  // Excluir Conta Permanentemente (com confirmação digitada)
  const btnDeleteAccount = document.getElementById('btnDeleteAccount');
  if (btnDeleteAccount) {
    btnDeleteAccount.addEventListener('click', async () => {
      const confirmation = prompt('ATENÇÃO: Esta ação apaga sua conta, perfil e todos os links permanentemente.\n\nDigite EXCLUIR para confirmar:');
      if (confirmation !== 'EXCLUIR') {
        if (confirmation !== null) showToast('Exclusão cancelada.', 'error');
        return;
      }

      try {
        btnDeleteAccount.disabled = true;
        await AuthDB.deleteOwnAccount();
        localStorage.removeItem(STORAGE_KEY);
        showToast('Sua conta foi excluída permanentemente.');
        window.location.href = '/';
      } catch (err) {
        showToast(translateAuthError(err), 'error');
        btnDeleteAccount.disabled = false;
      }
    });
  }

  // Widget de doação LivePix (inicia recolhido por padrão, carrega sob demanda com skeleton e salva preferência)
  const btnToggleLivepix = document.getElementById('btnToggleLivepix');
  const btnExpandLivepix = document.getElementById('btnExpandLivepix');
  const livepixIframe = document.getElementById('livepixIframe');
  const livepixSkeleton = document.getElementById('livepixSkeleton');

  if (livepixIframe) {
    livepixIframe.addEventListener('load', () => {
      if (livepixIframe.getAttribute('src')) {
        if (livepixSlowTimer) {
          clearTimeout(livepixSlowTimer);
          livepixSlowTimer = null;
        }
        livepixIframe.classList.add('is-loaded');
        if (livepixSkeleton) livepixSkeleton.style.display = 'none';
      }
    });
    livepixIframe.addEventListener('error', () => {
      if (livepixSlowTimer) {
        clearTimeout(livepixSlowTimer);
        livepixSlowTimer = null;
      }
      resetLivepixSkeletonUi(true);
    });
  }

  const btnRetryLivepix = document.getElementById('btnRetryLivepix');
  if (btnRetryLivepix) {
    btnRetryLivepix.addEventListener('click', () => loadLivepixIframe(true));
  }

  if (btnToggleLivepix) {
    btnToggleLivepix.addEventListener('click', () => setLivepixWidgetExpanded(false, true));
  }
  if (btnExpandLivepix) {
    btnExpandLivepix.addEventListener('click', () => setLivepixWidgetExpanded(true, true));
  }

  // OAuth Google
  const btnGoogle = document.getElementById('btnOAuthGoogle');
  if (btnGoogle) {
    btnGoogle.addEventListener('click', async () => {
      if (!isSupabaseConfigured()) {
        showToast('Configure o Supabase e ative Google em Authentication -> Providers.', 'error');
        return;
      }
      try {
        await AuthDB.signInWithOAuth('google');
      } catch (err) {
        showToast(translateAuthError(err), 'error');
      }
    });
  }

  // OAuth Discord
  const btnDiscord = document.getElementById('btnOAuthDiscord');
  if (btnDiscord) {
    btnDiscord.addEventListener('click', async () => {
      if (!isSupabaseConfigured()) {
        showToast('Configure o Supabase e ative Discord em Authentication -> Providers.', 'error');
        return;
      }
      try {
        await AuthDB.signInWithOAuth('discord');
      } catch (err) {
        showToast(translateAuthError(err), 'error');
      }
    });
  }

  // OAuth Twitch
  const btnTwitch = document.getElementById('btnOAuthTwitch');
  if (btnTwitch) {
    btnTwitch.addEventListener('click', async () => {
      if (!isSupabaseConfigured()) {
        showToast('Configure o Supabase e ative Twitch em Authentication -> Providers.', 'error');
        return;
      }
      try {
        await AuthDB.signInWithOAuth('twitch');
      } catch (err) {
        showToast(translateAuthError(err), 'error');
      }
    });
  }

  // OAuth GitHub
  const btnGithub = document.getElementById('btnOAuthGithub');
  if (btnGithub) {
    btnGithub.addEventListener('click', async () => {
      if (!isSupabaseConfigured()) {
        showToast('Configure o Supabase e ative GitHub em Authentication -> Providers.', 'error');
        return;
      }
      try {
        await AuthDB.signInWithOAuth('github');
      } catch (err) {
        showToast(translateAuthError(err), 'error');
      }
    });
  }

  // Logout (abre modal de confirmação antes de sair)
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', openLogoutConfirmModal);
  }

  const btnCancelLogout = document.getElementById('btnCancelLogout');
  if (btnCancelLogout) {
    btnCancelLogout.addEventListener('click', closeLogoutConfirmModal);
  }

  const btnConfirmLogout = document.getElementById('btnConfirmLogout');
  if (btnConfirmLogout) {
    btnConfirmLogout.addEventListener('click', async () => {
      closeLogoutConfirmModal();
      if (currentSession && isSupabaseConfigured()) {
        try {
          await AuthDB.signOut();
          showToast('Você saiu da sua conta.');
        } catch (err) {
          showToast('Erro ao sair da conta.', 'error');
        }
      } else {
        loadedDashboardUserId = null;
        isLocalFallbackMode = false;
        isOwnerViewing = false;
        showAuthScreen(!isSupabaseConfigured());
        showToast('Sessão local encerrada.');
      }
    });
  }
}

function openLogoutConfirmModal() {
  const modal = document.getElementById('logoutConfirmModal');
  if (!modal) return;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  refreshLucideIcons();
}

function closeLogoutConfirmModal() {
  const modal = document.getElementById('logoutConfirmModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

function translateAuthError(err) {
  const msg = (err && err.message) ? err.message : 'Ocorreu um erro na autenticação.';
  if (msg.includes('User already registered')) return 'Este e-mail já está associado a outra conta.';
  if (msg.toLowerCase().includes('manual linking is disabled')) {
    return 'Ative "Enable manual linking" no Supabase (Authentication -> Sign In / Providers) para vincular contas.';
  }
  if (msg.toLowerCase().includes('identity is already linked')) {
    return 'Esta conta já está vinculada a outro usuário.';
  }
  return msg;
}

/* ========================================================
   RENDERIZAÇÃO DA PÁGINA PÚBLICA
   ======================================================== */
function parseMascotStatusValue(rawValue) {
  if (!rawValue) {
    return { isNone: true, baseValue: 'none', token: '', label: '', detail: '' };
  }
  const str = String(rawValue);
  const pipeIdx = str.indexOf('|');
  const rawBase = (pipeIdx >= 0 ? str.slice(0, pipeIdx) : str).trim();
  if (!rawBase || rawBase.toLowerCase() === 'none') {
    return { isNone: true, baseValue: 'none', token: '', label: '', detail: '' };
  }
  const baseValue = rawBase;
  const detail = pipeIdx >= 0 ? str.slice(pipeIdx + 1).trim().slice(0, 36) : '';
  const parts = baseValue.split(' ');
  const token = parts[0] || '🌸';
  const label = parts.slice(1).join(' ') || 'Online';
  return { isNone: false, baseValue, token, label, detail };
}

function composeMascotStatusValue(baseValue, detail = '') {
  const cleanBase = String(baseValue || '').split('|')[0].trim();
  if (!cleanBase || cleanBase.toLowerCase() === 'none') return 'none';
  const cleanDetail = String(detail || '').replace(/\|/g, ' ').trim().slice(0, 36);
  return cleanDetail ? `${cleanBase}|${cleanDetail}` : cleanBase;
}

function renderPublicView() {
  const { profile, links } = appState;

  const profileNameEl = document.getElementById('profileName');
  const profileHandleEl = document.getElementById('profileHandle');
  const profileBioEl = document.getElementById('profileBio');
  const profileAvatarEl = document.getElementById('profileAvatar');
  const avatarFallbackEl = document.getElementById('avatarFallback');
  const avatarFrameRing = document.getElementById('avatarFrameRing');
  const mascotBadge = document.getElementById('mascotBadge');
  const mascotBadgeEmoji = document.getElementById('mascotBadgeEmoji');
  const mascotBadgeLabel = document.getElementById('mascotBadgeLabel');

  const displayName = profile.name && profile.name.trim() !== '' ? profile.name : (profile.handle ? `@${profile.handle}` : 'Seu Nome Aqui');
  const displayHandle = profile.handle && profile.handle.trim() !== '' ? `@${profile.handle.replace(/^@/, '')}` : '@seulink';
  const displayBio = profile.bio && profile.bio.trim() !== '' ? profile.bio : (isOwnerViewing ? 'Personalize sua bio, avatar e links no painel ao lado!' : '');

  if (profileNameEl) profileNameEl.textContent = displayName;
  if (profileHandleEl) profileHandleEl.textContent = displayHandle;
  if (profileBioEl) {
    profileBioEl.textContent = displayBio;
    profileBioEl.style.display = displayBio ? 'block' : 'none';
  }

  // Atualiza título da aba do navegador
  document.title = profile.handle ? `@${profile.handle} | Aemeath Link` : 'Aemeath Link';

  if (avatarFrameRing) {
    avatarFrameRing.className = `avatar-ring ${profile.avatarFrame || 'frame-hologram'}`;
  }

  const profileStatusDetailEl = document.getElementById('profileStatusDetail');
  if (mascotBadge) {
    const parsedStatus = parseMascotStatusValue(profile.mascotStatus);
    if (!parsedStatus.isNone) {
      mascotBadge.style.display = 'flex';
      if (parsedStatus.token.startsWith('gif:')) {
        const gifKey = parsedStatus.token.slice(4).replace(/[^a-z0-9_-]/gi, '');
        const safeGifPath = `/Aemeath/${gifKey}.gif`;
        if (mascotBadgeEmoji) {
          mascotBadgeEmoji.innerHTML = `<img src="${escapeHtml(safeGifPath)}" alt="" class="mascot-badge-gif">`;
        }
      } else if (mascotBadgeEmoji) {
        mascotBadgeEmoji.textContent = parsedStatus.token;
      }
      if (mascotBadgeLabel) mascotBadgeLabel.textContent = parsedStatus.label;
      const fullStatusLabel = parsedStatus.detail
        ? `${parsedStatus.label} — ${parsedStatus.detail}`
        : parsedStatus.label;
      mascotBadge.title = fullStatusLabel;
      mascotBadge.setAttribute('aria-label', `Status: ${fullStatusLabel}`);

      if (profileStatusDetailEl) {
        if (parsedStatus.detail) {
          profileStatusDetailEl.textContent = `${parsedStatus.label} · ${parsedStatus.detail}`;
          profileStatusDetailEl.style.display = 'inline-flex';
        } else {
          profileStatusDetailEl.textContent = '';
          profileStatusDetailEl.style.display = 'none';
        }
      }
    } else {
      mascotBadge.style.display = 'none';
      mascotBadge.removeAttribute('aria-label');
      if (profileStatusDetailEl) {
        profileStatusDetailEl.textContent = '';
        profileStatusDetailEl.style.display = 'none';
      }
    }
  }

  const initials = getInitials(profile.name || profile.handle || 'AL');
  if (avatarFallbackEl) avatarFallbackEl.textContent = initials;

  const avatarOwnerLabel = (profile.name && profile.name.trim()) || (profile.handle && profile.handle.replace(/^@/, '')) || '';
  if (profileAvatarEl) {
    profileAvatarEl.alt = avatarOwnerLabel ? `Avatar de ${avatarOwnerLabel}` : 'Avatar do perfil';
  }

  const safeAvatar = sanitizeImageUrl(profile.avatarUrl);
  if (safeAvatar) {
    profileAvatarEl.src = safeAvatar;
    profileAvatarEl.style.display = 'block';
    avatarFallbackEl.style.display = 'none';
  } else {
    profileAvatarEl.src = '';
    profileAvatarEl.style.display = 'none';
    avatarFallbackEl.style.display = 'flex';
  }

  renderFeaturedMedia(appState.settings.featuredMediaUrl);
  renderLinksList(links);
}

function isLinkExpired(link) {
  if (!link || !link.expiresAt) return false;
  const ts = Date.parse(link.expiresAt);
  return !Number.isNaN(ts) && ts <= Date.now();
}

function toLocalDatetimeInputValue(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatShortDateTime(isoStr) {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatFullDateTimeBr(dateObj) {
  if (!dateObj || Number.isNaN(dateObj.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(dateObj.getDate())}/${pad(dateObj.getMonth() + 1)}/${dateObj.getFullYear()} às ${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
}

function getUsernameCooldownStatus(usernameChangedAt) {
  if (!usernameChangedAt) {
    return { locked: false, remainingMs: 0, unlockDate: null, remainingText: '' };
  }
  const changedTs = Date.parse(usernameChangedAt);
  if (Number.isNaN(changedTs)) {
    return { locked: false, remainingMs: 0, unlockDate: null, remainingText: '' };
  }
  const unlockTs = changedTs + USERNAME_COOLDOWN_MS;
  const remainingMs = unlockTs - Date.now();
  if (remainingMs <= 0) {
    return { locked: false, remainingMs: 0, unlockDate: null, remainingText: '' };
  }

  const totalHours = Math.ceil(remainingMs / (60 * 60 * 1000));
  let remainingText = '';
  if (totalHours >= 24) {
    const days = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
    remainingText = `${days} ${days === 1 ? 'dia' : 'dias'}`;
  } else {
    remainingText = `${totalHours} ${totalHours === 1 ? 'hora' : 'horas'}`;
  }

  return {
    locked: true,
    remainingMs,
    unlockDate: new Date(unlockTs),
    remainingText
  };
}

function updateHandleCooldownUi() {
  const inputHandle = document.getElementById('inputHandle');
  const notice = document.getElementById('handleCooldownNotice');
  const textEl = document.getElementById('handleCooldownText');
  if (!inputHandle || !notice || !textEl) return;

  const status = getUsernameCooldownStatus(appState.profile.usernameChangedAt);
  notice.style.display = 'flex';
  notice.classList.toggle('locked', status.locked);

  const iconEl = notice.querySelector('svg, i');
  if (iconEl) {
    const nextIcon = document.createElement('i');
    nextIcon.setAttribute('data-lucide', status.locked ? 'lock' : 'clock');
    iconEl.replaceWith(nextIcon);
  }

  if (status.locked) {
    inputHandle.disabled = true;
    inputHandle.value = (appState.profile.handle || '').replace(/^@/, '');
    textEl.textContent = `Você alterou seu @usuário recentemente. Próxima troca liberada em ${status.remainingText} (${formatFullDateTimeBr(status.unlockDate)}).`;
  } else {
    inputHandle.disabled = false;
    textEl.textContent = `Após alterar seu @usuário, será necessário aguardar ${USERNAME_COOLDOWN_DAYS} dias para mudar novamente.`;
  }

  refreshLucideIcons();
}

function formatRelativeTime(isoStr) {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return 'agora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `há ${diffHour} h`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `há ${diffDay} d`;
  return formatShortDateTime(isoStr);
}

/**
 * Valida e converte URL do Spotify ou YouTube em embed seguro (bloqueia qualquer outro domínio)
 */
function parseFeaturedMediaEmbed(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    // Spotify: open.spotify.com/(track|album|playlist|episode|show)/ID
    if (host === 'open.spotify.com') {
      const match = parsed.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show)\/([a-zA-Z0-9]{10,40})/);
      if (match) {
        return {
          provider: 'spotify',
          embedUrl: `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`
        };
      }
    }

    // YouTube: youtube.com/watch?v=ID, youtu.be/ID, youtube.com/live/ID, shorts/ID, embed/ID
    if (host === 'youtu.be' || host === 'youtube.com' || host === 'm.youtube.com') {
      let videoId = '';
      if (host === 'youtu.be') {
        videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      } else if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else {
        const m = parsed.pathname.match(/^\/(embed|live|shorts)\/([a-zA-Z0-9_-]{11})/);
        if (m) videoId = m[2];
      }
      if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return {
          provider: 'youtube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`
        };
      }
    }
  } catch (_) {
    return null;
  }
  return null;
}

function applyFeaturedMediaLayout(position = 'below', compact = true, shouldSync = false) {
  const normalizedPos = position === 'above' ? 'above' : 'below';
  const isCompact = compact !== false;

  appState.settings.featuredMediaPosition = normalizedPos;
  appState.settings.featuredMediaCompact = isCompact;

  // Move apenas .links-section ao redor de #featuredMediaContainer: mantém ordem semântica (DOM/Tab/leitores de tela)
  // idêntica à ordem visual sem nunca remover ou recarregar o iframe do Spotify/YouTube.
  const publicView = document.getElementById('publicView');
  const linksSection = document.getElementById('linksSection') || (publicView ? publicView.querySelector('.links-section') : null);
  const mediaSection = document.getElementById('featuredMediaContainer');
  if (publicView && linksSection && mediaSection && linksSection.parentNode === publicView && mediaSection.parentNode === publicView) {
    if (normalizedPos === 'above') {
      if (mediaSection.nextElementSibling !== linksSection) {
        publicView.insertBefore(linksSection, mediaSection.nextSibling);
      }
    } else if (linksSection.nextElementSibling !== mediaSection) {
      publicView.insertBefore(linksSection, mediaSection);
    }
  }

  const embedBox = document.querySelector('#featuredMediaContainer .featured-media-embed');
  if (embedBox) {
    embedBox.classList.toggle('compact', isCompact);
  }

  document.querySelectorAll('.featured-media-pos-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mediaPos === normalizedPos);
  });

  const compactBtn = document.getElementById('btnToggleMediaCompact');
  if (compactBtn) {
    compactBtn.classList.toggle('active', isCompact);
    compactBtn.setAttribute('aria-pressed', isCompact ? 'true' : 'false');
  }

  if (shouldSync) syncProfileSettings(false);
}

function renderFeaturedMedia(rawUrl) {
  const container = document.getElementById('featuredMediaContainer');
  if (!container) return;

  const isCompact = appState.settings.featuredMediaCompact !== false;
  const media = parseFeaturedMediaEmbed(rawUrl);
  if (!media) {
    container.style.display = 'none';
    if (container.dataset.embedUrl || container.innerHTML !== '') {
      delete container.dataset.embedUrl;
      delete container.dataset.provider;
      container.innerHTML = '';
    }
    return;
  }

  container.style.display = 'block';

  // Preserva o iframe já montado para a música/vídeo continuar tocando sem interromper ao abrir/fechar edição
  if (
    container.dataset.embedUrl === media.embedUrl &&
    container.dataset.provider === media.provider &&
    container.querySelector('iframe')
  ) {
    const existingEmbed = container.querySelector('.featured-media-embed');
    if (existingEmbed) existingEmbed.classList.toggle('compact', isCompact);
    return;
  }

  container.dataset.embedUrl = media.embedUrl;
  container.dataset.provider = media.provider;

  const compactClass = isCompact ? ' compact' : '';
  const safeSrc = escapeHtml(media.embedUrl);
  if (media.provider === 'spotify') {
    container.innerHTML = `
      <div class="featured-media-embed spotify${compactClass}">
        <iframe src="${safeSrc}" title="Player Spotify" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>
      </div>
    `;
  } else {
    container.innerHTML = `
      <div class="featured-media-embed youtube${compactClass}">
        <iframe src="${safeSrc}" title="Player YouTube" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
      </div>
    `;
  }
}

function getInitials(name) {
  if (!name || name.trim() === '') return 'AL';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function stopCarouselHoverScroll() {
  if (carousel3dState.hoverTimer) {
    clearTimeout(carousel3dState.hoverTimer);
    carousel3dState.hoverTimer = null;
  }
  if (carousel3dState.repeatTimer) {
    clearInterval(carousel3dState.repeatTimer);
    carousel3dState.repeatTimer = null;
  }
  carousel3dState.hoverDir = 0;
}

function isCarouselReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function isCarouselAutoPlayBlocked() {
  return (
    carousel3dState.links.length <= 1 ||
    carousel3dState.hoverPaused ||
    carousel3dState.focusPaused ||
    carousel3dState.touchPaused ||
    isCarouselReducedMotion()
  );
}

function stopCarouselAutoPlay() {
  if (carousel3dState.autoPlayTimer) {
    clearInterval(carousel3dState.autoPlayTimer);
    carousel3dState.autoPlayTimer = null;
  }
}

function startCarouselAutoPlay() {
  stopCarouselAutoPlay();
  if (isCarouselAutoPlayBlocked()) return;

  carousel3dState.autoPlayTimer = setInterval(() => {
    if (document.hidden || isCarouselAutoPlayBlocked() || carousel3dState.hoverDir !== 0) return;
    stepCarousel3d(1);
  }, CAROUSEL_AUTOPLAY_MS);
}

function stepCarousel3d(dir) {
  const n = carousel3dState.links.length;
  if (n <= 1) return;

  if (n === 2) {
    if (dir > 0 && carousel3dState.activeIndex === 0) {
      carousel3dState.activeIndex = 1;
    } else if (dir < 0 && carousel3dState.activeIndex === 1) {
      carousel3dState.activeIndex = 0;
    } else {
      carousel3dState.activeIndex = carousel3dState.activeIndex === 0 ? 1 : 0;
    }
  } else {
    carousel3dState.activeIndex = (carousel3dState.activeIndex + (dir > 0 ? 1 : -1) + n) % n;
  }

  updateCarousel3dPositions();
}

function goToCarousel3dIndex(targetIndex) {
  const n = carousel3dState.links.length;
  if (n === 0) return;
  const clamped = ((targetIndex % n) + n) % n;
  if (clamped === carousel3dState.activeIndex) return;
  carousel3dState.activeIndex = clamped;
  updateCarousel3dPositions();
}

function scheduleCarouselHoverScroll(dir) {
  const n = carousel3dState.links.length;
  if (n <= 1) return;
  if (carousel3dState.hoverDir === dir) return;

  stopCarouselHoverScroll();
  carousel3dState.hoverDir = dir;

  carousel3dState.hoverTimer = setTimeout(() => {
    if (carousel3dState.hoverDir !== dir) return;
    stepCarousel3d(dir);

    if (carousel3dState.links.length >= 3) {
      carousel3dState.repeatTimer = setInterval(() => {
        if (carousel3dState.hoverDir !== dir) {
          stopCarouselHoverScroll();
          return;
        }
        stepCarousel3d(dir);
      }, 920);
    } else {
      // Com apenas 2 itens, troca uma vez suavemente e para (o outro vai para o lado oposto)
      stopCarouselHoverScroll();
    }
  }, 115);
}

function bindCarousel3dStageEvents() {
  if (carousel3dState.stageBound) return;
  const section = document.getElementById('carouselLinksSection');
  const stage = document.getElementById('carousel3dStage');
  const prevBtn = document.getElementById('btnCarouselPrev');
  const nextBtn = document.getElementById('btnCarouselNext');
  if (!stage) return;
  carousel3dState.stageBound = true;

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      stopCarouselHoverScroll();
      stepCarousel3d(-1);
      startCarouselAutoPlay();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      stopCarouselHoverScroll();
      stepCarousel3d(1);
      startCarouselAutoPlay();
    });
  }

  // Atualiza rotação automática se o usuário alternar a preferência de movimento reduzido do sistema
  if (window.matchMedia) {
    const rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleReducedMotionChange = () => {
      if (rmQuery.matches) {
        stopCarouselAutoPlay();
      } else {
        startCarouselAutoPlay();
      }
    };
    if (typeof rmQuery.addEventListener === 'function') {
      rmQuery.addEventListener('change', handleReducedMotionChange);
    } else if (typeof rmQuery.addListener === 'function') {
      rmQuery.addListener(handleReducedMotionChange);
    }
  }

  // Pausa temporária por hover de mouse, foco por teclado ou gesto de toque
  if (section) {
    section.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') {
        carousel3dState.hoverPaused = true;
        stopCarouselAutoPlay();
      }
    });
    section.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') {
        carousel3dState.hoverPaused = false;
        stopCarouselHoverScroll();
        startCarouselAutoPlay();
      }
    });
    section.addEventListener('focusin', (e) => {
      const isKeyboardFocus = Boolean(
        e.target && typeof e.target.matches === 'function' && e.target.matches(':focus-visible')
      );
      if (isKeyboardFocus) {
        carousel3dState.focusPaused = true;
        stopCarouselAutoPlay();
      }
    });
    section.addEventListener('focusout', (e) => {
      if (!section.contains(e.relatedTarget)) {
        carousel3dState.focusPaused = false;
        startCarouselAutoPlay();
      }
    });
  }

  // Hover no ícone seguinte/anterior gira o carrossel lateralmente sem barra de rolagem
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (carousel3dState.links.length <= 1) return;

    const itemEl = e.target.closest('.carousel-3d-item');
    if (itemEl) {
      const slot = itemEl.dataset.slot;
      if (slot === 'right') {
        scheduleCarouselHoverScroll(1);
        return;
      }
      if (slot === 'left') {
        scheduleCarouselHoverScroll(-1);
        return;
      }
      if (slot === 'center') {
        stopCarouselHoverScroll();
        return;
      }
    }

    // Se o ponteiro saiu da zona lateral ativa (ex.: foi para o centro ou borda), interrompe
    if (carousel3dState.hoverDir !== 0) {
      const rect = stage.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const centerX = rect.width / 2;
      const inRightZone = relX > centerX + 46 && relX < rect.width - 8;
      const inLeftZone = relX < centerX - 46 && relX > 8;
      if (
        (carousel3dState.hoverDir === 1 && !inRightZone) ||
        (carousel3dState.hoverDir === -1 && !inLeftZone)
      ) {
        stopCarouselHoverScroll();
      }
    }
  });

  stage.addEventListener('pointerleave', () => {
    stopCarouselHoverScroll();
  });

  // Suporte a swipe em telas sensíveis ao toque (mobile)
  stage.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    carousel3dState.touchPaused = true;
    stopCarouselAutoPlay();
    carousel3dState.touchStartX = e.touches[0].clientX;
    carousel3dState.touchStartY = e.touches[0].clientY;
  }, { passive: true });

  stage.addEventListener('touchend', (e) => {
    carousel3dState.touchPaused = false;
    if (carousel3dState.touchStartX === null || !e.changedTouches || !e.changedTouches.length) {
      startCarouselAutoPlay();
      return;
    }
    const dx = e.changedTouches[0].clientX - carousel3dState.touchStartX;
    const dy = e.changedTouches[0].clientY - carousel3dState.touchStartY;
    carousel3dState.touchStartX = null;
    carousel3dState.touchStartY = null;

    if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) {
      stepCarousel3d(dx < 0 ? 1 : -1);
    }
    startCarouselAutoPlay();
  }, { passive: true });

  stage.addEventListener('touchcancel', () => {
    carousel3dState.touchPaused = false;
    carousel3dState.touchStartX = null;
    carousel3dState.touchStartY = null;
    startCarouselAutoPlay();
  }, { passive: true });

  // Suporte a rolagem horizontal no trackpad ou Shift + scroll
  stage.addEventListener('wheel', (e) => {
    if (carousel3dState.links.length <= 1) return;
    const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
    if (Math.abs(horiz) < 16) return;
    e.preventDefault();
    const now = Date.now();
    if (now < carousel3dState.wheelCooldown) return;
    carousel3dState.wheelCooldown = now + 360;
    stepCarousel3d(horiz > 0 ? 1 : -1);
  }, { passive: false });

  // Suporte a setas do teclado para acessibilidade
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepCarousel3d(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepCarousel3d(-1);
    }
  });
}

function updateCarousel3dPositions() {
  const stage = document.getElementById('carousel3dStage');
  const titleEl = document.getElementById('carousel3dTitle');
  const subtitleEl = document.getElementById('carousel3dSubtitle');
  const dotsEl = document.getElementById('carousel3dDots');
  if (!stage) return;

  const links = carousel3dState.links;
  const n = links.length;
  if (n === 0) return;

  const activeIdx = ((carousel3dState.activeIndex % n) + n) % n;
  carousel3dState.activeIndex = activeIdx;

  const items = stage.querySelectorAll('.carousel-3d-item');
  items.forEach((el, idx) => {
    let slot = 'hidden-right';
    if (n === 1) {
      slot = 'center';
    } else if (n === 2) {
      if (idx === activeIdx) {
        slot = 'center';
      } else {
        slot = activeIdx === 0 ? 'right' : 'left';
      }
    } else {
      let diff = (idx - activeIdx + n) % n;
      if (diff > n / 2) diff -= n;

      if (diff === 0) slot = 'center';
      else if (diff === -1) slot = 'left';
      else if (diff === 1) slot = 'right';
      else if (diff < -1) slot = 'hidden-left';
      else slot = 'hidden-right';
    }

    el.dataset.slot = slot;
    el.setAttribute('aria-current', slot === 'center' ? 'true' : 'false');
    el.tabIndex = slot === 'center' ? 0 : -1;

    const linkItem = links[idx];
    if (linkItem) {
      const isCopy = linkItem.linkType === 'copy';
      const titleText = linkItem.title || 'Item';
      const copyPreview = (linkItem.copyValue || '').trim();
      if (slot === 'center') {
        el.setAttribute('aria-label', isCopy
          ? (copyPreview ? `Copiar ${titleText}: ${copyPreview}` : `Copiar ${titleText}`)
          : `Abrir ${titleText}`);
      } else {
        el.setAttribute('aria-label', `Selecionar ${titleText} (${isCopy ? 'Copiar' : 'Abrir'})`);
      }
    }
  });

  const activeLink = links[activeIdx];
  if (activeLink) {
    const isCopyCard = activeLink.linkType === 'copy';
    const copyPreview = (activeLink.copyValue || '').trim();
    const subText = (activeLink.subtitle || '').trim() || (isCopyCard ? (copyPreview || 'Clique no ícone para copiar') : '');
    if (titleEl) titleEl.textContent = activeLink.title || '';
    if (subtitleEl) {
      subtitleEl.textContent = subText || '\u00A0';
      subtitleEl.classList.toggle('is-empty', !subText);
    }
  }

  if (dotsEl) {
    dotsEl.querySelectorAll('.carousel-3d-dot').forEach((dot, idx) => {
      const isCurrent = idx === activeIdx;
      dot.classList.toggle('active', isCurrent);
      if (isCurrent) {
        dot.setAttribute('aria-current', 'true');
      } else {
        dot.removeAttribute('aria-current');
      }
    });
  }
}

function renderCarouselLinks(carouselLinks) {
  const section = document.getElementById('carouselLinksSection');
  const stage = document.getElementById('carousel3dStage');
  const dotsEl = document.getElementById('carousel3dDots');
  const controlsEl = document.getElementById('carousel3dControls');
  const prevBtn = document.getElementById('btnCarouselPrev');
  const nextBtn = document.getElementById('btnCarouselNext');
  if (!section || !stage) return;

  stopCarouselHoverScroll();
  stopCarouselAutoPlay();

  const prevActiveId = carousel3dState.links[carousel3dState.activeIndex]?.id || null;
  carousel3dState.links = carouselLinks || [];

  if (carousel3dState.links.length === 0) {
    section.style.display = 'none';
    stage.innerHTML = '';
    if (dotsEl) dotsEl.innerHTML = '';
    carousel3dState.activeIndex = 0;
    return;
  }

  // Preserva o item centralizado caso ele continue no carrossel após edição
  const preservedIdx = prevActiveId
    ? carousel3dState.links.findIndex(l => l.id === prevActiveId)
    : -1;
  if (preservedIdx !== -1) {
    carousel3dState.activeIndex = preservedIdx;
  } else if (carousel3dState.activeIndex >= carousel3dState.links.length) {
    carousel3dState.activeIndex = 0;
  }

  const hasMultiple = carousel3dState.links.length > 1;
  section.style.display = 'flex';
  if (prevBtn) prevBtn.style.display = hasMultiple ? 'inline-flex' : 'none';
  if (nextBtn) nextBtn.style.display = hasMultiple ? 'inline-flex' : 'none';
  if (controlsEl) controlsEl.style.display = hasMultiple ? 'flex' : 'none';
  stage.innerHTML = '';

  carousel3dState.links.forEach((link, idx) => {
    const isCopyCard = link.linkType === 'copy';
    const item = document.createElement(isCopyCard ? 'button' : 'a');
    item.className = `carousel-3d-item ${isCopyCard ? 'carousel-3d-copy' : 'carousel-3d-url'} ${link.highlight ? 'highlighted' : ''}`;
    item.dataset.id = link.id;
    item.dataset.index = String(idx);
    const titleLabel = link.title || `Item ${idx + 1}`;
    item.title = `${titleLabel} — ${isCopyCard ? 'Copiar' : 'Abrir link'}`;
    item.setAttribute('aria-label', isCopyCard ? `Copiar ${titleLabel}` : `Abrir ${titleLabel}`);

    if (isCopyCard) {
      item.type = 'button';
    } else {
      item.href = formatUrl(link.url);
      item.target = '_blank';
      item.rel = 'noopener noreferrer';
    }

    item.addEventListener('click', (e) => {
      const slot = item.dataset.slot;
      if (slot !== 'center') {
        e.preventDefault();
        stopCarouselHoverScroll();
        stepCarousel3d(slot === 'left' ? -1 : 1);
        startCarouselAutoPlay();
        return;
      }
      if (isCopyCard) {
        copyLinkValue(link, () => registerLinkClick(link.id));
      } else {
        registerLinkClick(link.id);
      }
    });

    const iconHtml = formatIconHtml(link.icon);
    item.innerHTML = `
      <span class="carousel-3d-orb">
        ${iconHtml}
      </span>
      <span class="carousel-orb-action-badge ${isCopyCard ? 'is-copy' : 'is-url'}" aria-hidden="true">
        <i data-lucide="${isCopyCard ? 'copy' : 'external-link'}"></i>
      </span>
      <span class="carousel-3d-side-label" aria-hidden="true">${escapeHtml(titleLabel)}</span>
    `;

    stage.appendChild(item);
  });

  if (dotsEl) {
    dotsEl.innerHTML = '';
    if (hasMultiple) {
      dotsEl.style.display = 'flex';
      carousel3dState.links.forEach((link, idx) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'carousel-3d-dot';
        dot.title = `${link.title || `Item ${idx + 1}`} (${link.linkType === 'copy' ? 'Copiar' : 'Abrir'})`;
        dot.setAttribute('aria-label', `Ir para ${link.title || `item ${idx + 1}`}`);
        dot.addEventListener('click', () => {
          stopCarouselHoverScroll();
          goToCarousel3dIndex(idx);
          startCarouselAutoPlay();
        });
        dotsEl.appendChild(dot);
      });
    } else {
      dotsEl.style.display = 'none';
    }
  }

  bindCarousel3dStageEvents();
  updateCarousel3dPositions();
  refreshLucideIcons();
  startCarouselAutoPlay();
}

function renderLinksList(links) {
  const container = document.getElementById('linksList');
  const linksSection = container ? container.closest('.links-section') : null;
  const emptyState = document.getElementById('emptyLinksState');
  if (!container) return;
  container.innerHTML = '';

  const activeLinks = (links || []).filter(l => l.active !== false && !isLinkExpired(l));
  const carouselLinks = activeLinks.filter(l => l.displayMode === 'carousel');
  const listLinks = activeLinks.filter(l => l.displayMode !== 'carousel');

  renderCarouselLinks(carouselLinks);

  if (activeLinks.length === 0) {
    if (linksSection) linksSection.style.display = 'block';
    if (emptyState) {
      emptyState.style.display = 'block';
      const btn = emptyState.querySelector('button');
      const h3 = emptyState.querySelector('h3');
      const p = emptyState.querySelector('p');
      if (isOwnerViewing) {
        if (h3) h3.textContent = 'Página Pronta para Personalizar!';
        if (p) p.innerHTML = 'Adicione seus links (digite apenas <code>@usuario</code> ou <code>/canal</code>), foto, GIFs e temas no painel lateral.';
        if (btn) btn.style.display = 'inline-flex';
      } else {
        if (h3) h3.textContent = 'Nenhum link publicado ainda';
        if (p) p.textContent = 'Este perfil ainda não adicionou links públicos.';
        if (btn) btn.style.display = 'none';
      }
    }
    refreshLucideIcons();
    return;
  }

  if (emptyState) emptyState.style.display = 'none';

  if (listLinks.length === 0) {
    if (linksSection) linksSection.style.display = 'none';
    refreshLucideIcons();
    return;
  }

  if (linksSection) linksSection.style.display = 'block';

  let currentCategory = null;

  listLinks.forEach(link => {
    if (link.category && link.category.trim() !== '' && link.category !== currentCategory) {
      currentCategory = link.category.trim();
      const catHeader = document.createElement('div');
      catHeader.className = 'category-header';
      catHeader.innerHTML = `<span>✦</span> ${escapeHtml(currentCategory)}`;
      container.appendChild(catHeader);
    }

    const isCopyCard = link.linkType === 'copy';
    const card = document.createElement(isCopyCard ? 'button' : 'a');
    card.className = `link-card ${isCopyCard ? 'link-card-copy' : ''} ${link.highlight ? 'highlighted' : ''}`;
    card.dataset.id = link.id;

    if (isCopyCard) {
      card.type = 'button';
      const copyPreview = typeof link.copyValue === 'string' && link.copyValue.trim() ? link.copyValue : '';
      card.setAttribute('aria-label', copyPreview ? `Copiar ${link.title}: ${copyPreview}` : `Copiar ${link.title}`);
      card.addEventListener('click', () => {
        copyLinkValue(link, () => registerLinkClick(link.id));
      });
    } else {
      card.href = formatUrl(link.url);
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
      card.addEventListener('click', () => {
        registerLinkClick(link.id);
      });
    }

    const iconHtml = formatIconHtml(link.icon);
    const displaySub = link.subtitle || (isCopyCard && link.copyValue ? link.copyValue : '');

    card.innerHTML = `
      ${link.highlight ? '<span class="highlight-badge">✦ DESTAQUE</span>' : ''}
      <div class="link-main-content">
        <div class="link-icon-box">
          ${iconHtml}
        </div>
        <div class="link-text-content">
          <span class="link-title">${escapeHtml(link.title)}</span>
          ${displaySub ? `<span class="link-subtitle">${escapeHtml(displaySub)}</span>` : ''}
        </div>
      </div>
      <div class="link-action-indicator">
        <i data-lucide="${isCopyCard ? 'copy' : 'arrow-up-right'}"></i>
      </div>
    `;

    container.appendChild(card);
  });

  refreshLucideIcons();
}

const CLICK_DEDUP_MS = 30 * 1000;

function getScopedDedupStorageKey(baseKey) {
  const scope = (currentSession && currentSession.user && currentSession.user.id)
    ? currentSession.user.id
    : 'anon';
  return `${baseKey}:${scope}`;
}

function shouldRecordRateLimitedEvent(storageKey, entityId, cooldownMs) {
  if (!entityId) return false;
  const now = Date.now();
  try {
    const raw = sessionStorage.getItem(storageKey);
    const map = raw ? JSON.parse(raw) : {};
    const lastTs = Number(map[entityId] || 0);
    if (lastTs && now - lastTs < cooldownMs) {
      return false;
    }
    map[entityId] = now;
    // Mantém o mapa compacto no sessionStorage
    const entries = Object.entries(map).filter(([, ts]) => now - Number(ts) < Math.max(cooldownMs * 2, 10 * 60 * 1000));
    sessionStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(entries.slice(-50))));
    return true;
  } catch (_) {
    return true;
  }
}

function clearRateLimitedEvent(storageKey, entityId) {
  if (!storageKey || !entityId) return;
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return;
    const map = JSON.parse(raw);
    if (entityId in map) {
      delete map[entityId];
      sessionStorage.setItem(storageKey, JSON.stringify(map));
    }
  } catch (_) {}
}

/**
 * Registra clique aproximado em link ativo/não expirado.
 * Nota interna: além da deduplicação por sessão (30s por link), o backend aplica throttle global
 * anti-flood de 1s por link (sem armazenar IP/PII), podendo subcontar cliques simultâneos.
 */
function registerLinkClick(linkId) {
  const item = (appState.links || []).find(l => l.id === linkId);
  if (!item || item.active === false || isLinkExpired(item)) return false;

  // Evita que auto-cliques do dono no próprio perfil inflem as métricas públicas
  if (isOwnerViewing && isSupabaseConfigured() && currentSession) return false;

  const clickStorageKey = getScopedDedupStorageKey('aemeath_click_dedup_v1');
  if (!shouldRecordRateLimitedEvent(clickStorageKey, linkId, CLICK_DEDUP_MS)) {
    return false;
  }

  item.clicks = (item.clicks || 0) + 1;
  if (isSupabaseConfigured() && isUuid(linkId)) {
    AuthDB.incrementLinkClick(linkId).then(ok => {
      if (!ok) {
        item.clicks = Math.max(0, (item.clicks || 1) - 1);
        clearRateLimitedEvent(clickStorageKey, linkId);
      }
    });
  } else {
    saveLocalCache();
  }
  return true;
}

function isUuid(str) {
  return typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

/**
 * Sanitiza URLs de navegação — permite apenas http, https, mailto e tel (bloqueia javascript:, data:, etc.)
 */
function formatUrl(url) {
  if (!url || typeof url !== 'string') return '#';
  let trimmed = url.trim();
  if (!trimmed) return '#';

  // Bloqueia explicitamente protocolos perigosos
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return '#';
  }

  if (!/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) {
    trimmed = 'https://' + trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
      return parsed.href;
    }
  } catch (_) {
    return '#';
  }
  return '#';
}

/**
 * Sanitiza URLs de imagens/GIFs — bloqueia javascript: e data:image/svg+xml (previne XSS via SVG)
 */
function sanitizeImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'none') return '';

  // Permite stickers oficiais internos em /Aemeath/*.gif
  if (/^\/Aemeath\/[a-z0-9_-]+\.gif$/i.test(trimmed)) {
    return trimmed;
  }

  // Permite data URI apenas para formatos raster/animados seguros (NUNCA svg+xml)
  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch (_) {
    return '';
  }
  return '';
}

function formatIconHtml(icon) {
  if (!icon || typeof icon !== 'string' || icon.trim() === '') {
    return '<i data-lucide="link"></i>';
  }
  icon = icon.trim();

  // 1. Imagem / GIF seguro (URL ou DataURL raster)
  const safeImg = sanitizeImageUrl(icon);
  if (safeImg) {
    return `<img src="${escapeHtml(safeImg)}" alt="" class="link-icon-img">`;
  }

  // 2. SVG oficial do catálogo interno confiável
  if (typeof PLATFORM_ICONS !== 'undefined' && PLATFORM_ICONS[icon.toLowerCase()]) {
    return PLATFORM_ICONS[icon.toLowerCase()].svg;
  }

  // 3. Nome de ícone Lucide estritamente validado (apenas a-z, 0-9 e hífen)
  if (/^[a-z0-9-]{2,30}$/i.test(icon)) {
    return `<i data-lucide="${escapeHtml(icon.toLowerCase())}"></i>`;
  }

  // 4. Emoji / texto curto SEMPRE escapado contra XSS
  return `<span class="emoji-icon">${escapeHtml(icon.slice(0, 8))}</span>`;
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ========================================================
   TEMAS (EM INGLÊS) E WALLPAPER (IMAGENS & GIFS)
   ======================================================== */
const AVAILABLE_THEMES = [
  'cyber-neon',
  'black-gold',
  'pastel-sakura',
  'dark-modern',
  'cyberpunk',
  'shorekeeper-tide',
  'midnight-arcade',
  'sakura-dream',
  'golden-noir',
  'y2k-chrome',
  'cozy-cafe',
  'forest-spirit',
  'mono-minimal'
];

const LIGHT_THEMES = ['pastel-sakura', 'sakura-dream', 'y2k-chrome', 'cozy-cafe', 'mono-minimal'];

const THEME_LABELS = {
  'cyber-neon': 'Cyber Starlight',
  'black-gold': 'Golden Darkness',
  'pastel-sakura': 'Pastel Sakura',
  'dark-modern': 'Obsidian Glass',
  'cyberpunk': 'Cyberpunk',
  'shorekeeper-tide': 'Shorekeeper Tide',
  'midnight-arcade': 'Midnight Arcade',
  'sakura-dream': 'Sakura Dream',
  'golden-noir': 'Golden Noir',
  'y2k-chrome': 'Y2K Chrome',
  'cozy-cafe': 'Cozy Café',
  'forest-spirit': 'Forest Spirit',
  'mono-minimal': 'Mono Minimal'
};

function applyTheme(themeName, shouldSync = true) {
  if (!AVAILABLE_THEMES.includes(themeName)) {
    themeName = 'cyber-neon';
  }
  document.documentElement.setAttribute('data-theme', themeName);
  document.documentElement.setAttribute('data-theme-mode', LIGHT_THEMES.includes(themeName) ? 'light' : 'dark');
  appState.settings.theme = themeName;

  document.querySelectorAll('.theme-card').forEach(card => {
    card.classList.toggle('active', card.dataset.themeName === themeName);
  });

  if (shouldSync) syncProfileSettings(false);
}

function applyButtonShape(shape, shouldSync = true) {
  const validShapes = ['rounded-pill', 'rounded-md', 'square'];
  if (!validShapes.includes(shape)) shape = 'rounded-pill';

  document.body.classList.remove('btn-shape-rounded-pill', 'btn-shape-rounded-md', 'btn-shape-square');
  document.body.classList.add(`btn-shape-${shape}`);
  appState.settings.buttonShape = shape;

  document.querySelectorAll('.shape-btn[data-shape]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.shape === shape);
  });

  if (shouldSync) syncProfileSettings(false);
}

function applyWallpaper(wallpaperUrl, blur = 0, overlay = 40, shouldSync = true, debouncedSync = false) {
  const layer = document.getElementById('wallpaperLayer');
  const overlayEl = document.getElementById('wallpaperOverlay');
  const blurSlider = document.getElementById('wallpaperBlurSlider');
  const blurLabel = document.getElementById('blurValueLabel');
  const overlaySlider = document.getElementById('wallpaperOverlaySlider');
  const overlayLabel = document.getElementById('overlayValueLabel');
  const inputWpUrl = document.getElementById('inputWallpaperUrl');

  const previousWallpaper = appState.settings.wallpaper;

  appState.settings.wallpaper = wallpaperUrl;
  appState.settings.wallpaperBlur = parseInt(blur, 10) || 0;
  appState.settings.wallpaperOverlay = parseInt(overlay, 10) || 0;

  if (
    shouldSync &&
    previousWallpaper !== wallpaperUrl &&
    currentSession &&
    isSupabaseConfigured()
  ) {
    AuthDB.cleanupUnusedMedia(currentSession.user.id, 'wallpapers', [wallpaperUrl]);
  }

  if (blurSlider) blurSlider.value = appState.settings.wallpaperBlur;
  if (blurLabel) blurLabel.textContent = `${appState.settings.wallpaperBlur}px`;
  if (overlaySlider) overlaySlider.value = appState.settings.wallpaperOverlay;
  if (overlayLabel) overlayLabel.textContent = `${appState.settings.wallpaperOverlay}%`;
  if (inputWpUrl) {
    if (wallpaperUrl && wallpaperUrl !== 'none' && !wallpaperUrl.startsWith('data:image/')) {
      inputWpUrl.value = wallpaperUrl;
    } else if (!wallpaperUrl || wallpaperUrl === 'none') {
      inputWpUrl.value = '';
    }
  }

  document.querySelectorAll('.wp-preset-card').forEach(card => {
    card.classList.toggle('active', card.dataset.wp === wallpaperUrl);
  });

  const safeWp = sanitizeImageUrl(wallpaperUrl);
  if (safeWp) {
    if (layer) {
      const cssSafe = safeWp.replace(/["'()\\\n\r]/g, '');
      layer.style.backgroundImage = `url("${cssSafe}")`;
      layer.style.backgroundPosition = 'center';
      layer.style.filter = `blur(${appState.settings.wallpaperBlur}px)`;
      layer.classList.add('active');
    }
    if (overlayEl) {
      const alpha = (appState.settings.wallpaperOverlay / 100).toFixed(2);
      overlayEl.style.backgroundColor = `rgba(0, 0, 0, ${alpha})`;
      overlayEl.classList.add('active');
    }
  } else {
    clearWallpaperVisual();
  }

  if (shouldSync) syncProfileSettings(debouncedSync);
}

/* ========================================================
   OPACIDADE DO CARTÃO (GLASSMORPHISM), FONTES & EFEITOS DE FUNDO
   ======================================================== */
function applyCardOpacity(opacity = 85, shouldSync = true, debouncedSync = false) {
  const val = Math.max(25, Math.min(100, parseInt(opacity, 10) || 85));
  appState.settings.cardOpacity = val;
  document.documentElement.style.setProperty('--card-alpha', (val / 100).toFixed(2));

  const slider = document.getElementById('cardOpacitySlider');
  const label = document.getElementById('cardOpacityValueLabel');
  if (slider) slider.value = val;
  if (label) label.textContent = `${val}%`;

  if (shouldSync) syncProfileSettings(debouncedSync);
}

function applyFontStyle(fontStyle = 'cyber', shouldSync = true) {
  const valid = ['modern', 'cyber', 'elegant'];
  if (!valid.includes(fontStyle)) fontStyle = 'cyber';

  document.body.classList.remove('font-style-modern', 'font-style-cyber', 'font-style-elegant');
  document.body.classList.add(`font-style-${fontStyle}`);
  appState.settings.fontStyle = fontStyle;

  document.querySelectorAll('.font-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.font === fontStyle);
  });

  if (shouldSync) syncProfileSettings(false);
}

let bgEffectRafId = null;
let bgEffectCurrentType = 'none';
let bgEffectParticles = [];
let bgEffectResizeBound = false;

function stopBgEffectAnimation() {
  if (bgEffectRafId) {
    cancelAnimationFrame(bgEffectRafId);
    bgEffectRafId = null;
  }
  bgEffectCurrentType = 'none';
  bgEffectParticles = [];
  const canvas = document.getElementById('bgEffectCanvas');
  if (canvas) {
    canvas.classList.remove('active');
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

function createBgParticles(type, w, h) {
  const count = type === 'cyber' ? 42 : type === 'starlight' ? 50 : 34;
  const list = [];
  for (let i = 0; i < count; i++) {
    if (type === 'sakura') {
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 5 + Math.random() * 6,
        vx: -0.4 - Math.random() * 0.7,
        vy: 0.7 + Math.random() * 1.1,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.035,
        sway: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.45
      });
    } else if (type === 'starlight') {
      const colors = ['#67e8f9', '#f9a8d4', '#fde68a', '#ffffff'];
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1 + Math.random() * 2.2,
        vy: -0.15 - Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
        speed: 0.02 + Math.random() * 0.03,
        color: colors[i % colors.length]
      });
    } else if (type === 'snow') {
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.5 + Math.random() * 3.2,
        vy: 0.6 + Math.random() * 1.1,
        sway: Math.random() * Math.PI * 2,
        alpha: 0.35 + Math.random() * 0.5
      });
    } else if (type === 'cyber') {
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        len: 14 + Math.random() * 26,
        vy: 2.2 + Math.random() * 3.6,
        color: i % 3 === 0 ? '#ec4899' : '#06b6d4',
        alpha: 0.25 + Math.random() * 0.45
      });
    }
  }
  return list;
}

function startBgEffectAnimation(type) {
  stopBgEffectAnimation();
  if (!type || type === 'none') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.getElementById('bgEffectCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  if (!bgEffectResizeBound) {
    bgEffectResizeBound = true;
    window.addEventListener('resize', () => {
      if (bgEffectCurrentType !== 'none') {
        const c = document.getElementById('bgEffectCanvas');
        if (c) {
          c.width = window.innerWidth;
          c.height = window.innerHeight;
        }
      }
    });
  }

  bgEffectCurrentType = type;
  bgEffectParticles = createBgParticles(type, canvas.width, canvas.height);
  canvas.classList.add('active');

  const tick = () => {
    if (bgEffectCurrentType !== type) return;
    if (!document.hidden) {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const p of bgEffectParticles) {
        if (type === 'sakura') {
          p.sway += 0.02;
          p.x += p.vx + Math.sin(p.sway) * 0.5;
          p.y += p.vy;
          p.angle += p.spin;
          if (p.y > h + 20) { p.y = -15; p.x = Math.random() * w; }
          if (p.x < -20) p.x = w + 15;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = `rgba(251, 182, 206, ${p.alpha})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (type === 'starlight') {
          p.y += p.vy;
          p.phase += p.speed;
          if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
          const a = 0.25 + ((Math.sin(p.phase) + 1) / 2) * 0.75;
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (type === 'snow') {
          p.sway += 0.015;
          p.x += Math.sin(p.sway) * 0.45;
          p.y += p.vy;
          if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
          ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (type === 'cyber') {
          p.y += p.vy;
          if (p.y > h + p.len) { p.y = -p.len; p.x = Math.random() * w; }
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x, p.y + p.len);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    bgEffectRafId = requestAnimationFrame(tick);
  };

  bgEffectRafId = requestAnimationFrame(tick);
}

function applyBgEffect(effect = 'none', shouldSync = true) {
  const valid = ['none', 'sakura', 'starlight', 'snow', 'cyber'];
  if (!valid.includes(effect)) effect = 'none';

  appState.settings.bgEffect = effect;
  document.querySelectorAll('.effect-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.effect === effect);
  });

  startBgEffectAnimation(effect);
  if (shouldSync) syncProfileSettings(false);
}

/* ========================================================
   UPLOAD UNIFICADO (SUPABASE STORAGE CDN OU BASE64 LOCAL)
   ======================================================== */
async function handleMediaFileUpload(file, folder) {
  if (currentSession && isSupabaseConfigured()) {
    showToast('Enviando arquivo para a nuvem...');
    return await AuthDB.uploadMedia(currentSession.user.id, file, folder);
  }

  // Fallback local Base64
  const maxLocalMb = folder === 'wallpapers' ? 6 : 4;
  if (file.size > maxLocalMb * 1024 * 1024) {
    throw new Error(`No modo local o limite é ${maxLocalMb}MB. Conecte o Supabase para até 10MB ou use URL.`);
  }
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (evt) => resolve(evt.target.result);
    reader.onerror = () => reject(new Error('Falha ao ler arquivo local.'));
    reader.readAsDataURL(file);
  });
}

/* ========================================================
   RECORTE & ZOOM UNIVERSAL DE IMAGENS (AVATAR, ÍCONE DE LINK E WALLPAPER)
   ======================================================== */
const IMAGE_CROP_CONFIGS = {
  avatar: {
    title: 'Enquadrar Foto de Perfil',
    subtitle: 'Arraste a imagem e ajuste o zoom para escolher o corte ideal',
    stageW: 280,
    stageH: 280,
    previewW: 560,
    previewH: 560,
    exportW: 512,
    exportH: 512,
    maskMode: 'circle',
    filePrefix: 'avatar'
  },
  icon: {
    title: 'Enquadrar Ícone do Link',
    subtitle: 'Centralize a imagem para ficar perfeita no card ou carrossel 3D',
    stageW: 280,
    stageH: 280,
    previewW: 560,
    previewH: 560,
    exportW: 512,
    exportH: 512,
    maskMode: 'rounded',
    filePrefix: 'icon'
  },
  wallpaper: {
    title: 'Enquadrar Wallpaper',
    subtitle: 'Arraste e dê zoom para definir o recorte do plano de fundo (16:9)',
    stageW: 384,
    stageH: 216,
    previewW: 768,
    previewH: 432,
    exportW: 1920,
    exportH: 1080,
    maskMode: 'rect',
    filePrefix: 'wallpaper'
  }
};

const avatarCropState = {
  mode: 'avatar',
  stageW: 280,
  stageH: 280,
  previewW: 560,
  previewH: 560,
  exportW: 512,
  exportH: 512,
  filePrefix: 'avatar',
  img: null,
  mimeType: 'image/webp',
  fileName: 'avatar.webp',
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  isDragging: false,
  dragStartX: 0,
  dragStartY: 0,
  dragOriginX: 0,
  dragOriginY: 0,
  objectUrl: null
};

async function uploadAndSaveAvatar(file, successMessage = 'Avatar salvo com sucesso!') {
  const inputAvatarUrl = document.getElementById('inputAvatarUrl');
  const inputName = document.getElementById('inputName');
  const uploadedUrl = await handleMediaFileUpload(file, 'avatars');
  if (inputAvatarUrl) inputAvatarUrl.value = uploadedUrl;
  appState.profile.avatarUrl = uploadedUrl;
  updateAvatarPreview(uploadedUrl, inputName ? inputName.value : '');
  renderPublicView();
  syncProfileSettings(false);
  if (currentSession && isSupabaseConfigured()) {
    AuthDB.cleanupUnusedMedia(currentSession.user.id, 'avatars', [uploadedUrl]);
  }
  showToast(successMessage);
}

async function uploadAndApplyLinkIcon(file, successMessage = 'Ícone carregado!') {
  const linkInputIcon = document.getElementById('linkInputIcon');
  const uploadedUrl = await handleMediaFileUpload(file, 'icons');
  hasPendingLinkIconUpload = true;
  if (linkInputIcon) linkInputIcon.value = uploadedUrl;
  updateLinkIconMiniPreview(uploadedUrl);
  document.querySelectorAll('.platform-btn-pick').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.sticker-pick-btn').forEach(s => s.classList.remove('active'));
  showToast(successMessage);
}

async function uploadAndSaveWallpaper(file, successMessage = 'Wallpaper aplicado!') {
  const uploadedUrl = await handleMediaFileUpload(file, 'wallpapers');
  applyWallpaper(uploadedUrl, appState.settings.wallpaperBlur, appState.settings.wallpaperOverlay, true);
  showToast(successMessage);
}

function syncUnusedLinkIcons() {
  if (!currentSession || !isSupabaseConfigured()) return;
  const activeIconUrls = (appState.links || []).map(l => l.icon).filter(Boolean);
  AuthDB.cleanupUnusedMedia(currentSession.user.id, 'icons', activeIconUrls);
}

function getAvatarCropStageMetrics(img, zoom) {
  const sw = avatarCropState.stageW;
  const sh = avatarCropState.stageH;
  const baseScale = Math.max(sw / img.naturalWidth, sh / img.naturalHeight);
  const drawW = img.naturalWidth * baseScale * zoom;
  const drawH = img.naturalHeight * baseScale * zoom;
  const maxX = Math.max(0, (drawW - sw) / 2);
  const maxY = Math.max(0, (drawH - sh) / 2);
  return { drawW, drawH, maxX, maxY };
}

function clampAvatarCropOffsets() {
  if (!avatarCropState.img) return;
  const { maxX, maxY } = getAvatarCropStageMetrics(avatarCropState.img, avatarCropState.zoom);
  avatarCropState.offsetX = Math.max(-maxX, Math.min(maxX, avatarCropState.offsetX));
  avatarCropState.offsetY = Math.max(-maxY, Math.min(maxY, avatarCropState.offsetY));
}

function renderCropToCanvas(ctx, targetW, targetH) {
  if (!ctx || !avatarCropState.img) return;
  const { drawW, drawH } = getAvatarCropStageMetrics(avatarCropState.img, avatarCropState.zoom);
  const ratioX = targetW / avatarCropState.stageW;
  const ratioY = targetH / avatarCropState.stageH;
  const w = drawW * ratioX;
  const h = drawH * ratioY;
  const x = (targetW - w) / 2 + avatarCropState.offsetX * ratioX;
  const y = (targetH - h) / 2 + avatarCropState.offsetY * ratioY;

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(avatarCropState.img, x, y, w, h);
}

function drawAvatarCropPreview() {
  const canvas = document.getElementById('avatarCropCanvas');
  const slider = document.getElementById('avatarCropZoomSlider');
  const label = document.getElementById('avatarCropZoomValue');
  if (!canvas || !avatarCropState.img) return;

  clampAvatarCropOffsets();
  const ctx = canvas.getContext('2d');
  renderCropToCanvas(ctx, avatarCropState.previewW, avatarCropState.previewH);

  if (slider) slider.value = avatarCropState.zoom.toFixed(2);
  if (label) label.textContent = `${Math.round(avatarCropState.zoom * 100)}%`;
}

function setAvatarCropZoom(nextZoom) {
  const clamped = Math.max(1, Math.min(3.5, Number(nextZoom) || 1));
  const prevZoom = avatarCropState.zoom || 1;
  if (prevZoom > 0) {
    avatarCropState.offsetX *= clamped / prevZoom;
    avatarCropState.offsetY *= clamped / prevZoom;
  }
  avatarCropState.zoom = clamped;
  drawAvatarCropPreview();
}

function showImageCropModal(img, mimeType, fileName, mode = 'avatar') {
  const modal = document.getElementById('avatarCropModal');
  const stage = document.getElementById('avatarCropStage');
  const canvas = document.getElementById('avatarCropCanvas');
  const mask = document.getElementById('avatarCropMask');
  const titleEl = document.getElementById('avatarCropTitle');
  const subtitleEl = document.getElementById('avatarCropSubtitle');
  if (!modal) return;

  const cfg = IMAGE_CROP_CONFIGS[mode] || IMAGE_CROP_CONFIGS.avatar;
  avatarCropState.mode = mode;
  avatarCropState.stageW = cfg.stageW;
  avatarCropState.stageH = cfg.stageH;
  avatarCropState.previewW = cfg.previewW;
  avatarCropState.previewH = cfg.previewH;
  avatarCropState.exportW = cfg.exportW;
  avatarCropState.exportH = cfg.exportH;
  avatarCropState.filePrefix = cfg.filePrefix;

  avatarCropState.img = img;
  avatarCropState.mimeType = mimeType === 'image/png' ? 'image/png' : 'image/webp';
  avatarCropState.fileName = fileName || `${cfg.filePrefix}-cropped.${avatarCropState.mimeType === 'image/png' ? 'png' : 'webp'}`;
  avatarCropState.zoom = 1;
  avatarCropState.offsetX = 0;
  avatarCropState.offsetY = 0;

  if (titleEl) titleEl.textContent = cfg.title;
  if (subtitleEl) subtitleEl.textContent = cfg.subtitle;
  if (stage) {
    stage.classList.toggle('crop-mode-wallpaper', mode === 'wallpaper');
  }
  if (canvas) {
    canvas.width = cfg.previewW;
    canvas.height = cfg.previewH;
  }
  if (mask) {
    let effectiveMask = cfg.maskMode;
    if (mode === 'icon' && document.getElementById('linkInputDisplayMode')?.value === 'carousel') {
      effectiveMask = 'circle';
    }
    mask.className = 'avatar-crop-circle-mask';
    if (effectiveMask === 'rounded') mask.classList.add('mask-rounded');
    if (effectiveMask === 'rect') mask.classList.add('mask-rect');
  }

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  drawAvatarCropPreview();
  refreshLucideIcons();
}

function closeAvatarCropModal() {
  const modal = document.getElementById('avatarCropModal');
  if (modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }
  if (avatarCropState.objectUrl) {
    URL.revokeObjectURL(avatarCropState.objectUrl);
    avatarCropState.objectUrl = null;
  }
  avatarCropState.img = null;
  avatarCropState.isDragging = false;
}

function openImageCropModalFromFile(file, mode = 'avatar') {
  if (avatarCropState.objectUrl) {
    URL.revokeObjectURL(avatarCropState.objectUrl);
    avatarCropState.objectUrl = null;
  }
  const cfg = IMAGE_CROP_CONFIGS[mode] || IMAGE_CROP_CONFIGS.avatar;
  const url = URL.createObjectURL(file);
  avatarCropState.objectUrl = url;
  const img = new Image();
  img.onload = () => {
    const ext = file.type === 'image/png' ? 'png' : 'webp';
    showImageCropModal(img, file.type, `${cfg.filePrefix}-cropped.${ext}`, mode);
  };
  img.onerror = () => {
    closeAvatarCropModal();
    showToast('Não foi possível carregar essa imagem para recorte.', 'error');
  };
  img.src = url;
}

function openImageCropModalFromUrl(rawUrl, mode = 'avatar') {
  const safeUrl = sanitizeImageUrl(rawUrl);
  if (!safeUrl) {
    const msgMap = {
      avatar: 'Escolha ou informe uma imagem de perfil primeiro.',
      icon: 'Informe ou envie uma imagem de ícone primeiro.',
      wallpaper: 'Escolha ou informe um wallpaper primeiro.'
    };
    showToast(msgMap[mode] || 'Escolha ou informe uma imagem primeiro.', 'error');
    return;
  }
  if (/\.gif(\?|$)/i.test(safeUrl) || /^data:image\/gif/i.test(safeUrl)) {
    showToast('GIFs animados mantêm a animação original sem recorte.', 'error');
    return;
  }
  const cfg = IMAGE_CROP_CONFIGS[mode] || IMAGE_CROP_CONFIGS.avatar;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    showImageCropModal(img, 'image/webp', `${cfg.filePrefix}-cropped.webp`, mode);
  };
  img.onerror = () => {
    showToast('Essa URL externa bloqueia recorte direto. Envie o arquivo do computador para recortar!', 'error');
  };
  img.src = safeUrl;
}

function exportCroppedAvatarFile() {
  return new Promise((resolve, reject) => {
    if (!avatarCropState.img) {
      reject(new Error('Nenhuma imagem carregada para recorte.'));
      return;
    }
    const offscreen = document.createElement('canvas');
    offscreen.width = avatarCropState.exportW;
    offscreen.height = avatarCropState.exportH;
    const ctx = offscreen.getContext('2d');
    renderCropToCanvas(ctx, avatarCropState.exportW, avatarCropState.exportH);

    const mime = avatarCropState.mimeType;
    const quality = mime === 'image/png' ? undefined : 0.92;

    try {
      offscreen.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Falha ao gerar imagem recortada.'));
          return;
        }
        const finalMime = blob.type || mime;
        const ext = finalMime === 'image/png' ? 'png' : finalMime === 'image/jpeg' ? 'jpg' : 'webp';
        resolve(new File([blob], `${avatarCropState.filePrefix}-cropped.${ext}`, { type: finalMime }));
      }, mime, quality);
    } catch (err) {
      reject(new Error('Não foi possível recortar esta imagem externa. Envie o arquivo pelo botão de upload.'));
    }
  });
}

function initAvatarCropHandlers() {
  const stage = document.getElementById('avatarCropStage');
  const zoomSlider = document.getElementById('avatarCropZoomSlider');
  const btnZoomOut = document.getElementById('btnCropZoomOut');
  const btnZoomIn = document.getElementById('btnCropZoomIn');
  const btnReset = document.getElementById('btnCropReset');
  const btnCancel = document.getElementById('btnCropCancel');
  const btnClose = document.getElementById('closeAvatarCropBtn');
  const btnApply = document.getElementById('btnCropApply');

  if (stage) {
    stage.addEventListener('pointerdown', (e) => {
      if (!avatarCropState.img) return;
      avatarCropState.isDragging = true;
      avatarCropState.dragStartX = e.clientX;
      avatarCropState.dragStartY = e.clientY;
      avatarCropState.dragOriginX = avatarCropState.offsetX;
      avatarCropState.dragOriginY = avatarCropState.offsetY;
      stage.classList.add('dragging');
      if (stage.setPointerCapture) stage.setPointerCapture(e.pointerId);
    });

    stage.addEventListener('pointermove', (e) => {
      if (!avatarCropState.isDragging || !avatarCropState.img) return;
      const rect = stage.getBoundingClientRect();
      const scaleX = rect.width > 0 ? avatarCropState.stageW / rect.width : 1;
      const scaleY = rect.height > 0 ? avatarCropState.stageH / rect.height : 1;
      const dx = (e.clientX - avatarCropState.dragStartX) * scaleX;
      const dy = (e.clientY - avatarCropState.dragStartY) * scaleY;
      avatarCropState.offsetX = avatarCropState.dragOriginX + dx;
      avatarCropState.offsetY = avatarCropState.dragOriginY + dy;
      drawAvatarCropPreview();
    });

    const endDrag = (e) => {
      if (!avatarCropState.isDragging) return;
      avatarCropState.isDragging = false;
      stage.classList.remove('dragging');
      if (stage.releasePointerCapture && e.pointerId !== undefined) {
        try { stage.releasePointerCapture(e.pointerId); } catch (_) {}
      }
    };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    stage.addEventListener('wheel', (e) => {
      if (!avatarCropState.img) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      setAvatarCropZoom(avatarCropState.zoom + delta);
    }, { passive: false });
  }

  if (zoomSlider) {
    zoomSlider.addEventListener('input', () => {
      setAvatarCropZoom(parseFloat(zoomSlider.value));
    });
  }

  if (btnZoomOut) btnZoomOut.addEventListener('click', () => setAvatarCropZoom(avatarCropState.zoom - 0.15));
  if (btnZoomIn) btnZoomIn.addEventListener('click', () => setAvatarCropZoom(avatarCropState.zoom + 0.15));
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      avatarCropState.zoom = 1;
      avatarCropState.offsetX = 0;
      avatarCropState.offsetY = 0;
      drawAvatarCropPreview();
    });
  }

  if (btnCancel) btnCancel.addEventListener('click', closeAvatarCropModal);
  if (btnClose) btnClose.addEventListener('click', closeAvatarCropModal);

  if (btnApply) {
    btnApply.addEventListener('click', async () => {
      try {
        btnApply.disabled = true;
        const croppedFile = await exportCroppedAvatarFile();
        if (avatarCropState.mode === 'icon') {
          await uploadAndApplyLinkIcon(croppedFile, 'Ícone recortado e aplicado!');
        } else if (avatarCropState.mode === 'wallpaper') {
          await uploadAndSaveWallpaper(croppedFile, 'Wallpaper recortado e aplicado!');
        } else {
          await uploadAndSaveAvatar(croppedFile, 'Foto de perfil recortada e salva!');
        }
        closeAvatarCropModal();
      } catch (err) {
        showToast(err.message || 'Erro ao salvar recorte da imagem.', 'error');
      } finally {
        btnApply.disabled = false;
      }
    });
  }
}

/* ========================================================
   SELETOR DE PLATAFORMAS & RESOLUÇÃO (@ E /)
   ======================================================== */
let currentSelectedPlatformKey = null;

function renderPlatformPicker() {
  const container = document.getElementById('platformSvgPicker');
  if (!container || typeof PLATFORM_ICONS === 'undefined') return;
  container.innerHTML = '';

  for (const [key, platform] of Object.entries(PLATFORM_ICONS)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'platform-btn-pick';
    btn.dataset.platformKey = key;
    btn.title = platform.name;
    btn.innerHTML = `${platform.svg} <span>${escapeHtml(platform.name)}</span>`;

    btn.addEventListener('click', () => selectPlatform(key));
    container.appendChild(btn);
  }
}

/**
 * Renderiza a galeria de 18 stickers animados Aemeath (GIF) para escolher como ícone de link
 */
function renderAemeathStickerPicker() {
  const container = document.getElementById('aemeathStickerPicker');
  if (!container || typeof AEMEATH_STICKERS === 'undefined') return;
  container.innerHTML = '';

  AEMEATH_STICKERS.forEach(sticker => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sticker-pick-btn';
    btn.dataset.stickerPath = sticker.path;
    btn.title = `Aemeath: ${sticker.label}`;
    btn.innerHTML = `<img src="${escapeHtml(sticker.path)}" alt="${escapeHtml(sticker.label)}" loading="lazy" decoding="async">`;

    btn.addEventListener('click', () => {
      const iconInput = document.getElementById('linkInputIcon');
      if (iconInput) iconInput.value = sticker.path;
      updateLinkIconMiniPreview(sticker.path);
      document.querySelectorAll('.platform-btn-pick').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.sticker-pick-btn').forEach(s => {
        s.classList.toggle('active', s.dataset.stickerPath === sticker.path);
      });
    });

    container.appendChild(btn);
  });
}

/**
 * CATÁLOGO VISUAL DE BADGES / MASCOTES COM EMOTES ANIMADOS DA AEMEATH
 */
const MASCOT_BADGE_GROUPS = [
  {
    group: '✦ Emotes Aemeath (GIF)',
    items: [
      { value: 'gif:happy Online', gif: '/Aemeath/happy.gif', label: 'Online', hint: 'Disponível' },
      { value: 'gif:festive Live', gif: '/Aemeath/festive.gif', label: 'Live', hint: 'Ao vivo' },
      { value: 'gif:keyboard Criando', gif: '/Aemeath/keyboard.gif', label: 'Criando', hint: 'No PC' },
      { value: 'gif:score Jogando', gif: '/Aemeath/score.gif', label: 'Jogando', hint: 'Em partida' },
      { value: 'gif:discord Negado', gif: '/Aemeath/discord.gif', label: 'Negado', hint: 'Recusando' },
      { value: 'gif:love2 Carinho', gif: '/Aemeath/love2.gif', label: 'Carinho', hint: 'Vibe fofa' },
      { value: 'gif:notification Novidades', gif: '/Aemeath/notification.gif', label: 'Novidades', hint: 'Aviso' },
      { value: 'gif:cake Festa', gif: '/Aemeath/cake.gif', label: 'Festa', hint: 'Comemorando' },
      { value: 'gif:money Apoie', gif: '/Aemeath/money.gif', label: 'Apoie', hint: 'Pix / Loja' },
      { value: 'gif:exhausted Cansado', gif: '/Aemeath/exhausted.gif', label: 'Cansado', hint: 'Sem bateria' },
      { value: 'gif:angry Tiltado', gif: '/Aemeath/angry.gif', label: 'Tiltado', hint: 'Modo fúria' },
      { value: 'gif:dead AFK', gif: '/Aemeath/dead.gif', label: 'AFK', hint: 'Ausente' }
    ]
  },
  {
    group: 'Emojis Clássicos',
    items: [
      { value: '🌸 Online', emoji: '🌸', label: 'Online', hint: 'Clássico' },
      { value: '🎮 Live', emoji: '🎮', label: 'Live', hint: 'Streaming' },
      { value: '✦ Cyber', emoji: '✦', label: 'Cyber', hint: 'Estrela' },
      { value: '⚡ Foco', emoji: '⚡', label: 'Foco', hint: 'Criando' },
      { value: '💤 AFK', emoji: '💤', label: 'AFK', hint: 'Dormindo' }
    ]
  },
  {
    group: 'Visibilidade',
    items: [
      { value: 'none', emoji: '🚫', label: 'Ocultar', hint: 'Sem badge' }
    ]
  }
];

function closeMascotBadgeDropdown() {
  const picker = document.getElementById('mascotBadgePicker');
  const trigger = document.getElementById('mascotBadgeTrigger');
  if (picker) picker.classList.remove('open');
  if (trigger) trigger.setAttribute('aria-expanded', 'false');
}

function buildMascotPreviewMarkup(rawValue) {
  const parsed = parseMascotStatusValue(rawValue || 'gif:happy Online');
  if (parsed.isNone) {
    return '<span class="mascot-option-emoji">🚫</span><span>Ocultar</span>';
  }
  if (parsed.token.startsWith('gif:')) {
    const gifKey = parsed.token.slice(4).replace(/[^a-z0-9_-]/gi, '');
    const safeGif = `/Aemeath/${gifKey}.gif`;
    return `<img src="${escapeHtml(safeGif)}" alt="" class="mascot-option-gif"><span>${escapeHtml(parsed.label)}</span>`;
  }
  return `<span class="mascot-option-emoji">${escapeHtml(parsed.token)}</span><span>${escapeHtml(parsed.label)}</span>`;
}

function setMascotBadgeSelection(value, shouldPersist = false, options = {}) {
  const parsed = parseMascotStatusValue(value || 'gif:happy Online');
  const hiddenInput = document.getElementById('selectMascotStatus');
  const currentEl = document.getElementById('mascotPickerCurrent');
  const detailInput = document.getElementById('inputStatusDetail');

  // Só preserva o detalhe atual do input quando o usuário troca o badge dentro do mesmo editor;
  // ao popular/carregar outro perfil (preserveDetail !== true), sempre usa parsed.detail (inclusive vazio).
  const preserveDetail = Boolean(options && options.preserveDetail);
  const effectiveDetail = parsed.isNone
    ? ''
    : (preserveDetail && detailInput ? detailInput.value.trim().slice(0, 36) : parsed.detail);
  const composed = composeMascotStatusValue(parsed.baseValue, effectiveDetail);

  if (hiddenInput) hiddenInput.value = parsed.baseValue;
  if (currentEl) currentEl.innerHTML = buildMascotPreviewMarkup(parsed.baseValue);
  if (detailInput) {
    if (!preserveDetail || parsed.isNone) {
      detailInput.value = effectiveDetail;
    }
    detailInput.disabled = parsed.isNone;
  }

  document.querySelectorAll('.mascot-picker-option').forEach(opt => {
    const isSelected = opt.dataset.badgeValue === parsed.baseValue;
    opt.classList.toggle('active', isSelected);
    opt.setAttribute('aria-selected', isSelected ? 'true' : 'false');
  });

  if (shouldPersist) {
    appState.profile.mascotStatus = composed;
    renderPublicView();
    syncProfileSettings(false);
  }
}

function renderMascotBadgePicker() {
  const picker = document.getElementById('mascotBadgePicker');
  const trigger = document.getElementById('mascotBadgeTrigger');
  const menu = document.getElementById('mascotBadgeMenu');
  if (!picker || !trigger || !menu) return;

  menu.innerHTML = '';

  MASCOT_BADGE_GROUPS.forEach(section => {
    const groupHeader = document.createElement('div');
    groupHeader.className = 'mascot-picker-group-label';
    groupHeader.textContent = section.group;
    menu.appendChild(groupHeader);

    section.items.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mascot-picker-option';
      btn.setAttribute('role', 'option');
      btn.dataset.badgeValue = item.value;

      const mediaHtml = item.gif
        ? `<img src="${escapeHtml(item.gif)}" alt="" class="mascot-option-gif" loading="lazy" decoding="async">`
        : `<span class="mascot-option-emoji">${escapeHtml(item.emoji || '✦')}</span>`;

      btn.innerHTML = `
        ${mediaHtml}
        <span class="mascot-picker-option-text">
          <span class="mascot-picker-option-title">${escapeHtml(item.label)}</span>
          ${item.hint ? `<span class="mascot-picker-option-hint">${escapeHtml(item.hint)}</span>` : ''}
        </span>
      `;

      btn.addEventListener('click', () => {
        setMascotBadgeSelection(item.value, true, { preserveDetail: true });
        closeMascotBadgeDropdown();
      });

      menu.appendChild(btn);
    });
  });

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = picker.classList.toggle('open');
    trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  document.addEventListener('click', (e) => {
    if (picker.classList.contains('open') && !picker.contains(e.target)) {
      closeMascotBadgeDropdown();
    }
  });

  setMascotBadgeSelection(appState.profile.mascotStatus || 'gif:happy Online', false);
}

function applyPlatformDefaultText(platform, isCopyMode) {
  if (!platform) return;
  const titleInput = document.getElementById('linkInputTitle');
  const subtitleInput = document.getElementById('linkInputSubtitle');

  if (titleInput) {
    const currentTitle = titleInput.value.trim();
    const prevAutoTitle = titleInput.dataset.autoValue || '';
    const canReplaceTitle = currentTitle === '' || (prevAutoTitle !== '' && currentTitle === prevAutoTitle);
    if (canReplaceTitle) {
      const nextTitle = isCopyMode ? (platform.copyTitle || platform.defaultTitle || '') : (platform.defaultTitle || '');
      titleInput.value = nextTitle;
      titleInput.dataset.autoValue = nextTitle;
    }
  }

  if (subtitleInput) {
    const currentSub = subtitleInput.value.trim();
    const prevAutoSub = subtitleInput.dataset.autoValue || '';
    const canReplaceSub = currentSub === '' || (prevAutoSub !== '' && currentSub === prevAutoSub);
    if (canReplaceSub) {
      const nextSub = !isCopyMode && platform.defaultSubtitle ? platform.defaultSubtitle : '';
      subtitleInput.value = nextSub;
      subtitleInput.dataset.autoValue = nextSub;
    }
  }
}

function selectPlatform(platformKey) {
  if (typeof PLATFORM_ICONS === 'undefined' || !PLATFORM_ICONS[platformKey]) return;

  currentSelectedPlatformKey = platformKey;
  const platform = PLATFORM_ICONS[platformKey];
  const isCopyMode = document.getElementById('linkInputType')?.value === 'copy';
  const iconInput = document.getElementById('linkInputIcon');
  const urlInput = document.getElementById('linkInputUrl');
  const copyInput = document.getElementById('linkInputCopyValue');
  const prefixTag = document.getElementById('urlPrefixTag');
  const detectBadge = document.getElementById('platformDetectBadge');
  const detectBadgeIcon = document.getElementById('detectBadgeIcon');
  const detectBadgeText = document.getElementById('detectBadgeText');

  if (iconInput) {
    iconInput.value = platformKey;
    updateLinkIconMiniPreview(platformKey);
  }

  if (prefixTag && platform.baseUrl) {
    prefixTag.textContent = platform.baseUrl.replace(/^https?:\/\//, '');
  }

  if (urlInput) {
    urlInput.placeholder = platform.placeholder || '@usuario ou /canal';
  }

  if (copyInput) {
    copyInput.placeholder = platform.copyPlaceholder || 'Ex.: UID 701234567, SeuNick#BR1, contato@email.com ou chave Pix';
  }

  applyPlatformDefaultText(platform, isCopyMode);

  document.querySelectorAll('.platform-btn-pick').forEach(b => {
    b.classList.toggle('active', b.dataset.platformKey === platformKey);
  });
  document.querySelectorAll('.sticker-pick-btn').forEach(s => s.classList.remove('active'));

  if (detectBadge) {
    detectBadge.style.display = isCopyMode ? 'none' : 'flex';
    if (detectBadgeIcon) detectBadgeIcon.innerHTML = platform.svg;
    if (detectBadgeText) detectBadgeText.textContent = `Plataforma: ${platform.name} (digite apenas @ ou /)`;
  }

  if (!isCopyMode) updateResolvedPreview();
}

function updateLinkIconMiniPreview(iconVal) {
  const mini = document.getElementById('linkIconPreviewMini');
  if (!mini) return;
  mini.innerHTML = formatIconHtml(iconVal);
  refreshLucideIcons();
}

function updateResolvedPreview() {
  const urlInput = document.getElementById('linkInputUrl');
  const previewBox = document.getElementById('linkResolvedPreview');
  const previewUrl = document.getElementById('linkResolvedUrl');
  if (!urlInput || !previewBox || !previewUrl) return;

  const rawVal = urlInput.value.trim();
  if (!rawVal) {
    previewBox.style.display = 'none';
    return;
  }

  if (typeof normalizePlatformInput === 'function') {
    const resolved = normalizePlatformInput(currentSelectedPlatformKey, rawVal);
    previewUrl.textContent = resolved;
    previewBox.style.display = 'block';
  }
}

/* ========================================================
   PAINEL LATERAL DE ADMINISTRAÇÃO
   ======================================================== */
function openAdminModal(defaultTab = null) {
  if (!isOwnerViewing) return;
  const modal = document.getElementById('adminModal');
  if (!modal) return;

  switchTab(defaultTab || lastAdminTab || 'tab-links');
  populateAdminFields();
  renderAdminLinksList();

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('admin-open');
  refreshLucideIcons();
}

function closeAdminModal(shouldRender = true) {
  const modal = document.getElementById('adminModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('admin-open');
  if (shouldRender) renderPublicView();
}

function switchTab(tabId) {
  if (tabId) lastAdminTab = tabId;
  document.querySelectorAll('.tab-btn').forEach(btn => {
    const isActive = btn.dataset.tab === tabId;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === tabId);
  });

  refreshLucideIcons();
}

function populateAdminFields() {
  const { profile, links, settings } = appState;

  const linksCountBadge = document.getElementById('linksCountBadge');
  if (linksCountBadge) linksCountBadge.textContent = (links || []).length;

  const inputName = document.getElementById('inputName');
  const inputHandle = document.getElementById('inputHandle');
  const inputBio = document.getElementById('inputBio');
  const inputAvatarUrl = document.getElementById('inputAvatarUrl');
  const bioCharCount = document.getElementById('bioCharCount');
  const selectAvatarFrame = document.getElementById('selectAvatarFrame');
  const selectMascotStatus = document.getElementById('selectMascotStatus');

  if (inputName) inputName.value = profile.name || '';
  if (inputHandle) inputHandle.value = (profile.handle || '').replace(/^@/, '');
  updateHandleCooldownUi();
  updateProfileHandleUrlPreview(profile.handle || '');
  if (inputBio) {
    inputBio.value = profile.bio || '';
    if (bioCharCount) bioCharCount.textContent = (profile.bio || '').length;
  }
  if (inputAvatarUrl) inputAvatarUrl.value = profile.avatarUrl || '';
  if (selectAvatarFrame) selectAvatarFrame.value = profile.avatarFrame || 'frame-hologram';
  setMascotBadgeSelection(profile.mascotStatus || 'gif:happy Online', false);

  const inputFeaturedMediaUrl = document.getElementById('inputFeaturedMediaUrl');
  if (inputFeaturedMediaUrl) inputFeaturedMediaUrl.value = settings.featuredMediaUrl || '';

  updateAvatarPreview(profile.avatarUrl, profile.name || profile.handle);

  applyTheme(settings.theme, false);
  applyButtonShape(settings.buttonShape, false);
  applyCardOpacity(settings.cardOpacity ?? 85, false);
  applyFontStyle(settings.fontStyle || 'cyber', false);
  applyBgEffect(settings.bgEffect || 'none', false);
  applyFeaturedMediaLayout(
    settings.featuredMediaPosition || 'below',
    settings.featuredMediaCompact !== false,
    false
  );
  applyWallpaper(settings.wallpaper, settings.wallpaperBlur, settings.wallpaperOverlay, false);

  updateAccountUrlDisplay();
  renderConnectedAccounts();
  renderRecentVisitors();
}

/**
 * Renderiza o histórico de usuários com conta que visitaram o seu perfil recentemente
 */
async function renderRecentVisitors() {
  const box = document.getElementById('recentVisitorsBox');
  const listEl = document.getElementById('recentVisitorsList');
  const countBadge = document.getElementById('visitorsCountBadge');
  const clearBtn = document.getElementById('btnClearVisitors');
  if (!box || !listEl) return;

  if (!currentSession || !isSupabaseConfigured()) {
    box.style.display = 'none';
    return;
  }

  box.style.display = 'flex';
  listEl.innerHTML = '<p class="helper-text">Carregando visitantes...</p>';

  const { items, missingTable } = await AuthDB.fetchRecentVisitors(currentSession.user.id, 25);

  if (missingTable) {
    if (countBadge) countBadge.textContent = '0';
    if (clearBtn) clearBtn.style.display = 'none';
    listEl.innerHTML = '<p class="helper-text">Execute o script <code>supabase/v2-features-upgrade.sql</code> no Supabase para ativar o histórico de visitantes.</p>';
    return;
  }

  if (countBadge) countBadge.textContent = String(items.length);
  if (clearBtn) clearBtn.style.display = items.length > 0 ? 'inline-flex' : 'none';

  if (items.length === 0) {
    listEl.innerHTML = '<p class="helper-text">Nenhum usuário com conta visitou seu perfil ainda.</p>';
    return;
  }

  listEl.innerHTML = '';
  items.forEach(entry => {
    const visitor = entry.visitor || {};
    const handle = visitor.username ? AuthDB.sanitizeUsername(visitor.username) : '';
    if (!handle) return;

    const displayName = visitor.name && visitor.name.trim() ? visitor.name.trim() : `@${handle}`;
    const safeAvatar = sanitizeImageUrl(visitor.avatar_url);
    const initials = getInitials(displayName);
    const profileHref = isLocalhostEnv() ? `/?u=${encodeURIComponent(handle)}` : `/${encodeURIComponent(handle)}`;
    const whenText = formatRelativeTime(entry.visited_at);

    const row = document.createElement('a');
    row.className = 'visitor-item';
    row.href = profileHref;
    row.target = '_blank';
    row.rel = 'noopener noreferrer';
    row.title = `Abrir perfil de @${handle}`;

    const avatarHtml = safeAvatar
      ? `<img src="${escapeHtml(safeAvatar)}" alt="@${escapeHtml(handle)}" class="visitor-avatar" loading="lazy">`
      : `<div class="visitor-avatar">${escapeHtml(initials)}</div>`;

    row.innerHTML = `
      <div class="visitor-item-left">
        ${avatarHtml}
        <div class="visitor-meta">
          <span class="visitor-handle">@${escapeHtml(handle)}</span>
          <span class="visitor-name">${escapeHtml(displayName)}</span>
        </div>
      </div>
      <span class="visitor-time">${escapeHtml(whenText)}</span>
    `;
    listEl.appendChild(row);
  });
}

/**
 * Renderiza os provedores vinculados (Google, Discord, Twitch e GitHub) e permite conectar/desconectar na mesma conta
 */
async function renderConnectedAccounts() {
  const box = document.getElementById('connectedAccountsBox');
  const secBox = document.getElementById('securitySettingsBox');
  const listEl = document.getElementById('identitiesList');
  const emailEl = document.getElementById('connectedUserEmail');
  if (!box || !listEl) return;

  if (!currentSession || !isSupabaseConfigured()) {
    box.style.display = 'none';
    if (secBox) secBox.style.display = 'none';
    return;
  }

  box.style.display = 'flex';
  if (secBox) secBox.style.display = 'flex';
  if (emailEl) {
    emailEl.textContent = (currentSession.user && currentSession.user.email) || 'Sem e-mail';
  }

  listEl.innerHTML = '<p class="helper-text">Carregando contas conectadas...</p>';

  try {
    const identities = await AuthDB.getUserIdentities();
    const byProvider = {};
    identities.forEach(id => {
      byProvider[id.provider] = id;
    });

    const canUnlink = identities.length > 1;
    listEl.innerHTML = '';

    const providersUi = [
      {
        key: 'google',
        label: 'Google',
        iconClass: 'google',
        svg: `<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#EA4335" d="M12 5.04c1.94 0 3.51.68 4.75 1.81l3.51-3.51C18.13 1.29 15.32 0 12 0 7.31 0 3.25 2.69 1.28 6.6l4.11 3.19C6.37 6.89 8.96 5.04 12 5.04z"/><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.76 2.91c2.2-2.03 3.66-5.02 3.66-8.73z"/><path fill="#FBBC05" d="M5.39 14.21A7.12 7.12 0 0 1 5.01 12c0-.77.14-1.52.38-2.21L1.28 6.6A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.28 5.4l4.11-3.19z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.76-2.91c-1.08.72-2.45 1.16-4.17 1.16-3.04 0-5.63-1.85-6.61-4.53l-4.11 3.19C3.25 21.31 7.31 24 12 24z"/></svg>`
      },
      {
        key: 'discord',
        label: 'Discord',
        iconClass: 'discord',
        svg: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>`
      },
      {
        key: 'twitch',
        label: 'Twitch',
        iconClass: 'twitch',
        svg: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z"/></svg>`
      },
      {
        key: 'github',
        label: 'GitHub',
        iconClass: 'github',
        svg: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>`
      }
    ];

    providersUi.forEach(p => {
      const identity = byProvider[p.key];
      const isConnected = Boolean(identity);
      const subText = isConnected
        ? ((identity.identity_data && (identity.identity_data.full_name || identity.identity_data.email || identity.identity_data.name)) || 'Conectado')
        : 'Não conectado';

      const row = document.createElement('div');
      row.className = 'identity-row';
      row.innerHTML = `
        <div class="identity-info">
          <div class="identity-icon ${p.iconClass}">${p.svg}</div>
          <div class="identity-meta">
            <strong>
              ${p.label}
              ${isConnected ? '<span class="identity-status-dot" title="Conectado"></span>' : ''}
            </strong>
            <span>${escapeHtml(subText)}</span>
          </div>
        </div>
      `;

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = `btn btn-sm identity-action-btn ${isConnected ? 'btn-secondary' : 'btn-primary'}`;

      if (isConnected) {
        actionBtn.textContent = 'Desconectar';
        if (!canUnlink) {
          actionBtn.disabled = true;
          actionBtn.style.opacity = '0.45';
          actionBtn.style.cursor = 'not-allowed';
          actionBtn.title = 'Conecte outro método antes de desconectar este.';
        } else {
          actionBtn.addEventListener('click', async () => {
            if (!confirm(`Deseja desconectar sua conta ${p.label}?`)) return;
            try {
              actionBtn.disabled = true;
              await AuthDB.unlinkIdentity(identity);
              showToast(`${p.label} desconectado com sucesso.`);
              renderConnectedAccounts();
            } catch (err) {
              showToast(translateAuthError(err), 'error');
              actionBtn.disabled = false;
            }
          });
        }
      } else {
        actionBtn.textContent = 'Conectar';
        actionBtn.addEventListener('click', async () => {
          try {
            actionBtn.disabled = true;
            await AuthDB.linkProvider(p.key);
          } catch (err) {
            showToast(translateAuthError(err), 'error');
            actionBtn.disabled = false;
          }
        });
      }

      row.appendChild(actionBtn);
      listEl.appendChild(row);
    });
  } catch (err) {
    console.error('Erro ao listar contas conectadas:', err);
    listEl.innerHTML = '<p class="helper-text">Não foi possível carregar as contas conectadas.</p>';
  }
}

function updateAvatarPreview(url, name) {
  const img = document.getElementById('avatarPreviewImg');
  const fallback = document.getElementById('avatarPreviewFallback');
  if (!img || !fallback) return;

  fallback.textContent = getInitials(name || 'AL');
  const safeImg = sanitizeImageUrl(url);
  if (safeImg) {
    img.src = safeImg;
    img.style.display = 'block';
    fallback.style.display = 'none';
  } else {
    img.style.display = 'none';
    fallback.style.display = 'flex';
  }
}

function updateProfileHandleUrlPreview(rawHandle) {
  const urlTextEl = document.getElementById('profileHandleUrlText');
  const copyBtn = document.getElementById('btnCopyProfileHandleUrl');
  if (!urlTextEl) return;

  const hasTypedValue = typeof rawHandle === 'string' && rawHandle.trim() !== '';
  const candidate = hasTypedValue ? rawHandle : (appState.profile.handle || '');
  const validation = AuthDB.validateUsername(candidate);

  if (validation.valid) {
    const finalUrl = buildPublicUrlForHandle(validation.clean);
    urlTextEl.textContent = finalUrl;
    urlTextEl.classList.remove('is-invalid');
    if (copyBtn) {
      copyBtn.disabled = false;
      copyBtn.dataset.copyUrl = finalUrl;
    }
  } else {
    urlTextEl.textContent = hasTypedValue
      ? (validation.message || 'Nome de usuário inválido.')
      : buildPublicUrlForHandle('seulink');
    urlTextEl.classList.toggle('is-invalid', hasTypedValue);
    if (copyBtn) {
      copyBtn.disabled = true;
      delete copyBtn.dataset.copyUrl;
    }
  }
}

function updateAccountUrlDisplay() {
  const domainEl = document.getElementById('accountUrlDomain');
  const handleEl = document.getElementById('accountUrlHandle');
  if (!domainEl || !handleEl) return;

  const handle = appState.profile && appState.profile.handle
    ? AuthDB.sanitizeUsername(appState.profile.handle)
    : 'seulink';

  if (isLocalhostEnv()) {
    domainEl.textContent = `${window.location.origin}/`;
    handleEl.textContent = `?u=${handle}`;
  } else {
    domainEl.textContent = `${window.location.origin}/`;
    handleEl.textContent = handle;
  }
}

/* ========================================================
   LISTA DE GERENCIAMENTO DE LINKS NO ADMIN (DRAG & DROP)
   ======================================================== */
function renderAdminLinksList() {
  const container = document.getElementById('adminLinksContainer');
  if (!container) return;
  container.innerHTML = '';

  const links = appState.links || [];
  const carouselCount = links.filter(l => l.displayMode === 'carousel').length;
  const listCount = links.length - carouselCount;

  const countAllEl = document.getElementById('filterCountAll');
  const countListEl = document.getElementById('filterCountList');
  const countCarouselEl = document.getElementById('filterCountCarousel');
  if (countAllEl) countAllEl.textContent = String(links.length);
  if (countListEl) countListEl.textContent = String(listCount);
  if (countCarouselEl) countCarouselEl.textContent = String(carouselCount);

  document.querySelectorAll('.admin-filter-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === adminLinksFilter);
  });

  if (links.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>Você ainda não possui nenhum link. Clique em <strong>"Novo Link"</strong> para adicionar!</p>
      </div>
    `;
    refreshLucideIcons();
    return;
  }

  const visibleEntries = links
    .map((link, realIndex) => ({ link, realIndex }))
    .filter(({ link }) => {
      if (adminLinksFilter === 'carousel') return link.displayMode === 'carousel';
      if (adminLinksFilter === 'list') return link.displayMode !== 'carousel';
      return true;
    });

  if (visibleEntries.length === 0) {
    const emptyMsg = adminLinksFilter === 'carousel'
      ? 'Nenhum link no <strong>Carrossel 3D</strong> ainda. Clique no ícone de órbita em qualquer link existente para enviá-lo para cá!'
      : 'Nenhum link na <strong>Lista</strong> no momento.';
    container.innerHTML = `
      <div class="empty-state">
        <p>${emptyMsg}</p>
      </div>
    `;
    refreshLucideIcons();
    return;
  }

  visibleEntries.forEach(({ link, realIndex }, visiblePos) => {
    const expired = isLinkExpired(link);
    const isCopyCard = link.linkType === 'copy';
    const isCarousel = link.displayMode === 'carousel';
    const prevRealIndex = visiblePos > 0 ? visibleEntries[visiblePos - 1].realIndex : null;
    const nextRealIndex = visiblePos < visibleEntries.length - 1 ? visibleEntries[visiblePos + 1].realIndex : null;

    const item = document.createElement('div');
    item.className = `admin-link-item ${(!link.active || expired) ? 'inactive' : ''}`;
    item.draggable = true;
    item.dataset.id = link.id;
    item.dataset.index = String(realIndex);

    const iconHtml = formatIconHtml(link.icon);
    const scheduleBadge = link.expiresAt
      ? (expired
        ? '<span class="badge-expired-pill">⏰ Expirado</span>'
        : `<span class="badge-schedule-pill">⏰ Até ${escapeHtml(formatShortDateTime(link.expiresAt))}</span>`)
      : '';
    const subDetail = isCopyCard ? `Copia: ${link.copyValue || ''}` : (link.url || '');

    item.innerHTML = `
      <div class="drag-handle" title="Arraste para reordenar">
        <i data-lucide="grip-vertical"></i>
      </div>
      <div class="admin-link-preview">
        <div class="admin-link-icon">${iconHtml}</div>
        <div class="admin-link-info">
          <div class="admin-link-title-row">
            <span class="admin-link-title">${escapeHtml(link.title)}</span>
            ${isCarousel ? '<span class="badge-carousel-pill">◎ 3D</span>' : ''}
            ${isCopyCard ? '<span class="badge-copy-pill">COPIAR</span>' : ''}
            ${link.highlight ? '<span class="badge-featured">✦ RARO</span>' : ''}
            ${scheduleBadge}
          </div>
          <span class="admin-link-url">${escapeHtml(subDetail)} • ${link.clicks || 0} cliques</span>
        </div>
      </div>
      <div class="admin-link-actions">
        <button class="btn-ctrl btn-move-up" title="Mover para cima" ${prevRealIndex === null ? 'disabled style="opacity:0.3;cursor:not-allowed;"' : ''}>
          <i data-lucide="arrow-up"></i>
        </button>
        <button class="btn-ctrl btn-move-down" title="Mover para baixo" ${nextRealIndex === null ? 'disabled style="opacity:0.3;cursor:not-allowed;"' : ''}>
          <i data-lucide="arrow-down"></i>
        </button>

        <button class="btn-ctrl btn-toggle-display ${isCarousel ? 'in-carousel' : ''}" title="${isCarousel ? 'No Carrossel 3D — clique para mover para a Lista' : 'Na Lista — clique para mover para o Carrossel 3D'}">
          <i data-lucide="${isCarousel ? 'list' : 'orbit'}"></i>
        </button>
        
        <label class="switch-control" title="${link.active ? 'Link visível' : 'Link oculto'}">
          <input type="checkbox" class="toggle-active-checkbox" ${link.active ? 'checked' : ''}>
          <span class="slider"></span>
        </label>

        <button class="btn-ctrl btn-edit" title="Editar link">
          <i data-lucide="edit-3"></i>
        </button>

        <button class="btn-ctrl btn-danger btn-delete" title="Excluir link">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `;

    const btnUp = item.querySelector('.btn-move-up');
    const btnDown = item.querySelector('.btn-move-down');
    const btnToggleDisplay = item.querySelector('.btn-toggle-display');
    const toggleActive = item.querySelector('.toggle-active-checkbox');
    const btnEdit = item.querySelector('.btn-edit');
    const btnDelete = item.querySelector('.btn-delete');

    if (btnUp && prevRealIndex !== null) {
      btnUp.addEventListener('click', () => moveLink(realIndex, prevRealIndex));
    }
    if (btnDown && nextRealIndex !== null) {
      btnDown.addEventListener('click', () => moveLink(realIndex, nextRealIndex));
    }

    if (btnToggleDisplay) {
      btnToggleDisplay.addEventListener('click', async () => {
        const previousMode = link.displayMode === 'carousel' ? 'carousel' : 'list';
        const nextMode = previousMode === 'carousel' ? 'list' : 'carousel';
        link.displayMode = nextMode;
        renderAdminLinksList();
        renderPublicView();
        saveLocalCache();

        if (currentSession && isSupabaseConfigured() && isUuid(link.id)) {
          try {
            await AuthDB.updateLink(link.id, link);
          } catch (err) {
            link.displayMode = previousMode;
            renderAdminLinksList();
            renderPublicView();
            saveLocalCache();
            showToast(err.message || 'Erro ao atualizar modo de exibição na nuvem.', 'error');
            return;
          }
        }
        showToast(nextMode === 'carousel' ? `"${link.title}" movido para o Carrossel 3D!` : `"${link.title}" movido para a Lista!`);
      });
    }

    if (toggleActive) {
      toggleActive.addEventListener('change', async (e) => {
        link.active = e.target.checked;
        renderAdminLinksList();
        renderPublicView();
        saveLocalCache();
        if (currentSession && isSupabaseConfigured() && isUuid(link.id)) {
          try {
            await AuthDB.updateLink(link.id, link);
          } catch (err) {
            showToast('Erro ao atualizar status na nuvem.', 'error');
          }
        }
        showToast(link.active ? 'Link ativado!' : 'Link ocultado do público.');
      });
    }

    if (btnEdit) btnEdit.addEventListener('click', () => openLinkEditModal(link.id));
    if (btnDelete) btnDelete.addEventListener('click', () => deleteLink(link.id));

    item.addEventListener('dragstart', handleDragStart);
    item.addEventListener('dragover', handleDragOver);
    item.addEventListener('drop', handleDrop);
    item.addEventListener('dragend', handleDragEnd);

    container.appendChild(item);
  });

  refreshLucideIcons();
}

let draggedIndex = null;

function handleDragStart(e) {
  draggedIndex = parseInt(this.dataset.index, 10);
  this.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

function handleDrop(e) {
  e.preventDefault();
  const targetIndex = parseInt(this.dataset.index, 10);
  if (draggedIndex !== null && draggedIndex !== targetIndex) {
    moveLink(draggedIndex, targetIndex);
  }
}

function handleDragEnd() {
  this.classList.remove('dragging');
  draggedIndex = null;
}

async function moveLink(fromIndex, toIndex) {
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= appState.links.length || toIndex >= appState.links.length) {
    return;
  }
  const item = appState.links.splice(fromIndex, 1)[0];
  appState.links.splice(toIndex, 0, item);
  renderAdminLinksList();
  renderPublicView();
  saveLocalCache();

  if (currentSession && isSupabaseConfigured()) {
    try {
      await AuthDB.updateLinksOrder(appState.links);
    } catch (err) {
      console.error('Erro ao reordenar na nuvem:', err);
    }
  }
}

async function deleteLink(linkId) {
  const item = appState.links.find(l => l.id === linkId);
  const title = item ? item.title : 'Link';
  if (!confirm(`Tem certeza que deseja remover o link "${title}"?`)) return;

  appState.links = appState.links.filter(l => l.id !== linkId);
  renderAdminLinksList();
  renderPublicView();
  saveLocalCache();

  const badge = document.getElementById('linksCountBadge');
  if (badge) badge.textContent = appState.links.length;

  if (currentSession && isSupabaseConfigured() && isUuid(linkId)) {
    try {
      await AuthDB.deleteLink(linkId);
      syncUnusedLinkIcons();
    } catch (err) {
      showToast('Erro ao remover link do banco.', 'error');
    }
  }
  showToast('Link removido com sucesso!');
}

/* ========================================================
   MODAL DE ADICIONAR / EDITAR LINK
   ======================================================== */
function setLinkModalDisplayMode(mode = 'list') {
  const normalized = mode === 'carousel' ? 'carousel' : 'list';
  const input = document.getElementById('linkInputDisplayMode');
  if (input) input.value = normalized;
  document.querySelectorAll('.display-mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.displayMode === normalized);
  });
}

function setLinkModalType(type = 'url') {
  const mode = type === 'copy' ? 'copy' : 'url';
  const typeInput = document.getElementById('linkInputType');
  const urlSection = document.getElementById('linkUrlSection');
  const copySection = document.getElementById('linkCopySection');
  const urlInput = document.getElementById('linkInputUrl');
  const copyInput = document.getElementById('linkInputCopyValue');

  if (typeInput) typeInput.value = mode;
  if (urlSection) urlSection.style.display = mode === 'url' ? 'flex' : 'none';
  if (copySection) copySection.style.display = mode === 'copy' ? 'flex' : 'none';
  if (urlInput) urlInput.required = mode === 'url';
  if (copyInput) copyInput.required = mode === 'copy';

  document.querySelectorAll('.link-type-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.linkType === mode);
  });

  if (currentSelectedPlatformKey && typeof PLATFORM_ICONS !== 'undefined' && PLATFORM_ICONS[currentSelectedPlatformKey]) {
    const platform = PLATFORM_ICONS[currentSelectedPlatformKey];
    if (copyInput && mode === 'copy') {
      copyInput.placeholder = platform.copyPlaceholder || 'Ex.: UID 701234567, SeuNick#BR1, contato@email.com ou chave Pix';
    }
    applyPlatformDefaultText(platform, mode === 'copy');
    const detectBadge = document.getElementById('platformDetectBadge');
    if (detectBadge) detectBadge.style.display = mode === 'copy' ? 'none' : 'flex';
  }
}

function openLinkEditModal(linkId = null) {
  const modal = document.getElementById('linkEditModal');
  const form = document.getElementById('linkForm');
  const titleEl = document.getElementById('linkModalTitle');
  const detectBadge = document.getElementById('platformDetectBadge');
  const previewBox = document.getElementById('linkResolvedPreview');
  const prefixTag = document.getElementById('urlPrefixTag');
  if (!modal || !form) return;

  form.reset();
  const titleField = document.getElementById('linkInputTitle');
  const subtitleField = document.getElementById('linkInputSubtitle');
  if (titleField) delete titleField.dataset.autoValue;
  if (subtitleField) delete subtitleField.dataset.autoValue;
  currentSelectedPlatformKey = null;
  hasPendingLinkIconUpload = false;
  setLinkModalType('url');
  setLinkModalDisplayMode(adminLinksFilter === 'carousel' ? 'carousel' : 'list');
  if (detectBadge) detectBadge.style.display = 'none';
  if (previewBox) previewBox.style.display = 'none';
  if (prefixTag) prefixTag.textContent = 'https://';
  updateLinkIconMiniPreview('');

  document.querySelectorAll('.platform-btn-pick').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.sticker-pick-btn').forEach(s => s.classList.remove('active'));

  if (linkId) {
    const link = appState.links.find(l => l.id === linkId);
    if (!link) return;
    const isCopy = link.linkType === 'copy';
    setLinkModalType(isCopy ? 'copy' : 'url');
    setLinkModalDisplayMode(link.displayMode === 'carousel' ? 'carousel' : 'list');
    titleEl.textContent = 'Editar Card';
    document.getElementById('editLinkId').value = link.id;
    document.getElementById('linkInputTitle').value = link.title || '';
    document.getElementById('linkInputUrl').value = link.url || '';
    const copyValEl = document.getElementById('linkInputCopyValue');
    if (copyValEl) copyValEl.value = link.copyValue || '';
    const expiresEl = document.getElementById('linkInputExpiresAt');
    if (expiresEl) expiresEl.value = toLocalDatetimeInputValue(link.expiresAt);
    document.getElementById('linkInputSubtitle').value = link.subtitle || '';
    document.getElementById('linkInputIcon').value = link.icon || '';
    document.getElementById('linkInputCategory').value = link.category || '';
    document.getElementById('linkInputHighlight').checked = !!link.highlight;
    document.getElementById('linkInputActive').checked = link.active !== false;

    if (link.icon && typeof PLATFORM_ICONS !== 'undefined' && PLATFORM_ICONS[link.icon.toLowerCase()]) {
      selectPlatform(link.icon.toLowerCase());
    } else {
      updateLinkIconMiniPreview(link.icon || '');
      document.querySelectorAll('.sticker-pick-btn').forEach(s => {
        s.classList.toggle('active', s.dataset.stickerPath === link.icon);
      });
    }
    if (!isCopy) updateResolvedPreview();
  } else {
    titleEl.textContent = 'Adicionar Novo Link';
    document.getElementById('editLinkId').value = '';
    const expiresEl = document.getElementById('linkInputExpiresAt');
    if (expiresEl) expiresEl.value = '';
    document.getElementById('linkInputActive').checked = true;
    document.getElementById('linkInputHighlight').checked = false;
  }

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  const firstFocus = document.getElementById(document.getElementById('linkInputType').value === 'copy' ? 'linkInputCopyValue' : 'linkInputUrl');
  if (firstFocus) firstFocus.focus();
  refreshLucideIcons();
}

function closeLinkEditModal() {
  const modal = document.getElementById('linkEditModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  if (hasPendingLinkIconUpload) {
    hasPendingLinkIconUpload = false;
    syncUnusedLinkIcons();
  }
}

/* ========================================================
   MODAL DE COMPARTILHAMENTO & QR CODE
   ======================================================== */
let shareFeedbackTimer = null;

function setShareModalFeedback(message) {
  const feedbackEl = document.getElementById('shareCopyFeedback');
  if (!feedbackEl) return;
  feedbackEl.textContent = message || '';
  if (shareFeedbackTimer) clearTimeout(shareFeedbackTimer);
  if (message) {
    shareFeedbackTimer = setTimeout(() => {
      feedbackEl.textContent = '';
    }, 3500);
  }
}

function buildShareQrCodeUrl(shareUrl, cacheBust = false) {
  const base = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&format=png&data=${encodeURIComponent(shareUrl)}&margin=16`;
  return cacheBust ? `${base}&r=${Date.now()}` : base;
}

function loadShareQrCodeImage(shareUrl, cacheBust = false) {
  const qrImg = document.getElementById('qrCodeImage');
  const qrFallback = document.getElementById('qrCodeFallback');
  if (!qrImg) return;

  delete qrImg.dataset.loadError;
  qrImg.style.display = 'block';
  if (qrFallback) qrFallback.style.display = 'none';
  qrImg.src = buildShareQrCodeUrl(shareUrl, cacheBust);
}

function downloadShareQrCode() {
  const qrImg = document.getElementById('qrCodeImage');
  const shareUrl = document.getElementById('shareUrlInput')?.value || getPublicPageUrl();
  const handle = (appState.profile && appState.profile.handle)
    ? AuthDB.sanitizeUsername(appState.profile.handle)
    : 'perfil';
  const filename = `aemeath-link-${handle || 'perfil'}-qr.png`;
  const pngUrl = buildShareQrCodeUrl(shareUrl, false);

  const triggerDownload = (href) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (qrImg && qrImg.complete && qrImg.naturalWidth > 0 && !qrImg.dataset.loadError) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(qrImg, 0, 0, 600, 600);
      const dataUrl = canvas.toDataURL('image/png');
      triggerDownload(dataUrl);
      setShareModalFeedback('QR Code PNG baixado com sucesso!');
      showToast('QR Code PNG baixado!');
      return;
    } catch (_) {
      // Fallback caso o canvas fique tainted por política CORS
    }
  }

  window.open(pngUrl, '_blank', 'noopener,noreferrer');
  setShareModalFeedback('QR Code aberto em nova aba para salvar como PNG.');
}

function openShareModal() {
  const modal = document.getElementById('shareModal');
  if (!modal) return;

  const shareUrl = getPublicPageUrl();
  const urlInput = document.getElementById('shareUrlInput');
  const urlDisplay = document.getElementById('shareUrlDisplay');
  const nativeShareBtn = document.getElementById('btnNativeShare');
  const copyLabelEl = document.getElementById('copyShareUrlLabel');

  if (urlInput) urlInput.value = shareUrl;
  if (urlDisplay) urlDisplay.value = shareUrl;
  if (copyLabelEl) copyLabelEl.textContent = 'Copiar Link';
  setShareModalFeedback('');

  loadShareQrCodeImage(shareUrl, false);

  if (nativeShareBtn) {
    nativeShareBtn.style.display = (typeof navigator !== 'undefined' && typeof navigator.share === 'function')
      ? 'inline-flex'
      : 'none';
  }

  const textMsg = encodeURIComponent(`Confira meus links e conteúdos em: ${shareUrl}`);
  const btnWa = document.getElementById('shareWhatsAppBtn');
  if (btnWa) btnWa.href = `https://api.whatsapp.com/send?text=${textMsg}`;
  const btnTw = document.getElementById('shareTwitterBtn');
  if (btnTw) btnTw.href = `https://twitter.com/intent/tweet?text=${textMsg}`;
  const btnTg = document.getElementById('shareTelegramBtn');
  if (btnTg) btnTg.href = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${textMsg}`;

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  refreshLucideIcons();
}

function closeShareModal() {
  const modal = document.getElementById('shareModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

function formatCopyToastValue(value) {
  const str = String(value ?? '');
  return str.length > 64 ? `${str.slice(0, 61)}...` : str;
}

function copyLinkValue(link, onSuccess = null) {
  const valueToCopy = link && typeof link.copyValue === 'string' ? link.copyValue : '';
  if (valueToCopy.trim().length === 0) {
    showToast('Nenhum texto configurado para copiar neste item.', 'error');
    return false;
  }
  const displayVal = formatCopyToastValue(valueToCopy);
  copyToClipboard(valueToCopy, `${displayVal} copiado!`, onSuccess);
  return true;
}

function handleManualCopyFallback(text) {
  const displayVal = formatCopyToastValue(text);
  showToast(`Sem permissão para copiar automaticamente. Copie manualmente: ${displayVal}`, 'error');
  try {
    if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
      window.prompt('Não foi possível copiar automaticamente. Copie o valor abaixo:', text);
    }
  } catch (_) {}
}

function copyToClipboard(text, successMsg = 'Link copiado com sucesso!', onSuccess = null) {
  const value = typeof text === 'string' ? text : String(text ?? '');
  if (value.trim().length === 0) {
    showToast('Nada disponível para copiar.', 'error');
    return;
  }

  const notifySuccess = () => {
    showToast(successMsg, 'success');
    if (typeof onSuccess === 'function') {
      try { onSuccess(); } catch (_) {}
    }
  };

  if (navigator.clipboard && window.isSecureContext && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(value)
      .then(notifySuccess)
      .catch(() => fallbackCopy(value, successMsg, onSuccess));
  } else {
    fallbackCopy(value, successMsg, onSuccess);
  }
}

function fallbackCopy(text, successMsg, onSuccess = null) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.setAttribute('readonly', '');
  textArea.style.position = 'fixed';
  textArea.style.top = '0';
  textArea.style.left = '-9999px';
  textArea.style.opacity = '0';
  document.body.appendChild(textArea);
  let copied = false;
  try {
    textArea.focus();
    textArea.select();
    textArea.setSelectionRange(0, text.length);
    copied = Boolean(document.execCommand('copy'));
  } catch (_) {
    copied = false;
  } finally {
    document.body.removeChild(textArea);
  }

  if (copied) {
    showToast(successMsg, 'success');
    if (typeof onSuccess === 'function') {
      try { onSuccess(); } catch (_) {}
    }
  } else {
    handleManualCopyFallback(text);
  }
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <i data-lucide="${type === 'success' ? 'check-circle' : 'alert-circle'}"></i>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);
  refreshLucideIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3400);
}

/* ========================================================
   EVENTOS GERAIS DO EDITOR
   ======================================================== */
function initEventHandlers() {
  initAvatarCropHandlers();

  // Fallback de erro de imagem fora do HTML inline (compatível com CSP estrito sem unsafe-inline em scripts)
  const profileAvatarEl = document.getElementById('profileAvatar');
  if (profileAvatarEl) {
    profileAvatarEl.addEventListener('error', () => {
      profileAvatarEl.style.display = 'none';
      const fallback = document.getElementById('avatarFallback');
      if (fallback) fallback.style.display = 'flex';
    });
  }

  const avatarPreviewImgEl = document.getElementById('avatarPreviewImg');
  if (avatarPreviewImgEl) {
    avatarPreviewImgEl.addEventListener('error', () => {
      avatarPreviewImgEl.style.display = 'none';
      const fallback = document.getElementById('avatarPreviewFallback');
      if (fallback) fallback.style.display = 'flex';
    });
  }

  const sharePageBtn = document.getElementById('sharePageBtn');
  if (sharePageBtn) sharePageBtn.addEventListener('click', openShareModal);

  const openAdminBtn = document.getElementById('openAdminBtn');
  if (openAdminBtn) {
    openAdminBtn.addEventListener('click', () => {
      const modal = document.getElementById('adminModal');
      if (modal && modal.classList.contains('open')) {
        closeAdminModal();
      } else {
        openAdminModal();
      }
    });
  }

  const btnPreviewPublic = document.getElementById('btnPreviewPublic');
  if (btnPreviewPublic) btnPreviewPublic.addEventListener('click', () => closeAdminModal());

  // Mídia em Destaque (Spotify / YouTube)
  const btnSaveFeaturedMedia = document.getElementById('btnSaveFeaturedMedia');
  const btnClearFeaturedMedia = document.getElementById('btnClearFeaturedMedia');
  const inputFeaturedMediaUrl = document.getElementById('inputFeaturedMediaUrl');

  if (btnSaveFeaturedMedia && inputFeaturedMediaUrl) {
    btnSaveFeaturedMedia.addEventListener('click', () => {
      const raw = inputFeaturedMediaUrl.value.trim();
      if (!raw) {
        appState.settings.featuredMediaUrl = '';
        renderFeaturedMedia('');
        syncProfileSettings(false);
        showToast('Mídia em destaque removida.');
        return;
      }
      const parsed = parseFeaturedMediaEmbed(raw);
      if (!parsed) {
        showToast('Cole um link válido de música/playlist do Spotify ou vídeo do YouTube.', 'error');
        return;
      }
      appState.settings.featuredMediaUrl = raw;
      renderFeaturedMedia(raw);
      syncProfileSettings(false);
      showToast(`${parsed.provider === 'spotify' ? 'Player do Spotify' : 'Vídeo do YouTube'} fixado no perfil!`);
    });
  }

  if (btnClearFeaturedMedia && inputFeaturedMediaUrl) {
    btnClearFeaturedMedia.addEventListener('click', () => {
      inputFeaturedMediaUrl.value = '';
      appState.settings.featuredMediaUrl = '';
      renderFeaturedMedia('');
      syncProfileSettings(false);
      showToast('Mídia em destaque removida.');
    });
  }

  document.querySelectorAll('.featured-media-pos-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextPos = btn.dataset.mediaPos === 'above' ? 'above' : 'below';
      applyFeaturedMediaLayout(nextPos, appState.settings.featuredMediaCompact !== false, true);
      showToast(nextPos === 'below'
        ? 'Mídia posicionada abaixo dos links principais.'
        : 'Mídia posicionada acima dos links principais.');
    });
  });

  const btnToggleMediaCompact = document.getElementById('btnToggleMediaCompact');
  if (btnToggleMediaCompact) {
    btnToggleMediaCompact.addEventListener('click', () => {
      const nextCompact = !(appState.settings.featuredMediaCompact !== false);
      applyFeaturedMediaLayout(appState.settings.featuredMediaPosition || 'below', nextCompact, true);
      showToast(nextCompact ? 'Player compacto ativado.' : 'Player em tamanho completo ativado.');
    });
  }

  // Alternar tipo de card no modal (Abrir Link vs Copiar ao Clicar)
  document.querySelectorAll('.link-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setLinkModalType(btn.dataset.linkType);
    });
  });

  // Alternar modo de exibição no modal (Lista vs Carrossel 3D)
  document.querySelectorAll('.display-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setLinkModalDisplayMode(btn.dataset.displayMode);
    });
  });

  // Filtro de exibição no painel de links (Todos / Lista / Carrossel 3D)
  document.querySelectorAll('.admin-filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      adminLinksFilter = btn.dataset.filter || 'all';
      renderAdminLinksList();
    });
  });

  const btnClearExpiresAt = document.getElementById('btnClearExpiresAt');
  if (btnClearExpiresAt) {
    btnClearExpiresAt.addEventListener('click', () => {
      const expiresEl = document.getElementById('linkInputExpiresAt');
      if (expiresEl) expiresEl.value = '';
    });
  }

  const copyUrlFooterBtn = document.getElementById('copyUrlFooterBtn');
  if (copyUrlFooterBtn) {
    copyUrlFooterBtn.addEventListener('click', () => {
      copyToClipboard(getPublicPageUrl(), 'Link da página copiado!');
    });
  }

  const closeAdminBtn = document.getElementById('closeAdminBtn');
  if (closeAdminBtn) closeAdminBtn.addEventListener('click', () => closeAdminModal());

  document.querySelectorAll('.admin-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  const addNewLinkBtn = document.getElementById('addNewLinkBtn');
  if (addNewLinkBtn) addNewLinkBtn.addEventListener('click', () => openLinkEditModal());

  const btnAddFirstLink = document.getElementById('btnAddFirstLink');
  if (btnAddFirstLink) {
    btnAddFirstLink.addEventListener('click', () => {
      openAdminModal('tab-links');
      openLinkEditModal();
    });
  }

  // Autodetecção e resolução em tempo real de @ ou /
  const linkInputUrl = document.getElementById('linkInputUrl');
  if (linkInputUrl) {
    linkInputUrl.addEventListener('input', () => {
      const url = linkInputUrl.value.trim();
      if (!currentSelectedPlatformKey && typeof detectPlatformFromUrl === 'function') {
        const detected = detectPlatformFromUrl(url);
        if (detected) selectPlatform(detected.key);
      }
      updateResolvedPreview();
    });
  }

  // Marca campos como editados manualmente quando o usuário digita neles
  const linkInputTitle = document.getElementById('linkInputTitle');
  if (linkInputTitle) {
    linkInputTitle.addEventListener('input', () => {
      if (linkInputTitle.value.trim() !== (linkInputTitle.dataset.autoValue || '')) {
        delete linkInputTitle.dataset.autoValue;
      }
    });
  }
  const linkInputSubtitle = document.getElementById('linkInputSubtitle');
  if (linkInputSubtitle) {
    linkInputSubtitle.addEventListener('input', () => {
      if (linkInputSubtitle.value.trim() !== (linkInputSubtitle.dataset.autoValue || '')) {
        delete linkInputSubtitle.dataset.autoValue;
      }
    });
  }

  const linkInputIcon = document.getElementById('linkInputIcon');
  if (linkInputIcon) {
    linkInputIcon.addEventListener('input', () => {
      const val = linkInputIcon.value.trim();
      updateLinkIconMiniPreview(val);
      if (typeof PLATFORM_ICONS === 'undefined' || !PLATFORM_ICONS[val.toLowerCase()]) {
        document.querySelectorAll('.platform-btn-pick').forEach(b => b.classList.remove('active'));
      }
    });
  }

  // Upload de Imagem ou GIF como ícone de link (abre recorte para imagens estáticas; GIF vai direto)
  const linkInputIconFile = document.getElementById('linkInputIconFile');
  if (linkInputIconFile) {
    linkInputIconFile.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        if (file.type === 'image/gif') {
          await uploadAndApplyLinkIcon(file, 'GIF animado carregado como ícone!');
        } else {
          openImageCropModalFromFile(file, 'icon');
        }
      } catch (err) {
        showToast(err.message || 'Erro ao enviar ícone.', 'error');
      }
      e.target.value = '';
    });
  }

  const btnCropExistingLinkIcon = document.getElementById('btnCropExistingLinkIcon');
  if (btnCropExistingLinkIcon) {
    btnCropExistingLinkIcon.addEventListener('click', () => {
      const currentIconUrl = linkInputIcon ? linkInputIcon.value.trim() : '';
      openImageCropModalFromUrl(currentIconUrl, 'icon');
    });
  }

  const closeLinkModalBtn = document.getElementById('closeLinkModalBtn');
  if (closeLinkModalBtn) closeLinkModalBtn.addEventListener('click', closeLinkEditModal);

  const cancelLinkModalBtn = document.getElementById('cancelLinkModalBtn');
  if (cancelLinkModalBtn) cancelLinkModalBtn.addEventListener('click', closeLinkEditModal);

  document.querySelectorAll('.preset-emoji').forEach(btn => {
    btn.addEventListener('click', () => {
      if (linkInputIcon) linkInputIcon.value = btn.dataset.emoji;
      updateLinkIconMiniPreview(btn.dataset.emoji);
      document.querySelectorAll('.platform-btn-pick').forEach(b => b.classList.remove('active'));
    });
  });

  // Submit do formulário de Link
  const linkForm = document.getElementById('linkForm');
  if (linkForm) {
    linkForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('editLinkId').value;
      const linkType = (document.getElementById('linkInputType')?.value === 'copy') ? 'copy' : 'url';
      const displayMode = (document.getElementById('linkInputDisplayMode')?.value === 'carousel') ? 'carousel' : 'list';
      const title = document.getElementById('linkInputTitle').value.trim();
      const rawUrl = document.getElementById('linkInputUrl').value.trim();
      const copyValue = document.getElementById('linkInputCopyValue')?.value || '';
      const rawExpires = (document.getElementById('linkInputExpiresAt')?.value || '').trim();
      const subtitle = document.getElementById('linkInputSubtitle').value.trim();
      const icon = document.getElementById('linkInputIcon').value.trim();
      const category = document.getElementById('linkInputCategory').value.trim();
      const highlight = document.getElementById('linkInputHighlight').checked;
      const active = document.getElementById('linkInputActive').checked;

      if (!title) {
        showToast('Preencha o título do card.', 'error');
        return;
      }

      let finalUrl = '';
      if (linkType === 'copy') {
        if (!copyValue.trim()) {
          showToast('Informe o texto que será copiado ao clicar.', 'error');
          return;
        }
      } else {
        if (!rawUrl) {
          showToast('Preencha o endereço ou @usuário do link.', 'error');
          return;
        }
        const platformForUrl = currentSelectedPlatformKey || (
          typeof PLATFORM_ICONS !== 'undefined' && PLATFORM_ICONS[icon.toLowerCase()]
            ? icon.toLowerCase()
            : null
        );
        finalUrl = typeof normalizePlatformInput === 'function'
          ? normalizePlatformInput(platformForUrl, rawUrl)
          : rawUrl;
      }

      let expiresAt = null;
      if (rawExpires) {
        const parsedDate = new Date(rawExpires);
        if (!Number.isNaN(parsedDate.getTime())) {
          expiresAt = parsedDate.toISOString();
        }
      }

      if (!appState.links) appState.links = [];

      const linkPayload = {
        title,
        url: finalUrl,
        subtitle,
        icon,
        category,
        linkType,
        displayMode,
        copyValue: linkType === 'copy' ? copyValue : '',
        expiresAt,
        highlight,
        active
      };

      try {
        if (id) {
          const index = appState.links.findIndex(l => l.id === id);
          if (index !== -1) {
            appState.links[index] = { ...appState.links[index], ...linkPayload };
            if (currentSession && isSupabaseConfigured() && isUuid(id)) {
              await AuthDB.updateLink(id, linkPayload);
            }
            showToast('Link atualizado com sucesso!');
          }
        } else {
          let createdId = 'link-' + Date.now();
          if (currentSession && isSupabaseConfigured()) {
            const dbRow = await AuthDB.createLink(currentSession.user.id, linkPayload, 0);
            if (dbRow && dbRow.id) createdId = dbRow.id;
          }
          appState.links.unshift({ id: createdId, ...linkPayload, clicks: 0 });
          if (currentSession && isSupabaseConfigured()) {
            await AuthDB.updateLinksOrder(appState.links);
          }
          showToast('Novo link adicionado!');
        }

        hasPendingLinkIconUpload = false;
        saveLocalCache();
        closeLinkEditModal();
        renderAdminLinksList();
        renderPublicView();
        syncUnusedLinkIcons();

        const badge = document.getElementById('linksCountBadge');
        if (badge) badge.textContent = appState.links.length;
      } catch (err) {
        showToast(err.message || 'Erro ao salvar link no banco.', 'error');
      }
    });
  }

  // Perfil (Live preview em tempo real + upload de GIF/Avatar para Storage)
  const profileForm = document.getElementById('profileForm');
  const inputBio = document.getElementById('inputBio');
  const bioCharCount = document.getElementById('bioCharCount');
  const selectAvatarFrame = document.getElementById('selectAvatarFrame');
  const selectMascotStatus = document.getElementById('selectMascotStatus');
  const inputAvatarUrl = document.getElementById('inputAvatarUrl');
  const inputName = document.getElementById('inputName');
  const inputHandle = document.getElementById('inputHandle');

  function updateProfileLivePreview() {
    const rawName = inputName ? inputName.value.trim() : '';
    const rawHandle = inputHandle ? inputHandle.value.trim().replace(/^@+/, '') : '';
    const rawBio = inputBio ? inputBio.value.trim() : '';

    const profileNameEl = document.getElementById('profileName');
    const profileHandleEl = document.getElementById('profileHandle');
    const profileBioEl = document.getElementById('profileBio');
    const avatarFallbackEl = document.getElementById('avatarFallback');
    const avatarPreviewFallbackEl = document.getElementById('avatarPreviewFallback');

    const previewName = rawName || (rawHandle ? `@${rawHandle}` : 'Seu Nome Aqui');
    const previewHandle = rawHandle ? `@${rawHandle}` : '@seulink';
    const previewBio = rawBio || (isOwnerViewing ? 'Personalize sua bio, avatar e links no painel ao lado!' : '');
    const initials = getInitials(rawName || rawHandle || 'AL');

    if (profileNameEl) profileNameEl.textContent = previewName;
    if (profileHandleEl) profileHandleEl.textContent = previewHandle;
    if (profileBioEl) {
      profileBioEl.textContent = previewBio;
      profileBioEl.style.display = previewBio ? 'block' : 'none';
    }
    if (avatarFallbackEl) avatarFallbackEl.textContent = initials;
    if (avatarPreviewFallbackEl) avatarPreviewFallbackEl.textContent = initials;
    updateProfileHandleUrlPreview(rawHandle);
  }

  const btnCopyProfileHandleUrl = document.getElementById('btnCopyProfileHandleUrl');
  if (btnCopyProfileHandleUrl) {
    btnCopyProfileHandleUrl.addEventListener('click', () => {
      if (btnCopyProfileHandleUrl.disabled || !btnCopyProfileHandleUrl.dataset.copyUrl) {
        showToast('Digite um @usuário válido para copiar o endereço público.', 'error');
        return;
      }
      const targetUrl = btnCopyProfileHandleUrl.dataset.copyUrl;
      copyToClipboard(targetUrl, `${targetUrl} copiado!`);
    });
  }

  if (inputName) {
    inputName.addEventListener('input', updateProfileLivePreview);
  }

  if (inputHandle) {
    inputHandle.addEventListener('input', updateProfileLivePreview);
  }

  if (inputBio) {
    inputBio.addEventListener('input', () => {
      if (bioCharCount) bioCharCount.textContent = inputBio.value.length;
      updateProfileLivePreview();
    });
  }

  if (selectAvatarFrame) {
    selectAvatarFrame.addEventListener('change', () => {
      appState.profile.avatarFrame = selectAvatarFrame.value;
      renderPublicView();
      syncProfileSettings(false);
    });
  }

  const inputStatusDetail = document.getElementById('inputStatusDetail');
  if (inputStatusDetail) {
    inputStatusDetail.addEventListener('input', () => {
      const baseVal = selectMascotStatus ? selectMascotStatus.value : 'gif:happy Online';
      appState.profile.mascotStatus = composeMascotStatusValue(baseVal, inputStatusDetail.value);
      renderPublicView();
      syncProfileSettings(true);
    });
  }

  if (selectMascotStatus) {
    selectMascotStatus.addEventListener('change', () => {
      const detailVal = inputStatusDetail ? inputStatusDetail.value : '';
      appState.profile.mascotStatus = composeMascotStatusValue(selectMascotStatus.value, detailVal);
      renderPublicView();
      syncProfileSettings(false);
    });
  }

  if (inputAvatarUrl) {
    inputAvatarUrl.addEventListener('input', () => {
      updateAvatarPreview(inputAvatarUrl.value, inputName ? inputName.value : '');
    });
  }

  const inputAvatarFile = document.getElementById('inputAvatarFile');
  if (inputAvatarFile) {
    inputAvatarFile.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        if (file.type === 'image/gif') {
          await uploadAndSaveAvatar(file, 'GIF animado salvo com sucesso!');
        } else {
          openImageCropModalFromFile(file, 'avatar');
        }
      } catch (err) {
        showToast(err.message || 'Erro ao enviar avatar.', 'error');
      }
      e.target.value = '';
    });
  }

  const btnCropExistingAvatar = document.getElementById('btnCropExistingAvatar');
  if (btnCropExistingAvatar) {
    btnCropExistingAvatar.addEventListener('click', () => {
      const currentUrl = (inputAvatarUrl && inputAvatarUrl.value.trim()) || appState.profile.avatarUrl;
      openImageCropModalFromUrl(currentUrl, 'avatar');
    });
  }

  if (profileForm) {
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentHandleClean = AuthDB.sanitizeUsername(appState.profile.handle || '');
      const cooldown = getUsernameCooldownStatus(appState.profile.usernameChangedAt);
      const rawHandle = cooldown.locked
        ? currentHandleClean
        : document.getElementById('inputHandle').value.trim();
      const check = AuthDB.validateUsername(rawHandle);
      const isChangingHandle = check.valid && check.clean !== currentHandleClean;

      if (!cooldown.locked && rawHandle && !check.valid) {
        showToast(check.message, 'error');
        return;
      }

      if (isChangingHandle && cooldown.locked) {
        showToast(`Você só pode alterar seu @usuário a cada ${USERNAME_COOLDOWN_DAYS} dias (liberado em ${formatFullDateTimeBr(cooldown.unlockDate)}).`, 'error');
        return;
      }

      if (isChangingHandle && currentSession && isSupabaseConfigured()) {
        const avail = await AuthDB.checkUsernameAvailable(check.clean, currentSession.user.id);
        if (!avail.available) {
          showToast(avail.message, 'error');
          return;
        }
      }

      const previousProfile = { ...appState.profile };
      const previousAvatar = appState.profile.avatarUrl;
      const statusBaseVal = document.getElementById('selectMascotStatus').value;
      const statusDetailVal = document.getElementById('inputStatusDetail')?.value || '';
      appState.profile = {
        ...appState.profile,
        name: document.getElementById('inputName').value.trim(),
        handle: cooldown.locked ? currentHandleClean : check.clean,
        bio: document.getElementById('inputBio').value.trim(),
        avatarUrl: document.getElementById('inputAvatarUrl').value.trim(),
        avatarFrame: document.getElementById('selectAvatarFrame').value,
        mascotStatus: composeMascotStatusValue(statusBaseVal, statusDetailVal)
      };

      try {
        if (currentSession && isSupabaseConfigured()) {
          const saved = await AuthDB.saveProfileAndSettings(currentSession.user.id, appState);
          if (saved && saved.usernameChangedAt) {
            appState.profile.usernameChangedAt = saved.usernameChangedAt;
          } else if (isChangingHandle) {
            appState.profile.usernameChangedAt = new Date().toISOString();
          }
          if (previousAvatar !== appState.profile.avatarUrl) {
            AuthDB.cleanupUnusedMedia(currentSession.user.id, 'avatars', [appState.profile.avatarUrl]);
          }
        } else if (isChangingHandle) {
          appState.profile.usernameChangedAt = new Date().toISOString();
        }
        saveLocalCache();
        updateHandleCooldownUi();
        renderPublicView();
        updateAccountUrlDisplay();
        showToast(isChangingHandle ? `Perfil salvo! Seu @usuário agora é @${appState.profile.handle}.` : 'Perfil salvo com sucesso!');
      } catch (err) {
        appState.profile = previousProfile;
        updateHandleCooldownUi();
        showToast(err.message || 'Erro ao salvar perfil.', 'error');
      }
    });
  }

  // Temas (em inglês)
  document.querySelectorAll('.theme-card').forEach(card => {
    card.addEventListener('click', () => {
      const themeName = card.dataset.themeName;
      applyTheme(themeName, true);
      showToast(`Theme: ${THEME_LABELS[themeName] || themeName}`);
    });
  });

  // Formato dos botões
  document.querySelectorAll('.shape-btn[data-shape]').forEach(btn => {
    btn.addEventListener('click', () => {
      applyButtonShape(btn.dataset.shape, true);
      showToast('Estilo dos botões alterado!');
    });
  });

  // Efeitos Animados no Fundo (Sakura, Starlight, Neve, Cyber)
  document.querySelectorAll('.effect-btn[data-effect]').forEach(btn => {
    btn.addEventListener('click', () => {
      applyBgEffect(btn.dataset.effect, true);
      showToast('Efeito de fundo atualizado!');
    });
  });

  // Transparência / Opacidade do Cartão (Glassmorphism)
  const cardOpacitySlider = document.getElementById('cardOpacitySlider');
  if (cardOpacitySlider) {
    cardOpacitySlider.addEventListener('input', () => {
      applyCardOpacity(cardOpacitySlider.value, true, true);
    });
  }

  // Estilo de Fonte
  document.querySelectorAll('.font-btn[data-font]').forEach(btn => {
    btn.addEventListener('click', () => {
      applyFontStyle(btn.dataset.font, true);
      showToast('Estilo da fonte atualizado!');
    });
  });

  // Limpar Histórico de Visitantes
  const btnClearVisitors = document.getElementById('btnClearVisitors');
  if (btnClearVisitors) {
    btnClearVisitors.addEventListener('click', async () => {
      if (!currentSession || !isSupabaseConfigured()) return;
      if (!confirm('Deseja limpar todo o histórico de visitantes recentes?')) return;
      try {
        await AuthDB.clearProfileVisits(currentSession.user.id);
        renderRecentVisitors();
        showToast('Histórico de visitantes limpo!');
      } catch (err) {
        showToast('Erro ao limpar histórico de visitantes.', 'error');
      }
    });
  }

  // Wallpaper (Suporta Imagens e GIFs + Upload para Storage CDN)
  document.querySelectorAll('.wp-preset-card').forEach(card => {
    card.addEventListener('click', () => {
      const wp = card.dataset.wp;
      applyWallpaper(wp, appState.settings.wallpaperBlur, appState.settings.wallpaperOverlay, true);
      showToast('Plano de fundo atualizado!');
    });
  });

  const inputWallpaperUrl = document.getElementById('inputWallpaperUrl');
  if (inputWallpaperUrl) {
    inputWallpaperUrl.addEventListener('change', () => {
      const url = inputWallpaperUrl.value.trim();
      applyWallpaper(url || 'none', appState.settings.wallpaperBlur, appState.settings.wallpaperOverlay, true);
      showToast('Wallpaper aplicado!');
    });
  }

  const inputWallpaperFile = document.getElementById('inputWallpaperFile');
  if (inputWallpaperFile) {
    inputWallpaperFile.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        if (file.type === 'image/gif') {
          await uploadAndSaveWallpaper(file, 'Wallpaper GIF aplicado!');
        } else {
          openImageCropModalFromFile(file, 'wallpaper');
        }
      } catch (err) {
        showToast(err.message || 'Erro ao enviar wallpaper.', 'error');
      }
      e.target.value = '';
    });
  }

  const btnCropExistingWallpaper = document.getElementById('btnCropExistingWallpaper');
  if (btnCropExistingWallpaper) {
    btnCropExistingWallpaper.addEventListener('click', () => {
      const currentWp = (inputWallpaperUrl && inputWallpaperUrl.value.trim()) || appState.settings.wallpaper;
      openImageCropModalFromUrl(currentWp, 'wallpaper');
    });
  }

  const blurSlider = document.getElementById('wallpaperBlurSlider');
  if (blurSlider) {
    blurSlider.addEventListener('input', () => {
      applyWallpaper(appState.settings.wallpaper, blurSlider.value, appState.settings.wallpaperOverlay, true, true);
    });
  }

  const overlaySlider = document.getElementById('wallpaperOverlaySlider');
  if (overlaySlider) {
    overlaySlider.addEventListener('input', () => {
      applyWallpaper(appState.settings.wallpaper, appState.settings.wallpaperBlur, overlaySlider.value, true, true);
    });
  }

  const btnResetWallpaper = document.getElementById('btnResetWallpaper');
  if (btnResetWallpaper) {
    btnResetWallpaper.addEventListener('click', () => {
      if (inputWallpaperUrl) inputWallpaperUrl.value = '';
      applyWallpaper('none', 0, 40, true);
      showToast('Fundo restaurado para o padrão do tema.');
    });
  }

  // Aba Meu Link
  const btnCopyAccountUrl = document.getElementById('btnCopyAccountUrl');
  if (btnCopyAccountUrl) {
    btnCopyAccountUrl.addEventListener('click', () => {
      copyToClipboard(getPublicPageUrl(), 'Link da página copiado com sucesso!');
    });
  }

  const btnTestAccountUrl = document.getElementById('btnTestAccountUrl');
  if (btnTestAccountUrl) {
    btnTestAccountUrl.addEventListener('click', () => {
      window.open(getPublicPageUrl(), '_blank', 'noopener,noreferrer');
    });
  }

  const btnOpenQrFromAccount = document.getElementById('btnOpenQrFromAccount');
  if (btnOpenQrFromAccount) btnOpenQrFromAccount.addEventListener('click', openShareModal);

  const closeShareModalBtn = document.getElementById('closeShareModalBtn');
  if (closeShareModalBtn) closeShareModalBtn.addEventListener('click', closeShareModal);

  const copyShareUrlBtn = document.getElementById('copyShareUrlBtn');
  if (copyShareUrlBtn) {
    copyShareUrlBtn.addEventListener('click', () => {
      const url = document.getElementById('shareUrlInput')?.value || getPublicPageUrl();
      const copyLabelEl = document.getElementById('copyShareUrlLabel');
      copyToClipboard(url, `${url} copiado!`, () => {
        setShareModalFeedback('Link copiado para a área de transferência!');
        if (copyLabelEl) {
          copyLabelEl.textContent = 'Copiado!';
          setTimeout(() => { copyLabelEl.textContent = 'Copiar Link'; }, 2200);
        }
      });
    });
  }

  const btnDownloadQrCode = document.getElementById('btnDownloadQrCode');
  if (btnDownloadQrCode) {
    btnDownloadQrCode.addEventListener('click', downloadShareQrCode);
  }

  const qrImgEl = document.getElementById('qrCodeImage');
  const qrFallbackEl = document.getElementById('qrCodeFallback');
  if (qrImgEl) {
    qrImgEl.addEventListener('load', () => {
      delete qrImgEl.dataset.loadError;
      qrImgEl.style.display = 'block';
      if (qrFallbackEl) qrFallbackEl.style.display = 'none';
    });
    qrImgEl.addEventListener('error', () => {
      qrImgEl.dataset.loadError = '1';
      qrImgEl.style.display = 'none';
      if (qrFallbackEl) qrFallbackEl.style.display = 'flex';
      refreshLucideIcons();
    });
  }

  const btnRetryQrCode = document.getElementById('btnRetryQrCode');
  if (btnRetryQrCode) {
    btnRetryQrCode.addEventListener('click', () => {
      const shareUrl = document.getElementById('shareUrlInput')?.value || getPublicPageUrl();
      loadShareQrCodeImage(shareUrl, true);
    });
  }

  const shareUrlDisplayEl = document.getElementById('shareUrlDisplay');
  if (shareUrlDisplayEl) {
    const selectShareUrl = () => {
      try { shareUrlDisplayEl.select(); } catch (_) {}
    };
    shareUrlDisplayEl.addEventListener('focus', selectShareUrl);
    shareUrlDisplayEl.addEventListener('click', selectShareUrl);
  }

  const btnNativeShare = document.getElementById('btnNativeShare');
  if (btnNativeShare) {
    btnNativeShare.addEventListener('click', async () => {
      const shareUrl = document.getElementById('shareUrlInput')?.value || getPublicPageUrl();
      const displayName = (appState.profile && (appState.profile.name || appState.profile.handle)) || 'Aemeath Link';
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: `${displayName} | Aemeath Link`,
            text: `Confira os links de ${displayName}:`,
            url: shareUrl
          });
          setShareModalFeedback('Link compartilhado!');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      copyToClipboard(shareUrl, `${shareUrl} copiado!`, () => {
        setShareModalFeedback('Link copiado! Cole onde quiser compartilhar.');
      });
    });
  }

  const shareInstagramBtn = document.getElementById('shareInstagramBtn');
  if (shareInstagramBtn) {
    shareInstagramBtn.addEventListener('click', () => {
      const url = document.getElementById('shareUrlInput')?.value || getPublicPageUrl();
      copyToClipboard(url, 'Link copiado para colar no Instagram!', () => {
        setShareModalFeedback('Link copiado! Cole na bio ou nos Stories do Instagram.');
      });
    });
  }

  // Proteção contra fechamento ao selecionar texto e arrastar para fora do modal
  let modalMouseDownTarget = null;
  window.addEventListener('mousedown', (e) => {
    modalMouseDownTarget = e.target;
  });

  window.addEventListener('click', (e) => {
    if (
      e.target.classList.contains('modal-backdrop') &&
      modalMouseDownTarget === e.target
    ) {
      if (e.target.id === 'adminModal') {
        closeAdminModal();
      } else if (e.target.id === 'linkEditModal') {
        closeLinkEditModal();
      } else if (e.target.id === 'shareModal') {
        closeShareModal();
      } else if (e.target.id === 'logoutConfirmModal') {
        closeLogoutConfirmModal();
      } else if (e.target.id === 'avatarCropModal') {
        closeAvatarCropModal();
      }
    }
    modalMouseDownTarget = null;
  });

  // Tecla ESC fecha apenas o modal mais acima por vez
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const badgeDropdown = document.getElementById('mascotBadgePicker');
      if (badgeDropdown && badgeDropdown.classList.contains('open')) {
        closeMascotBadgeDropdown();
        return;
      }

      const logoutModal = document.getElementById('logoutConfirmModal');
      const cropModal = document.getElementById('avatarCropModal');
      const linkModal = document.getElementById('linkEditModal');
      const shareModal = document.getElementById('shareModal');
      const adminModal = document.getElementById('adminModal');

      if (logoutModal && logoutModal.classList.contains('open')) {
        closeLogoutConfirmModal();
      } else if (cropModal && cropModal.classList.contains('open')) {
        closeAvatarCropModal();
      } else if (linkModal && linkModal.classList.contains('open')) {
        closeLinkEditModal();
      } else if (shareModal && shareModal.classList.contains('open')) {
        closeShareModal();
      } else if (adminModal && adminModal.classList.contains('open')) {
        closeAdminModal();
      }
    }
  });
}
