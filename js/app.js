/**
 * AEMEATH LINK - APLICAÇÃO PRINCIPAL
 * Gerenciamento de links com suporte a @ e /, GIFs em wallpaper/avatar/ícones,
 * painel lateral em tempo real, temas em inglês e persistência no LocalStorage.
 */

// Chaves do LocalStorage
const STORAGE_KEY = 'aemeath_link_data_v1';
const PROFILES_STORAGE_KEY = 'aemeath_link_profiles_v1';

// 1. DADOS INICIAIS LIMPOS (Inicia sem nada preenchido)
const CLEAN_INITIAL_DATA = {
  profile: {
    name: '',
    handle: '',
    bio: '',
    avatarUrl: '',
    avatarFrame: 'frame-gold',
    mascotStatus: '🌸 Online'
  },
  settings: {
    theme: 'black-gold',
    buttonShape: 'rounded-pill',
    wallpaper: 'none',
    wallpaperBlur: 0,
    wallpaperOverlay: 40
  },
  links: []
};

// 2. DADOS DE DEMONSTRAÇÃO (Opcional pelo botão "Carregar Demo")
const DEMO_DATA = {
  profile: {
    name: 'Aemeath',
    handle: 'aemeath',
    bio: 'Criador de conteúdo & Waifu Tech ✦ Todos os meus links, lives e projetos em um só lugar ✨',
    avatarUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=350&q=80',
    avatarFrame: 'frame-gold',
    mascotStatus: '🌸 Online'
  },
  settings: {
    theme: 'black-gold',
    buttonShape: 'rounded-pill',
    wallpaper: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1200&q=80',
    wallpaperBlur: 4,
    wallpaperOverlay: 45
  },
  links: [
    {
      id: 'demo-1',
      title: '✦ Meu Canal Principal no YouTube',
      subtitle: 'Vídeos, tutoriais e conteúdos novos toda semana',
      url: 'https://youtube.com/@aemeath',
      icon: 'youtube',
      category: 'Destaques',
      highlight: true,
      active: true,
      clicks: 342
    },
    {
      id: 'demo-2',
      title: 'Lives na Twitch',
      subtitle: 'Transmissões ao vivo de games, código e bate-papo',
      url: 'https://twitch.tv/aemeath',
      icon: 'twitch',
      category: 'Redes & Comunidade',
      highlight: false,
      active: true,
      clicks: 189
    },
    {
      id: 'demo-3',
      title: 'Comunidade no Discord',
      subtitle: 'Entre no servidor para trocar ideias e participar',
      url: 'https://discord.gg/aemeath',
      icon: 'discord',
      category: 'Redes & Comunidade',
      highlight: false,
      active: true,
      clicks: 275
    },
    {
      id: 'demo-4',
      title: 'Projetos no GitHub',
      subtitle: 'Confira meus códigos abertos e experimentos',
      url: 'https://github.com/aemeath',
      icon: 'github',
      category: 'Projetos',
      highlight: false,
      active: true,
      clicks: 112
    }
  ]
};

// Estado Global da Aplicação
let appState = loadState();

/**
 * Carrega o estado do LocalStorage ou inicia limpo
 */
function loadState() {
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const requestedUser = urlParams.get('u');

    if (requestedUser) {
      const allProfiles = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '{}');
      if (allProfiles[requestedUser]) {
        return allProfiles[requestedUser];
      }
    }

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        profile: { ...CLEAN_INITIAL_DATA.profile, ...(parsed.profile || {}) },
        settings: { ...CLEAN_INITIAL_DATA.settings, ...(parsed.settings || {}) },
        links: Array.isArray(parsed.links) ? parsed.links : []
      };
    }
  } catch (err) {
    console.error('Erro ao ler LocalStorage:', err);
  }
  return JSON.parse(JSON.stringify(CLEAN_INITIAL_DATA));
}

/**
 * Salva o estado atual no LocalStorage com tratamento para arquivos GIF grandes
 */
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));

    if (appState.profile && appState.profile.handle) {
      const handle = appState.profile.handle.replace(/^@/, '').toLowerCase().trim();
      if (handle) {
        const allProfiles = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '{}');
        allProfiles[handle] = JSON.parse(JSON.stringify(appState));
        localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(allProfiles));
      }
    }
    return true;
  } catch (err) {
    console.error('Erro ao salvar no LocalStorage:', err);
    showToast('Arquivo muito grande para o cache local. Para GIFs pesados, use uma URL externa (ex: Giphy/Imgur).', 'error');
    return false;
  }
}

/* ========================================================
   INICIALIZAÇÃO DA APLICAÇÃO
   ======================================================== */
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(appState.settings.theme);
  applyButtonShape(appState.settings.buttonShape);
  applyWallpaper(appState.settings.wallpaper, appState.settings.wallpaperBlur, appState.settings.wallpaperOverlay);

  renderPublicView();
  renderPlatformPicker();
  initEventHandlers();
  updateAccountUrlDisplay();
  refreshLucideIcons();

  // Ao abrir sem parâmetro público (?view=public ou ?u=...), inicia diretamente no painel lateral de gerenciamento
  const urlParams = new URLSearchParams(window.location.search);
  const isExplicitPublicView = urlParams.get('view') === 'public' || urlParams.has('u');

  if (!isExplicitPublicView) {
    openAdminModal('tab-links');
  }
});

/**
 * Atualiza os ícones do Lucide após mudanças no DOM
 */
function refreshLucideIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

/* ========================================================
   RENDERIZAÇÃO DA PÁGINA PÚBLICA (VISITOR VIEW)
   ======================================================== */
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

  const displayName = profile.name && profile.name.trim() !== '' ? profile.name : 'Seu Nome Aqui';
  const displayHandle = profile.handle && profile.handle.trim() !== '' ? `@${profile.handle.replace(/^@/, '')}` : '@seulink';
  const displayBio = profile.bio && profile.bio.trim() !== '' ? profile.bio : 'Personalize sua bio, avatar e links no painel ao lado!';

  if (profileNameEl) profileNameEl.textContent = displayName;
  if (profileHandleEl) profileHandleEl.textContent = displayHandle;
  if (profileBioEl) profileBioEl.textContent = displayBio;

  // Moldura do Avatar
  if (avatarFrameRing) {
    avatarFrameRing.className = `avatar-ring ${profile.avatarFrame || 'frame-gold'}`;
  }

  // Mascote / Badge de Status Anime
  if (mascotBadge) {
    if (profile.mascotStatus && profile.mascotStatus !== 'none') {
      mascotBadge.style.display = 'flex';
      const parts = profile.mascotStatus.split(' ');
      if (mascotBadgeEmoji) mascotBadgeEmoji.textContent = parts[0] || '🌸';
      if (mascotBadgeLabel) mascotBadgeLabel.textContent = parts.slice(1).join(' ') || 'Online';
    } else {
      mascotBadge.style.display = 'none';
    }
  }

  // Avatar e Fallback de Iniciais (Suporta PNG, JPG, WebP e GIF animado)
  const initials = getInitials(profile.name || 'AL');
  if (avatarFallbackEl) avatarFallbackEl.textContent = initials;

  if (profile.avatarUrl && profile.avatarUrl.trim() !== '') {
    profileAvatarEl.src = profile.avatarUrl;
    profileAvatarEl.style.display = 'block';
    avatarFallbackEl.style.display = 'none';
  } else {
    profileAvatarEl.src = '';
    profileAvatarEl.style.display = 'none';
    avatarFallbackEl.style.display = 'flex';
  }

  // Links
  renderLinksList(links);
}

/**
 * Iniciais do nome para fallback do avatar
 */
function getInitials(name) {
  if (!name || name.trim() === '') return 'AL';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Renderiza os links públicos com suporte a Card Raro e categorias
 */
function renderLinksList(links) {
  const container = document.getElementById('linksList');
  const emptyState = document.getElementById('emptyLinksState');
  if (!container) return;
  container.innerHTML = '';

  const activeLinks = (links || []).filter(l => l.active !== false);

  if (activeLinks.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    return;
  }
  if (emptyState) emptyState.style.display = 'none';

  let currentCategory = null;

  activeLinks.forEach(link => {
    if (link.category && link.category.trim() !== '' && link.category !== currentCategory) {
      currentCategory = link.category.trim();
      const catHeader = document.createElement('div');
      catHeader.className = 'category-header';
      catHeader.innerHTML = `<span>✦</span> ${escapeHtml(currentCategory)}`;
      container.appendChild(catHeader);
    }

    const card = document.createElement('a');
    card.className = `link-card ${link.highlight ? 'highlighted' : ''}`;
    card.href = formatUrl(link.url);
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    card.dataset.id = link.id;

    card.addEventListener('click', () => {
      registerLinkClick(link.id);
    });

    const iconHtml = formatIconHtml(link.icon);

    card.innerHTML = `
      ${link.highlight ? '<span class="highlight-badge">✦ CARD RARO</span>' : ''}
      <div class="link-main-content">
        <div class="link-icon-box">
          ${iconHtml}
        </div>
        <div class="link-text-content">
          <span class="link-title">${escapeHtml(link.title)}</span>
          ${link.subtitle ? `<span class="link-subtitle">${escapeHtml(link.subtitle)}</span>` : ''}
        </div>
      </div>
      <div class="link-action-indicator">
        <i data-lucide="arrow-up-right"></i>
      </div>
    `;

    container.appendChild(card);
  });

  refreshLucideIcons();
}

/**
 * Registra contagem de cliques
 */
function registerLinkClick(linkId) {
  const item = (appState.links || []).find(l => l.id === linkId);
  if (item) {
    item.clicks = (item.clicks || 0) + 1;
    saveState();
  }
}

/**
 * Garante URL válida
 */
function formatUrl(url) {
  if (!url) return '#';
  url = url.trim();
  if (!/^https?:\/\//i.test(url) && !url.startsWith('mailto:') && !url.startsWith('tel:')) {
    return 'https://' + url;
  }
  return url;
}

/**
 * Formata ícones: Suporta Imagem/GIF (URL ou Base64), SVG de Plataforma, Emoji ou Lucide
 */
function formatIconHtml(icon) {
  if (!icon || icon.trim() === '') {
    return '<i data-lucide="link"></i>';
  }
  icon = icon.trim();

  // 1. Suporte a Imagens e GIFs (URL externa ou upload Base64 DataURL)
  if (/^(https?:\/\/|data:image\/)/i.test(icon)) {
    return `<img src="${escapeHtml(icon)}" alt="" class="link-icon-img">`;
  }

  // 2. SVG oficial de plataforma
  if (typeof PLATFORM_ICONS !== 'undefined' && PLATFORM_ICONS[icon.toLowerCase()]) {
    return PLATFORM_ICONS[icon.toLowerCase()].svg;
  }

  // 3. Emoji
  if (/\p{Extended_Pictographic}/u.test(icon) || icon.length <= 2) {
    return `<span class="emoji-icon">${icon}</span>`;
  }

  // 4. Lucide Icon
  return `<i data-lucide="${escapeHtml(icon.toLowerCase())}"></i>`;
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
const AVAILABLE_THEMES = ['black-gold', 'cyber-neon', 'pastel-sakura', 'dark-modern'];

const THEME_LABELS = {
  'black-gold': 'Golden Darkness',
  'cyber-neon': 'Cyber Starlight',
  'pastel-sakura': 'Pastel Sakura',
  'dark-modern': 'Obsidian Glass'
};

function applyTheme(themeName) {
  if (!AVAILABLE_THEMES.includes(themeName)) {
    themeName = 'black-gold';
  }
  document.documentElement.setAttribute('data-theme', themeName);
  appState.settings.theme = themeName;
  saveState();

  document.querySelectorAll('.theme-card').forEach(card => {
    card.classList.toggle('active', card.dataset.themeName === themeName);
  });
}

function applyButtonShape(shape) {
  const validShapes = ['rounded-pill', 'rounded-md', 'square'];
  if (!validShapes.includes(shape)) shape = 'rounded-pill';

  document.body.classList.remove('btn-shape-rounded-pill', 'btn-shape-rounded-md', 'btn-shape-square');
  document.body.classList.add(`btn-shape-${shape}`);
  appState.settings.buttonShape = shape;
  saveState();

  document.querySelectorAll('.shape-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.shape === shape);
  });
}

function applyWallpaper(wallpaperUrl, blur = 0, overlay = 40) {
  const layer = document.getElementById('wallpaperLayer');
  const overlayEl = document.getElementById('wallpaperOverlay');
  const blurSlider = document.getElementById('wallpaperBlurSlider');
  const blurLabel = document.getElementById('blurValueLabel');
  const overlaySlider = document.getElementById('wallpaperOverlaySlider');
  const overlayLabel = document.getElementById('overlayValueLabel');
  const inputWpUrl = document.getElementById('inputWallpaperUrl');

  appState.settings.wallpaper = wallpaperUrl;
  appState.settings.wallpaperBlur = parseInt(blur, 10) || 0;
  appState.settings.wallpaperOverlay = parseInt(overlay, 10) || 0;
  saveState();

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

  if (wallpaperUrl && wallpaperUrl !== 'none' && wallpaperUrl.trim() !== '') {
    if (layer) {
      layer.style.backgroundImage = `url('${wallpaperUrl}')`;
      layer.style.filter = `blur(${appState.settings.wallpaperBlur}px)`;
      layer.classList.add('active');
    }
    if (overlayEl) {
      const alpha = (appState.settings.wallpaperOverlay / 100).toFixed(2);
      overlayEl.style.backgroundColor = `rgba(0, 0, 0, ${alpha})`;
      overlayEl.classList.add('active');
    }
  } else {
    if (layer) {
      layer.style.backgroundImage = 'none';
      layer.classList.remove('active');
    }
    if (overlayEl) {
      overlayEl.classList.remove('active');
    }
  }
}

function cycleTheme() {
  const currentIndex = AVAILABLE_THEMES.indexOf(appState.settings.theme);
  const nextIndex = (currentIndex + 1) % AVAILABLE_THEMES.length;
  const nextTheme = AVAILABLE_THEMES[nextIndex];
  applyTheme(nextTheme);
  showToast(`Theme: ${THEME_LABELS[nextTheme] || nextTheme}`);
}

/* ========================================================
   SELETOR DE PLATAFORMAS & RESOLUÇÃO INTELIGENTE (@ E /)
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
    btn.innerHTML = `${platform.svg} <span>${escapeHtml(platform.name)}</span>`;

    btn.addEventListener('click', () => {
      selectPlatform(key);
    });

    container.appendChild(btn);
  }
}

function selectPlatform(platformKey) {
  if (typeof PLATFORM_ICONS === 'undefined' || !PLATFORM_ICONS[platformKey]) return;

  currentSelectedPlatformKey = platformKey;
  const platform = PLATFORM_ICONS[platformKey];
  const iconInput = document.getElementById('linkInputIcon');
  const titleInput = document.getElementById('linkInputTitle');
  const urlInput = document.getElementById('linkInputUrl');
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

  if (titleInput && (!titleInput.value || titleInput.value.trim() === '')) {
    titleInput.value = platform.defaultTitle;
  }

  document.querySelectorAll('.platform-btn-pick').forEach(b => {
    b.classList.toggle('active', b.dataset.platformKey === platformKey);
  });

  if (detectBadge) {
    detectBadge.style.display = 'flex';
    if (detectBadgeIcon) detectBadgeIcon.innerHTML = platform.svg;
    if (detectBadgeText) detectBadgeText.textContent = `Plataforma: ${platform.name} (digite apenas @ ou /)`;
  }

  updateResolvedPreview();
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
   PAINEL LATERAL DE ADMINISTRAÇÃO E ABAS
   ======================================================== */
function openAdminModal(defaultTab = 'tab-links') {
  const modal = document.getElementById('adminModal');
  if (!modal) return;

  switchTab(defaultTab);
  populateAdminFields();
  renderAdminLinksList();

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('admin-open');
  refreshLucideIcons();
}

function closeAdminModal() {
  const modal = document.getElementById('adminModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('admin-open');
  renderPublicView();
}

function switchTab(tabId) {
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
  if (inputBio) {
    inputBio.value = profile.bio || '';
    if (bioCharCount) bioCharCount.textContent = (profile.bio || '').length;
  }
  if (inputAvatarUrl) inputAvatarUrl.value = profile.avatarUrl || '';
  if (selectAvatarFrame) selectAvatarFrame.value = profile.avatarFrame || 'frame-gold';
  if (selectMascotStatus) selectMascotStatus.value = profile.mascotStatus || '🌸 Online';

  updateAvatarPreview(profile.avatarUrl, profile.name);

  applyTheme(settings.theme);
  applyButtonShape(settings.buttonShape);
  applyWallpaper(settings.wallpaper, settings.wallpaperBlur, settings.wallpaperOverlay);

  updateAccountUrlDisplay();
}

function updateAvatarPreview(url, name) {
  const img = document.getElementById('avatarPreviewImg');
  const fallback = document.getElementById('avatarPreviewFallback');
  if (!img || !fallback) return;

  fallback.textContent = getInitials(name || 'AL');
  if (url && url.trim() !== '') {
    img.src = url;
    img.style.display = 'block';
    fallback.style.display = 'none';
  } else {
    img.style.display = 'none';
    fallback.style.display = 'flex';
  }
}

function getPublicPageUrl() {
  const handle = appState.profile && appState.profile.handle ? appState.profile.handle.replace(/^@/, '') : '';
  const base = `${window.location.origin}${window.location.pathname}`;
  return handle ? `${base}?u=${encodeURIComponent(handle)}` : base;
}

function updateAccountUrlDisplay() {
  const domainEl = document.getElementById('accountUrlDomain');
  const handleEl = document.getElementById('accountUrlHandle');
  if (!domainEl || !handleEl) return;

  const currentOrigin = window.location.origin;
  const currentPath = window.location.pathname.replace(/\/index\.html$/, '');
  const base = `${currentOrigin}${currentPath}/`;
  const handle = appState.profile && appState.profile.handle ? appState.profile.handle.replace(/^@/, '') : 'seulink';

  domainEl.textContent = base;
  handleEl.textContent = `?u=${handle}`;
}

/* ========================================================
   LISTA DE GERENCIAMENTO DE LINKS NO ADMIN (DRAG & DROP)
   ======================================================== */
function renderAdminLinksList() {
  const container = document.getElementById('adminLinksContainer');
  if (!container) return;
  container.innerHTML = '';

  const links = appState.links || [];

  if (links.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>Você ainda não possui nenhum link. Clique em <strong>"Novo Link"</strong> para adicionar!</p>
      </div>
    `;
    return;
  }

  links.forEach((link, index) => {
    const item = document.createElement('div');
    item.className = `admin-link-item ${!link.active ? 'inactive' : ''}`;
    item.draggable = true;
    item.dataset.id = link.id;
    item.dataset.index = index;

    const iconHtml = formatIconHtml(link.icon);

    item.innerHTML = `
      <div class="drag-handle" title="Arraste para reordenar">
        <i data-lucide="grip-vertical"></i>
      </div>
      <div class="admin-link-preview">
        <div class="admin-link-icon">${iconHtml}</div>
        <div class="admin-link-info">
          <div class="admin-link-title-row">
            <span class="admin-link-title">${escapeHtml(link.title)}</span>
            ${link.highlight ? '<span class="badge-featured">✦ RARO</span>' : ''}
          </div>
          <span class="admin-link-url">${escapeHtml(link.url)} • ${link.clicks || 0} cliques</span>
        </div>
      </div>
      <div class="admin-link-actions">
        <button class="btn-ctrl btn-move-up" title="Mover para cima" ${index === 0 ? 'disabled style="opacity:0.3;cursor:not-allowed;"' : ''}>
          <i data-lucide="arrow-up"></i>
        </button>
        <button class="btn-ctrl btn-move-down" title="Mover para baixo" ${index === links.length - 1 ? 'disabled style="opacity:0.3;cursor:not-allowed;"' : ''}>
          <i data-lucide="arrow-down"></i>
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
    const toggleActive = item.querySelector('.toggle-active-checkbox');
    const btnEdit = item.querySelector('.btn-edit');
    const btnDelete = item.querySelector('.btn-delete');

    if (btnUp && index > 0) {
      btnUp.addEventListener('click', () => moveLink(index, index - 1));
    }
    if (btnDown && index < links.length - 1) {
      btnDown.addEventListener('click', () => moveLink(index, index + 1));
    }

    if (toggleActive) {
      toggleActive.addEventListener('change', (e) => {
        link.active = e.target.checked;
        saveState();
        renderAdminLinksList();
        renderPublicView();
        showToast(link.active ? 'Link ativado!' : 'Link ocultado do público.');
      });
    }

    if (btnEdit) {
      btnEdit.addEventListener('click', () => openLinkEditModal(link.id));
    }

    if (btnDelete) {
      btnDelete.addEventListener('click', () => deleteLink(link.id));
    }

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

function moveLink(fromIndex, toIndex) {
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= appState.links.length || toIndex >= appState.links.length) {
    return;
  }
  const item = appState.links.splice(fromIndex, 1)[0];
  appState.links.splice(toIndex, 0, item);
  saveState();
  renderAdminLinksList();
  renderPublicView();
}

function deleteLink(linkId) {
  const item = appState.links.find(l => l.id === linkId);
  const title = item ? item.title : 'Link';
  if (confirm(`Tem certeza que deseja remover o link "${title}"?`)) {
    appState.links = appState.links.filter(l => l.id !== linkId);
    saveState();
    renderAdminLinksList();
    renderPublicView();
    showToast('Link removido com sucesso!');
    const badge = document.getElementById('linksCountBadge');
    if (badge) badge.textContent = appState.links.length;
  }
}

/* ========================================================
   MODAL DE ADICIONAR / EDITAR LINK
   ======================================================== */
function openLinkEditModal(linkId = null) {
  const modal = document.getElementById('linkEditModal');
  const form = document.getElementById('linkForm');
  const titleEl = document.getElementById('linkModalTitle');
  const detectBadge = document.getElementById('platformDetectBadge');
  const previewBox = document.getElementById('linkResolvedPreview');
  const prefixTag = document.getElementById('urlPrefixTag');
  if (!modal || !form) return;

  form.reset();
  currentSelectedPlatformKey = null;
  if (detectBadge) detectBadge.style.display = 'none';
  if (previewBox) previewBox.style.display = 'none';
  if (prefixTag) prefixTag.textContent = 'https://';
  updateLinkIconMiniPreview('');

  document.querySelectorAll('.platform-btn-pick').forEach(b => b.classList.remove('active'));

  if (linkId) {
    const link = appState.links.find(l => l.id === linkId);
    if (!link) return;
    titleEl.textContent = 'Editar Link';
    document.getElementById('editLinkId').value = link.id;
    document.getElementById('linkInputTitle').value = link.title || '';
    document.getElementById('linkInputUrl').value = link.url || '';
    document.getElementById('linkInputSubtitle').value = link.subtitle || '';
    document.getElementById('linkInputIcon').value = link.icon || '';
    document.getElementById('linkInputCategory').value = link.category || '';
    document.getElementById('linkInputHighlight').checked = !!link.highlight;
    document.getElementById('linkInputActive').checked = link.active !== false;

    if (link.icon && typeof PLATFORM_ICONS !== 'undefined' && PLATFORM_ICONS[link.icon.toLowerCase()]) {
      selectPlatform(link.icon.toLowerCase());
    } else {
      updateLinkIconMiniPreview(link.icon || '');
    }
    updateResolvedPreview();
  } else {
    titleEl.textContent = 'Adicionar Novo Link';
    document.getElementById('editLinkId').value = '';
    document.getElementById('linkInputActive').checked = true;
    document.getElementById('linkInputHighlight').checked = false;
  }

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.getElementById('linkInputUrl').focus();
  refreshLucideIcons();
}

function closeLinkEditModal() {
  const modal = document.getElementById('linkEditModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

/* ========================================================
   MODAL DE COMPARTILHAMENTO & QR CODE
   ======================================================== */
function openShareModal() {
  const modal = document.getElementById('shareModal');
  if (!modal) return;

  const shareUrl = getPublicPageUrl();
  const urlInput = document.getElementById('shareUrlInput');
  const qrImg = document.getElementById('qrCodeImage');
  if (urlInput) urlInput.value = shareUrl;

  if (qrImg) {
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(shareUrl)}&margin=10`;
  }

  const textMsg = encodeURIComponent(`Confira meus links e conteúdos em: ${shareUrl}`);
  
  const btnWa = document.getElementById('shareWhatsAppBtn');
  if (btnWa) btnWa.href = `https://api.whatsapp.com/send?text=${textMsg}`;

  const btnTw = document.getElementById('shareTwitterBtn');
  if (btnTw) btnTw.href = `https://twitter.com/intent/tweet?text=${textMsg}`;

  const btnLi = document.getElementById('shareLinkedInBtn');
  if (btnLi) btnLi.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;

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

function copyToClipboard(text, successMsg = 'Link copiado com sucesso!') {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text)
      .then(() => showToast(successMsg, 'success'))
      .catch(() => fallbackCopy(text, successMsg));
  } else {
    fallbackCopy(text, successMsg);
  }
}

function fallbackCopy(text, successMsg) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.opacity = '0';
  document.body.appendChild(textArea);
  textArea.select();
  try {
    document.execCommand('copy');
    showToast(successMsg, 'success');
  } catch (err) {
    showToast('Não foi possível copiar automaticamente.', 'error');
  }
  document.body.removeChild(textArea);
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
  }, 3200);
}

/* ========================================================
   CONFIGURAÇÃO DE EVENTOS GERAIS
   ======================================================== */
function initEventHandlers() {
  const quickThemeBtn = document.getElementById('quickThemeBtn');
  if (quickThemeBtn) quickThemeBtn.addEventListener('click', cycleTheme);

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
  if (btnPreviewPublic) btnPreviewPublic.addEventListener('click', closeAdminModal);

  const copyUrlFooterBtn = document.getElementById('copyUrlFooterBtn');
  if (copyUrlFooterBtn) {
    copyUrlFooterBtn.addEventListener('click', () => {
      copyToClipboard(getPublicPageUrl(), 'Link da página copiado!');
    });
  }

  const closeAdminBtn = document.getElementById('closeAdminBtn');
  if (closeAdminBtn) closeAdminBtn.addEventListener('click', closeAdminModal);

  document.querySelectorAll('.admin-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
    });
  });

  const addNewLinkBtn = document.getElementById('addNewLinkBtn');
  if (addNewLinkBtn) {
    addNewLinkBtn.addEventListener('click', () => openLinkEditModal());
  }

  // Autodetecção e resolução em tempo real de @ ou /
  const linkInputUrl = document.getElementById('linkInputUrl');
  if (linkInputUrl) {
    linkInputUrl.addEventListener('input', () => {
      const url = linkInputUrl.value.trim();

      if (!currentSelectedPlatformKey && typeof detectPlatformFromUrl === 'function') {
        const detected = detectPlatformFromUrl(url);
        if (detected) {
          selectPlatform(detected.key);
        }
      }

      updateResolvedPreview();
    });
  }

  // Preview de ícone personalizado (Emoji, SVG ou URL de GIF/Imagem)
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

  // Upload de Imagem ou GIF como ícone de link
  const linkInputIconFile = document.getElementById('linkInputIconFile');
  if (linkInputIconFile) {
    linkInputIconFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) {
        showToast('O ícone/GIF deve ter no máximo 4MB. Para arquivos maiores, cole a URL.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = function(evt) {
        const base64 = evt.target.result;
        if (linkInputIcon) linkInputIcon.value = base64;
        updateLinkIconMiniPreview(base64);
        document.querySelectorAll('.platform-btn-pick').forEach(b => b.classList.remove('active'));
        showToast('Ícone / GIF carregado!');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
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

  // Submit do formulário de link com normalização automática
  const linkForm = document.getElementById('linkForm');
  if (linkForm) {
    linkForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('editLinkId').value;
      const title = document.getElementById('linkInputTitle').value.trim();
      const rawUrl = document.getElementById('linkInputUrl').value.trim();
      const subtitle = document.getElementById('linkInputSubtitle').value.trim();
      const icon = document.getElementById('linkInputIcon').value.trim();
      const category = document.getElementById('linkInputCategory').value.trim();
      const highlight = document.getElementById('linkInputHighlight').checked;
      const active = document.getElementById('linkInputActive').checked;

      if (!title || !rawUrl) {
        showToast('Preencha os campos obrigatórios.', 'error');
        return;
      }

      const platformForUrl = currentSelectedPlatformKey || (typeof PLATFORM_ICONS !== 'undefined' && PLATFORM_ICONS[icon.toLowerCase()] ? icon.toLowerCase() : null);
      const finalUrl = typeof normalizePlatformInput === 'function'
        ? normalizePlatformInput(platformForUrl, rawUrl)
        : rawUrl;

      if (!appState.links) appState.links = [];

      if (id) {
        const index = appState.links.findIndex(l => l.id === id);
        if (index !== -1) {
          appState.links[index] = {
            ...appState.links[index],
            title,
            url: finalUrl,
            subtitle,
            icon,
            category,
            highlight,
            active
          };
          showToast('Link atualizado com sucesso!');
        }
      } else {
        const newLink = {
          id: 'link-' + Date.now(),
          title,
          url: finalUrl,
          subtitle,
          icon,
          category,
          highlight,
          active,
          clicks: 0
        };
        appState.links.unshift(newLink);
        showToast('Novo link adicionado!');
      }

      saveState();
      closeLinkEditModal();
      renderAdminLinksList();
      renderPublicView();

      const badge = document.getElementById('linksCountBadge');
      if (badge) badge.textContent = appState.links.length;
    });
  }

  // Formulário de Perfil (Live preview ao alterar moldura/mascote + suporte a GIF no avatar)
  const profileForm = document.getElementById('profileForm');
  const inputBio = document.getElementById('inputBio');
  const bioCharCount = document.getElementById('bioCharCount');
  const selectAvatarFrame = document.getElementById('selectAvatarFrame');
  const selectMascotStatus = document.getElementById('selectMascotStatus');

  if (inputBio && bioCharCount) {
    inputBio.addEventListener('input', () => {
      bioCharCount.textContent = inputBio.value.length;
    });
  }

  if (selectAvatarFrame) {
    selectAvatarFrame.addEventListener('change', () => {
      appState.profile.avatarFrame = selectAvatarFrame.value;
      saveState();
      renderPublicView();
    });
  }

  if (selectMascotStatus) {
    selectMascotStatus.addEventListener('change', () => {
      appState.profile.mascotStatus = selectMascotStatus.value;
      saveState();
      renderPublicView();
    });
  }

  const inputAvatarUrl = document.getElementById('inputAvatarUrl');
  const inputName = document.getElementById('inputName');
  if (inputAvatarUrl) {
    inputAvatarUrl.addEventListener('input', () => {
      updateAvatarPreview(inputAvatarUrl.value, inputName ? inputName.value : '');
    });
  }

  const inputAvatarFile = document.getElementById('inputAvatarFile');
  if (inputAvatarFile) {
    inputAvatarFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        if (file.size > 4 * 1024 * 1024) {
          showToast('A imagem/GIF deve ter no máximo 4MB. Para GIFs maiores, use uma URL.', 'error');
          return;
        }
        const reader = new FileReader();
        reader.onload = function(evt) {
          const base64 = evt.target.result;
          if (inputAvatarUrl) inputAvatarUrl.value = base64;
          updateAvatarPreview(base64, inputName ? inputName.value : '');
          showToast('Imagem/GIF carregado! Clique em Salvar Perfil.');
        };
        reader.readAsDataURL(file);
      }
      e.target.value = '';
    });
  }

  if (profileForm) {
    profileForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawHandle = document.getElementById('inputHandle').value.trim();
      const cleanHandle = rawHandle.replace(/^@/, '').toLowerCase();

      appState.profile = {
        name: document.getElementById('inputName').value.trim(),
        handle: cleanHandle,
        bio: document.getElementById('inputBio').value.trim(),
        avatarUrl: document.getElementById('inputAvatarUrl').value.trim(),
        avatarFrame: document.getElementById('selectAvatarFrame').value,
        mascotStatus: document.getElementById('selectMascotStatus').value
      };

      if (saveState()) {
        renderPublicView();
        updateAccountUrlDisplay();
        showToast('Perfil salvo com sucesso!');
      }
    });
  }

  // Temas (em inglês)
  document.querySelectorAll('.theme-card').forEach(card => {
    card.addEventListener('click', () => {
      const themeName = card.dataset.themeName;
      applyTheme(themeName);
      showToast(`Theme: ${THEME_LABELS[themeName] || themeName}`);
    });
  });

  // Formato dos botões
  document.querySelectorAll('.shape-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyButtonShape(btn.dataset.shape);
      showToast('Estilo dos botões alterado!');
    });
  });

  // Wallpaper (Suporta Imagens e GIFs)
  document.querySelectorAll('.wp-preset-card').forEach(card => {
    card.addEventListener('click', () => {
      const wp = card.dataset.wp;
      applyWallpaper(wp, appState.settings.wallpaperBlur, appState.settings.wallpaperOverlay);
      showToast('Plano de fundo atualizado!');
    });
  });

  const inputWallpaperUrl = document.getElementById('inputWallpaperUrl');
  if (inputWallpaperUrl) {
    inputWallpaperUrl.addEventListener('change', () => {
      const url = inputWallpaperUrl.value.trim();
      applyWallpaper(url || 'none', appState.settings.wallpaperBlur, appState.settings.wallpaperOverlay);
      showToast('Wallpaper aplicado!');
    });
  }

  const inputWallpaperFile = document.getElementById('inputWallpaperFile');
  if (inputWallpaperFile) {
    inputWallpaperFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        if (file.size > 6 * 1024 * 1024) {
          showToast('O arquivo/GIF deve ter no máximo 6MB. Para GIFs pesados, cole a URL direta.', 'error');
          return;
        }
        const reader = new FileReader();
        reader.onload = function(evt) {
          const base64 = evt.target.result;
          applyWallpaper(base64, appState.settings.wallpaperBlur, appState.settings.wallpaperOverlay);
          showToast('Wallpaper (Imagem/GIF) aplicado!');
        };
        reader.readAsDataURL(file);
      }
      e.target.value = '';
    });
  }

  const blurSlider = document.getElementById('wallpaperBlurSlider');
  if (blurSlider) {
    blurSlider.addEventListener('input', () => {
      applyWallpaper(appState.settings.wallpaper, blurSlider.value, appState.settings.wallpaperOverlay);
    });
  }

  const overlaySlider = document.getElementById('wallpaperOverlaySlider');
  if (overlaySlider) {
    overlaySlider.addEventListener('input', () => {
      applyWallpaper(appState.settings.wallpaper, appState.settings.wallpaperBlur, overlaySlider.value);
    });
  }

  const btnResetWallpaper = document.getElementById('btnResetWallpaper');
  if (btnResetWallpaper) {
    btnResetWallpaper.addEventListener('click', () => {
      if (inputWallpaperUrl) inputWallpaperUrl.value = '';
      applyWallpaper('none', 0, 40);
      showToast('Fundo restaurado para o padrão do tema.');
    });
  }

  // Aba Meu Link (simplificada)
  const btnCopyAccountUrl = document.getElementById('btnCopyAccountUrl');
  if (btnCopyAccountUrl) {
    btnCopyAccountUrl.addEventListener('click', () => {
      copyToClipboard(getPublicPageUrl(), 'Link da página copiado com sucesso!');
    });
  }

  const btnTestAccountUrl = document.getElementById('btnTestAccountUrl');
  if (btnTestAccountUrl) {
    btnTestAccountUrl.addEventListener('click', () => {
      window.open(getPublicPageUrl(), '_blank');
    });
  }

  const btnOpenQrFromAccount = document.getElementById('btnOpenQrFromAccount');
  if (btnOpenQrFromAccount) {
    btnOpenQrFromAccount.addEventListener('click', openShareModal);
  }

  // Backup & Demo
  const exportDataBtn = document.getElementById('exportDataBtn');
  if (exportDataBtn) exportDataBtn.addEventListener('click', exportBackupJson);

  const importFileInput = document.getElementById('importFileInput');
  if (importFileInput) importFileInput.addEventListener('change', importBackupJson);

  const resetDemoBtn = document.getElementById('resetDemoBtn');
  if (resetDemoBtn) {
    resetDemoBtn.addEventListener('click', () => {
      if (confirm('Deseja carregar a demonstração de exemplo do Aemeath Link?')) {
        appState = JSON.parse(JSON.stringify(DEMO_DATA));
        saveState();
        populateAdminFields();
        renderAdminLinksList();
        renderPublicView();
        showToast('Demonstração carregada!');
      }
    });
  }

  const closeShareModalBtn = document.getElementById('closeShareModalBtn');
  if (closeShareModalBtn) closeShareModalBtn.addEventListener('click', closeShareModal);

  const copyShareUrlBtn = document.getElementById('copyShareUrlBtn');
  if (copyShareUrlBtn) {
    copyShareUrlBtn.addEventListener('click', () => {
      const url = document.getElementById('shareUrlInput').value;
      copyToClipboard(url, 'Link copiado para a área de transferência!');
    });
  }

  // CORREÇÃO DO BUG DE ARRASTAR TEXTO PARA FORA DO MODAL:
  // Só fecha um modal ao clicar no fundo se o mousedown E o click começarem diretamente no backdrop!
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
      }
    }
    modalMouseDownTarget = null;
  });

  // Tecla ESC fecha apenas o modal mais acima por vez
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const linkModal = document.getElementById('linkEditModal');
      const shareModal = document.getElementById('shareModal');
      const adminModal = document.getElementById('adminModal');

      if (linkModal && linkModal.classList.contains('open')) {
        closeLinkEditModal();
      } else if (shareModal && shareModal.classList.contains('open')) {
        closeShareModal();
      } else if (adminModal && adminModal.classList.contains('open')) {
        closeAdminModal();
      }
    }
  });
}

function exportBackupJson() {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(appState, null, 2));
  const downloadAnchor = document.createElement('a');
  const dateStr = new Date().toISOString().split('T')[0];
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `aemeath-link-backup-${dateStr}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  showToast('Arquivo de backup exportado!');
}

function importBackupJson(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const importedData = JSON.parse(evt.target.result);
      if (!importedData || typeof importedData !== 'object') {
        throw new Error('Formato inválido');
      }

      appState = {
        profile: { ...CLEAN_INITIAL_DATA.profile, ...(importedData.profile || {}) },
        settings: { ...CLEAN_INITIAL_DATA.settings, ...(importedData.settings || {}) },
        links: Array.isArray(importedData.links) ? importedData.links : []
      };

      saveState();
      populateAdminFields();
      renderAdminLinksList();
      renderPublicView();

      showToast('Backup importado com sucesso!');
    } catch (err) {
      console.error(err);
      showToast('Erro ao importar arquivo. Verifique se o JSON é válido.', 'error');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
}
