/**
 * LINKTREE CLONE PRO - APLICAÇÃO PRINCIPAL
 * Gerenciamento de links, temas, wallpapers, perfil, plataformas e sincronização LocalStorage.
 */

// Chave do LocalStorage
const STORAGE_KEY = 'linktree_pro_data_v2';
const PROFILES_STORAGE_KEY = 'linktree_pro_all_profiles_v2';

// 1. DADOS INICIAIS LIMPOS (Inicia sem nada preenchido conforme solicitado)
const CLEAN_INITIAL_DATA = {
  profile: {
    name: '',
    handle: '',
    bio: '',
    avatarUrl: '',
    verified: false
  },
  socials: {
    instagram: '',
    whatsapp: '',
    github: '',
    linkedin: '',
    youtube: '',
    twitter: '',
    tiktok: '',
    email: ''
  },
  settings: {
    theme: 'dark-modern',
    buttonShape: 'rounded-pill',
    wallpaper: 'none',
    wallpaperBlur: 0,
    wallpaperOverlay: 40
  },
  links: []
};

// 2. DADOS DE DEMONSTRAÇÃO (Opcional, para carregar pelo botão "Carregar Demonstração")
const DEMO_DATA = {
  profile: {
    name: 'Emerson Silva',
    handle: 'emersonsilva',
    bio: 'Desenvolvedor Full Stack & Criador de Conteúdo. Transformando café em soluções digitais elegantes 🚀',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
    verified: true
  },
  socials: {
    instagram: 'https://instagram.com',
    whatsapp: 'https://wa.me/5511999999999',
    github: 'https://github.com',
    linkedin: 'https://linkedin.com',
    youtube: 'https://youtube.com',
    twitter: 'https://x.com',
    tiktok: '',
    email: 'contato@emerson.dev'
  },
  settings: {
    theme: 'dark-modern',
    buttonShape: 'rounded-pill',
    wallpaper: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
    wallpaperBlur: 4,
    wallpaperOverlay: 45
  },
  links: [
    {
      id: 'demo-1',
      title: '⭐ Curso Full Stack Moderno (30% OFF)',
      subtitle: 'Domine React, Node.js e Arquitetura Web de ponta',
      url: 'https://youtube.com',
      icon: 'youtube',
      category: 'Destaques',
      highlight: true,
      active: true,
      clicks: 184
    },
    {
      id: 'demo-2',
      title: 'Meu Portfólio & Cases no GitHub',
      subtitle: 'Confira projetos reais e soluções em produção',
      url: 'https://github.com',
      icon: 'github',
      category: 'Projetos',
      highlight: false,
      active: true,
      clicks: 92
    },
    {
      id: 'demo-3',
      title: 'Falar Comigo no WhatsApp',
      subtitle: 'Tire dúvidas ou solicite um orçamento rápido',
      url: 'https://wa.me/5511999999999',
      icon: 'whatsapp',
      category: 'Contato',
      highlight: false,
      active: true,
      clicks: 215
    },
    {
      id: 'demo-4',
      title: 'Agendar Consultoria / Mentoria 1-on-1',
      subtitle: 'Sessão individual para acelerar seus objetivos',
      url: 'https://calendly.com',
      icon: 'calendar',
      category: 'Serviços',
      highlight: false,
      active: true,
      clicks: 45
    }
  ]
};

// Estado Global da Aplicação
let appState = loadState();

/**
 * Carrega o estado do LocalStorage ou inicia com dados limpos
 */
function loadState() {
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const requestedUser = urlParams.get('u');

    // Se houver parâmetro de usuário na URL (ex: ?u=emersonsilva), carrega daquele perfil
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
        socials: { ...CLEAN_INITIAL_DATA.socials, ...(parsed.socials || {}) },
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
 * Salva o estado atual no LocalStorage
 */
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));

    // Salva também no mapa de múltiplos perfis por username (se o handle estiver preenchido)
    if (appState.profile && appState.profile.handle) {
      const handle = appState.profile.handle.replace(/^@/, '').toLowerCase().trim();
      if (handle) {
        const allProfiles = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '{}');
        allProfiles[handle] = JSON.parse(JSON.stringify(appState));
        localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(allProfiles));
        updateSavedProfilesDropdown();
      }
    }
  } catch (err) {
    console.error('Erro ao salvar no LocalStorage:', err);
    showToast('Aviso: Armazenamento local pode estar cheio.', 'error');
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
  updateSavedProfilesDropdown();
  refreshLucideIcons();

  // "Ao Abrir, já inicie na tela de gerenciar, sem nada preenchido"
  // Apenas não abre no gerenciar se a URL pedir explicitamente a visão pública (?view=public ou se tiver ?u=...)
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
  const { profile, socials, links } = appState;

  // 1. Perfil
  const profileNameEl = document.getElementById('profileName');
  const profileHandleEl = document.getElementById('profileHandle');
  const profileBioEl = document.getElementById('profileBio');
  const verifiedBadgeEl = document.getElementById('verifiedBadge');
  const profileAvatarEl = document.getElementById('profileAvatar');
  const avatarFallbackEl = document.getElementById('avatarFallback');
  const currentAccountLabel = document.getElementById('currentAccountLabel');

  const displayName = profile.name && profile.name.trim() !== '' ? profile.name : 'Seu Nome Aqui';
  const displayHandle = profile.handle && profile.handle.trim() !== '' ? `@${profile.handle.replace(/^@/, '')}` : '@seulink';
  const displayBio = profile.bio && profile.bio.trim() !== '' ? profile.bio : 'Clique em "Painel de Gerenciar" para adicionar sua bio e links!';

  if (profileNameEl) profileNameEl.textContent = displayName;
  if (profileHandleEl) profileHandleEl.textContent = displayHandle;
  if (profileBioEl) profileBioEl.textContent = displayBio;
  if (currentAccountLabel) currentAccountLabel.textContent = profile.handle ? `@${profile.handle.replace(/^@/, '')}` : 'Minha Conta';

  if (verifiedBadgeEl) {
    verifiedBadgeEl.style.display = profile.verified ? 'inline-flex' : 'none';
  }

  // Avatar e Fallback de Iniciais
  const initials = getInitials(profile.name || 'Tree Bio');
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

  // 2. Redes Sociais
  renderSocialLinks(socials);

  // 3. Links
  renderLinksList(links);
}

/**
 * Gera iniciais do nome para o fallback do avatar
 */
function getInitials(name) {
  if (!name || name.trim() === '') return 'TB';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Renderiza a barra de ícones de redes sociais
 */
function renderSocialLinks(socials) {
  const container = document.getElementById('socialLinksBar');
  if (!container) return;
  container.innerHTML = '';

  const socialConfig = [
    { key: 'instagram', icon: 'instagram', title: 'Instagram' },
    { key: 'whatsapp', icon: 'phone', title: 'WhatsApp', isPhone: true },
    { key: 'github', icon: 'github', title: 'GitHub' },
    { key: 'linkedin', icon: 'linkedin', title: 'LinkedIn' },
    { key: 'youtube', icon: 'youtube', title: 'YouTube' },
    { key: 'twitter', icon: 'twitter', title: 'X / Twitter' },
    { key: 'tiktok', icon: 'music', title: 'TikTok' },
    { key: 'email', icon: 'mail', title: 'E-mail', isEmail: true }
  ];

  let hasAnySocial = false;

  socialConfig.forEach(item => {
    let val = socials[item.key];
    if (val && val.trim() !== '') {
      hasAnySocial = true;
      val = val.trim();
      let href = val;
      if (item.isEmail && !val.startsWith('mailto:')) {
        href = `mailto:${val}`;
      } else if (item.isPhone && !val.startsWith('http') && !val.startsWith('https')) {
        const cleanNumber = val.replace(/\D/g, '');
        href = `https://wa.me/${cleanNumber}`;
      }

      const link = document.createElement('a');
      link.className = 'social-icon-pill';
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.title = item.title;
      link.setAttribute('aria-label', item.title);
      link.innerHTML = `<i data-lucide="${item.icon}"></i>`;
      container.appendChild(link);
    }
  });

  container.style.display = hasAnySocial ? 'flex' : 'none';
  refreshLucideIcons();
}

/**
 * Renderiza os links públicos com suporte a categorias e destaque
 */
function renderLinksList(links) {
  const container = document.getElementById('linksList');
  const emptyState = document.getElementById('emptyLinksState');
  if (!container) return;
  container.innerHTML = '';

  // Filtra apenas links ativos para o visitante
  const activeLinks = (links || []).filter(l => l.active !== false);

  if (activeLinks.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    return;
  }
  if (emptyState) emptyState.style.display = 'none';

  let currentCategory = null;

  activeLinks.forEach(link => {
    // Insere título de categoria se existir e for diferente da anterior
    if (link.category && link.category.trim() !== '' && link.category !== currentCategory) {
      currentCategory = link.category.trim();
      const catHeader = document.createElement('div');
      catHeader.className = 'category-header';
      catHeader.textContent = currentCategory;
      container.appendChild(catHeader);
    }

    const card = document.createElement('a');
    card.className = `link-card ${link.highlight ? 'highlighted' : ''}`;
    card.href = formatUrl(link.url);
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    card.dataset.id = link.id;

    // Contador de cliques ao clicar no link
    card.addEventListener('click', () => {
      registerLinkClick(link.id);
    });

    // Ícone SVG ou Emoji
    const iconHtml = formatIconHtml(link.icon);

    card.innerHTML = `
      ${link.highlight ? '<span class="highlight-badge">⭐ Destaque</span>' : ''}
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
 * Registra clique no link
 */
function registerLinkClick(linkId) {
  const item = (appState.links || []).find(l => l.id === linkId);
  if (item) {
    item.clicks = (item.clicks || 0) + 1;
    saveState();
  }
}

/**
 * Garante que a URL comece com protocolo válido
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
 * Formata o ícone com suporte a SVG das Plataformas, Emojis ou Lucide Icons
 */
function formatIconHtml(icon) {
  if (!icon || icon.trim() === '') {
    return '<i data-lucide="link"></i>';
  }
  icon = icon.trim();

  // 1. Verifica se é um ícone de plataforma SVG oficial
  if (typeof PLATFORM_ICONS !== 'undefined' && PLATFORM_ICONS[icon.toLowerCase()]) {
    return PLATFORM_ICONS[icon.toLowerCase()].svg;
  }

  // 2. Verifica se é emoji
  if (/\p{Extended_Pictographic}/u.test(icon) || icon.length <= 2) {
    return `<span class="emoji-icon">${icon}</span>`;
  }

  // 3. Fallback para ícone Lucide
  return `<i data-lucide="${escapeHtml(icon.toLowerCase())}"></i>`;
}

/**
 * Prevenção de XSS simples
 */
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
   TEMAS E WALLPAPER PERSONALIZADO
   ======================================================== */
const AVAILABLE_THEMES = ['dark-modern', 'light-minimal', 'vibrant-gradient', 'neon-cyber', 'pastel-luxury'];

function applyTheme(themeName) {
  if (!AVAILABLE_THEMES.includes(themeName)) {
    themeName = 'dark-modern';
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

/**
 * Aplica Wallpaper / Imagem de Plano de Fundo com Blur e Overlay
 */
function applyWallpaper(wallpaperUrl, blur = 0, overlay = 40) {
  const layer = document.getElementById('wallpaperLayer');
  const overlayEl = document.getElementById('wallpaperOverlay');
  const defaultBlobs = document.getElementById('defaultBlobs');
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
  if (inputWpUrl && wallpaperUrl && wallpaperUrl !== 'none') inputWpUrl.value = wallpaperUrl;

  // Atualiza classe ativa nos presets de wallpaper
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
    if (defaultBlobs) defaultBlobs.style.opacity = '0.2';
  } else {
    if (layer) {
      layer.style.backgroundImage = 'none';
      layer.classList.remove('active');
    }
    if (overlayEl) {
      overlayEl.classList.remove('active');
    }
    if (defaultBlobs) defaultBlobs.style.opacity = '1';
  }
}

function cycleTheme() {
  const currentIndex = AVAILABLE_THEMES.indexOf(appState.settings.theme);
  const nextIndex = (currentIndex + 1) % AVAILABLE_THEMES.length;
  const nextTheme = AVAILABLE_THEMES[nextIndex];
  applyTheme(nextTheme);
  
  const themeLabels = {
    'dark-modern': 'Escuro Moderno',
    'light-minimal': 'Claro Minimalista',
    'vibrant-gradient': 'Gradiente Vibrante',
    'neon-cyber': 'Neon Cyberpunk',
    'pastel-luxury': 'Pastel & Elegância'
  };
  showToast(`Tema alterado para: ${themeLabels[nextTheme] || nextTheme}`);
}

/* ========================================================
   SELETOR DE SVGS DE PLATAFORMAS & AUTODETECÇÃO
   ======================================================== */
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

  const platform = PLATFORM_ICONS[platformKey];
  const iconInput = document.getElementById('linkInputIcon');
  const titleInput = document.getElementById('linkInputTitle');
  const detectBadge = document.getElementById('platformDetectBadge');
  const detectBadgeIcon = document.getElementById('detectBadgeIcon');
  const detectBadgeText = document.getElementById('detectBadgeText');

  if (iconInput) iconInput.value = platformKey;

  // Sugere título caso o campo esteja vazio
  if (titleInput && (!titleInput.value || titleInput.value.trim() === '')) {
    titleInput.value = platform.defaultTitle;
  }

  // Atualiza botões ativos no picker
  document.querySelectorAll('.platform-btn-pick').forEach(b => {
    b.classList.toggle('active', b.dataset.platformKey === platformKey);
  });

  // Exibe badge de confirmação
  if (detectBadge) {
    detectBadge.style.display = 'flex';
    if (detectBadgeIcon) detectBadgeIcon.innerHTML = platform.svg;
    if (detectBadgeText) detectBadgeText.textContent = `Plataforma selecionada: ${platform.name}`;
  }
}

/* ========================================================
   MODAL DE ADMINISTRAÇÃO E ABAS
   ======================================================== */
function openAdminModal(defaultTab = 'tab-links') {
  const modal = document.getElementById('adminModal');
  if (!modal) return;

  switchTab(defaultTab);
  populateAdminFields();
  renderAdminLinksList();

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  refreshLucideIcons();
}

function closeAdminModal() {
  const modal = document.getElementById('adminModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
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

/**
 * Preenche os formulários do painel de administração com os dados do appState
 */
function populateAdminFields() {
  const { profile, socials, links, settings } = appState;

  // Badge contagem de links
  const linksCountBadge = document.getElementById('linksCountBadge');
  if (linksCountBadge) linksCountBadge.textContent = (links || []).length;

  // Perfil
  const inputName = document.getElementById('inputName');
  const inputHandle = document.getElementById('inputHandle');
  const inputBio = document.getElementById('inputBio');
  const inputAvatarUrl = document.getElementById('inputAvatarUrl');
  const inputVerified = document.getElementById('inputVerified');
  const bioCharCount = document.getElementById('bioCharCount');

  if (inputName) inputName.value = profile.name || '';
  if (inputHandle) inputHandle.value = (profile.handle || '').replace(/^@/, '');
  if (inputBio) {
    inputBio.value = profile.bio || '';
    if (bioCharCount) bioCharCount.textContent = (profile.bio || '').length;
  }
  if (inputAvatarUrl) inputAvatarUrl.value = profile.avatarUrl || '';
  if (inputVerified) inputVerified.checked = !!profile.verified;

  updateAvatarPreview(profile.avatarUrl, profile.name);

  // Redes Sociais
  for (const [key, val] of Object.entries(socials || {})) {
    const input = document.getElementById(`social${capitalize(key)}`);
    if (input) input.value = val || '';
  }

  // Temas e Wallpaper
  applyTheme(settings.theme);
  applyButtonShape(settings.buttonShape);
  applyWallpaper(settings.wallpaper, settings.wallpaperBlur, settings.wallpaperOverlay);

  // Conta & URL
  updateAccountUrlDisplay();
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function updateAvatarPreview(url, name) {
  const img = document.getElementById('avatarPreviewImg');
  const fallback = document.getElementById('avatarPreviewFallback');
  if (!img || !fallback) return;

  fallback.textContent = getInitials(name || 'Bio');
  if (url && url.trim() !== '') {
    img.src = url;
    img.style.display = 'block';
    fallback.style.display = 'none';
  } else {
    img.style.display = 'none';
    fallback.style.display = 'flex';
  }
}

/**
 * Atualiza o display da URL de link único
 */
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

/**
 * Atualiza dropdown de perfis salvos neste navegador
 */
function updateSavedProfilesDropdown() {
  const select = document.getElementById('selectSavedProfiles');
  if (!select) return;

  const currentHandle = appState.profile && appState.profile.handle ? appState.profile.handle.replace(/^@/, '').toLowerCase() : '';
  const allProfiles = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '{}');

  select.innerHTML = '';
  const currentOpt = document.createElement('option');
  currentOpt.value = 'current';
  currentOpt.textContent = `Perfil Ativo (${currentHandle ? '@' + currentHandle : 'Sem @usuário'})`;
  select.appendChild(currentOpt);

  for (const handle of Object.keys(allProfiles)) {
    if (handle !== currentHandle) {
      const opt = document.createElement('option');
      opt.value = handle;
      opt.textContent = `@${handle}`;
      select.appendChild(opt);
    }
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
            ${link.highlight ? '<span class="badge-featured">Destaque</span>' : ''}
          </div>
          <span class="admin-link-url">${escapeHtml(link.url)} • ${link.clicks || 0} cliques</span>
        </div>
      </div>
      <div class="admin-link-actions">
        <!-- Reordenar com setas -->
        <button class="btn-ctrl btn-move-up" title="Mover para cima" ${index === 0 ? 'disabled style="opacity:0.3;cursor:not-allowed;"' : ''}>
          <i data-lucide="arrow-up"></i>
        </button>
        <button class="btn-ctrl btn-move-down" title="Mover para baixo" ${index === links.length - 1 ? 'disabled style="opacity:0.3;cursor:not-allowed;"' : ''}>
          <i data-lucide="arrow-down"></i>
        </button>
        
        <!-- Ativar / Desativar -->
        <label class="switch-control" title="${link.active ? 'Link visível (clique para ocultar)' : 'Link oculto (clique para ativar)'}">
          <input type="checkbox" class="toggle-active-checkbox" ${link.active ? 'checked' : ''}>
          <span class="slider"></span>
        </label>

        <!-- Editar -->
        <button class="btn-ctrl btn-edit" title="Editar link">
          <i data-lucide="edit-3"></i>
        </button>

        <!-- Excluir -->
        <button class="btn-ctrl btn-danger btn-delete" title="Excluir link">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `;

    // Eventos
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

    // HTML5 Drag and Drop
    item.addEventListener('dragstart', handleDragStart);
    item.addEventListener('dragover', handleDragOver);
    item.addEventListener('drop', handleDrop);
    item.addEventListener('dragend', handleDragEnd);

    container.appendChild(item);
  });

  refreshLucideIcons();
}

// Drag & Drop Handlers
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
  if (!modal || !form) return;

  form.reset();
  if (detectBadge) detectBadge.style.display = 'none';

  // Limpa botões ativos de plataforma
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

    // Destaca botão da plataforma se corresponder
    if (link.icon) {
      document.querySelectorAll('.platform-btn-pick').forEach(b => {
        if (b.dataset.platformKey === link.icon.toLowerCase()) {
          b.classList.add('active');
        }
      });
    }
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

  const handle = appState.profile && appState.profile.handle ? appState.profile.handle.replace(/^@/, '') : '';
  let shareUrl = window.location.origin + window.location.pathname;
  if (handle) {
    shareUrl += `?u=${encodeURIComponent(handle)}`;
  }

  const urlInput = document.getElementById('shareUrlInput');
  const qrImg = document.getElementById('qrCodeImage');
  if (urlInput) urlInput.value = shareUrl;

  // Gera o QR Code utilizando a API pública do QR Server
  if (qrImg) {
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(shareUrl)}&margin=10`;
  }

  // Prepara botões de redes sociais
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

/**
 * Copia texto para a área de transferência com feedback
 */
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

/**
 * Notificações Toast
 */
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
  // 1. Barra de Ações do Topo
  const quickThemeBtn = document.getElementById('quickThemeBtn');
  if (quickThemeBtn) quickThemeBtn.addEventListener('click', cycleTheme);

  const sharePageBtn = document.getElementById('sharePageBtn');
  if (sharePageBtn) sharePageBtn.addEventListener('click', openShareModal);

  const openAdminBtn = document.getElementById('openAdminBtn');
  if (openAdminBtn) openAdminBtn.addEventListener('click', () => openAdminModal());

  // Botão "Ver Página" dentro do header do Admin Modal
  const btnPreviewPublic = document.getElementById('btnPreviewPublic');
  if (btnPreviewPublic) btnPreviewPublic.addEventListener('click', closeAdminModal);

  // 2. Botão de Copiar URL no Rodapé
  const copyUrlFooterBtn = document.getElementById('copyUrlFooterBtn');
  if (copyUrlFooterBtn) {
    copyUrlFooterBtn.addEventListener('click', () => {
      const handle = appState.profile && appState.profile.handle ? appState.profile.handle.replace(/^@/, '') : '';
      const url = handle ? `${window.location.origin}${window.location.pathname}?u=${encodeURIComponent(handle)}` : window.location.href;
      copyToClipboard(url, 'Link da sua página copiado!');
    });
  }

  // 3. Modal Admin: Fechar & Abas
  const closeAdminBtn = document.getElementById('closeAdminBtn');
  if (closeAdminBtn) closeAdminBtn.addEventListener('click', closeAdminModal);

  document.querySelectorAll('.admin-tabs .tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
    });
  });

  // 4. Modal Admin: Novo Link
  const addNewLinkBtn = document.getElementById('addNewLinkBtn');
  if (addNewLinkBtn) {
    addNewLinkBtn.addEventListener('click', () => openLinkEditModal());
  }

  // 5. Modal de Edição de Link: Autodetecção Inteligente de URLs de Plataformas
  const linkInputUrl = document.getElementById('linkInputUrl');
  if (linkInputUrl) {
    linkInputUrl.addEventListener('input', () => {
      const url = linkInputUrl.value.trim();
      if (typeof detectPlatformFromUrl === 'function') {
        const detected = detectPlatformFromUrl(url);
        const detectBadge = document.getElementById('platformDetectBadge');
        const detectBadgeIcon = document.getElementById('detectBadgeIcon');
        const detectBadgeText = document.getElementById('detectBadgeText');
        const iconInput = document.getElementById('linkInputIcon');
        const titleInput = document.getElementById('linkInputTitle');

        if (detected) {
          if (detectBadge) detectBadge.style.display = 'flex';
          if (detectBadgeIcon) detectBadgeIcon.innerHTML = detected.svg;
          if (detectBadgeText) detectBadgeText.textContent = `Plataforma detectada: ${detected.name} ✨`;
          if (iconInput) iconInput.value = detected.key;

          // Sugere título se estiver vazio
          if (titleInput && (!titleInput.value || titleInput.value.trim() === '')) {
            titleInput.value = detected.defaultTitle;
          }

          // Ativa o botão no picker
          document.querySelectorAll('.platform-btn-pick').forEach(b => {
            b.classList.toggle('active', b.dataset.platformKey === detected.key);
          });
        }
      }
    });
  }

  const closeLinkModalBtn = document.getElementById('closeLinkModalBtn');
  if (closeLinkModalBtn) closeLinkModalBtn.addEventListener('click', closeLinkEditModal);

  const cancelLinkModalBtn = document.getElementById('cancelLinkModalBtn');
  if (cancelLinkModalBtn) cancelLinkModalBtn.addEventListener('click', closeLinkEditModal);

  // Atalhos de Emoji no Form de Link
  document.querySelectorAll('.preset-emoji').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById('linkInputIcon');
      if (input) input.value = btn.dataset.emoji;
      document.querySelectorAll('.platform-btn-pick').forEach(b => b.classList.remove('active'));
    });
  });

  // Submit do formulário de link
  const linkForm = document.getElementById('linkForm');
  if (linkForm) {
    linkForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('editLinkId').value;
      const title = document.getElementById('linkInputTitle').value.trim();
      const url = document.getElementById('linkInputUrl').value.trim();
      const subtitle = document.getElementById('linkInputSubtitle').value.trim();
      const icon = document.getElementById('linkInputIcon').value.trim();
      const category = document.getElementById('linkInputCategory').value.trim();
      const highlight = document.getElementById('linkInputHighlight').checked;
      const active = document.getElementById('linkInputActive').checked;

      if (!title || !url) {
        showToast('Preencha os campos obrigatórios.', 'error');
        return;
      }

      if (!appState.links) appState.links = [];

      if (id) {
        // Atualizar existente
        const index = appState.links.findIndex(l => l.id === id);
        if (index !== -1) {
          appState.links[index] = {
            ...appState.links[index],
            title,
            url,
            subtitle,
            icon,
            category,
            highlight,
            active
          };
          showToast('Link atualizado com sucesso!');
        }
      } else {
        // Criar novo link
        const newLink = {
          id: 'link-' + Date.now(),
          title,
          url,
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

  // 6. Formulário de Perfil
  const profileForm = document.getElementById('profileForm');
  const inputBio = document.getElementById('inputBio');
  const bioCharCount = document.getElementById('bioCharCount');

  if (inputBio && bioCharCount) {
    inputBio.addEventListener('input', () => {
      bioCharCount.textContent = inputBio.value.length;
    });
  }

  const inputAvatarUrl = document.getElementById('inputAvatarUrl');
  const inputName = document.getElementById('inputName');
  if (inputAvatarUrl) {
    inputAvatarUrl.addEventListener('input', () => {
      updateAvatarPreview(inputAvatarUrl.value, inputName ? inputName.value : '');
    });
  }

  // Upload local de foto de perfil
  const inputAvatarFile = document.getElementById('inputAvatarFile');
  if (inputAvatarFile) {
    inputAvatarFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        if (file.size > 2 * 1024 * 1024) {
          showToast('A imagem deve ter no máximo 2MB.', 'error');
          return;
        }
        const reader = new FileReader();
        reader.onload = function(evt) {
          const base64 = evt.target.result;
          if (inputAvatarUrl) inputAvatarUrl.value = base64;
          updateAvatarPreview(base64, inputName ? inputName.value : '');
          showToast('Imagem carregada! Clique em Salvar Perfil.');
        };
        reader.readAsDataURL(file);
      }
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
        verified: document.getElementById('inputVerified').checked
      };

      saveState();
      renderPublicView();
      updateAccountUrlDisplay();
      showToast('Perfil salvo com sucesso!');
    });
  }

  // 7. Formulário de Redes Sociais
  const socialsForm = document.getElementById('socialsForm');
  if (socialsForm) {
    socialsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      appState.socials = {
        instagram: document.getElementById('socialInstagram').value.trim(),
        whatsapp: document.getElementById('socialWhatsApp').value.trim(),
        linkedin: document.getElementById('socialLinkedIn').value.trim(),
        github: document.getElementById('socialGitHub').value.trim(),
        youtube: document.getElementById('socialYouTube').value.trim(),
        twitter: document.getElementById('socialTwitter').value.trim(),
        tiktok: document.getElementById('socialTikTok').value.trim(),
        email: document.getElementById('socialEmail').value.trim()
      };
      saveState();
      renderPublicView();
      showToast('Redes sociais atualizadas!');
    });
  }

  // 8. Seletor de Temas
  document.querySelectorAll('.theme-card').forEach(card => {
    card.addEventListener('click', () => {
      const themeName = card.dataset.themeName;
      applyTheme(themeName);
      showToast('Tema de cores aplicado!');
    });
  });

  // Seletor de Formato dos Botões
  document.querySelectorAll('.shape-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      applyButtonShape(btn.dataset.shape);
      showToast('Estilo dos botões alterado!');
    });
  });

  // 9. Wallpaper: Presets, Upload, URL e Sliders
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
      applyWallpaper(url, appState.settings.wallpaperBlur, appState.settings.wallpaperOverlay);
      showToast('Wallpaper aplicado!');
    });
  }

  const inputWallpaperFile = document.getElementById('inputWallpaperFile');
  if (inputWallpaperFile) {
    inputWallpaperFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        if (file.size > 3 * 1024 * 1024) {
          showToast('A imagem deve ter no máximo 3MB.', 'error');
          return;
        }
        const reader = new FileReader();
        reader.onload = function(evt) {
          const base64 = evt.target.result;
          applyWallpaper(base64, appState.settings.wallpaperBlur, appState.settings.wallpaperOverlay);
          showToast('Wallpaper do computador carregado com sucesso!');
        };
        reader.readAsDataURL(file);
      }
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

  // 10. Conta & Link Único
  const btnCopyAccountUrl = document.getElementById('btnCopyAccountUrl');
  if (btnCopyAccountUrl) {
    btnCopyAccountUrl.addEventListener('click', () => {
      const handle = appState.profile && appState.profile.handle ? appState.profile.handle.replace(/^@/, '') : 'seulink';
      const link = `${window.location.origin}${window.location.pathname}?u=${encodeURIComponent(handle)}`;
      copyToClipboard(link, 'Link público exclusivo copiado com sucesso!');
    });
  }

  const btnTestAccountUrl = document.getElementById('btnTestAccountUrl');
  if (btnTestAccountUrl) {
    btnTestAccountUrl.addEventListener('click', () => {
      const handle = appState.profile && appState.profile.handle ? appState.profile.handle.replace(/^@/, '') : 'seulink';
      const link = `${window.location.origin}${window.location.pathname}?u=${encodeURIComponent(handle)}`;
      window.open(link, '_blank');
    });
  }

  const selectSavedProfiles = document.getElementById('selectSavedProfiles');
  if (selectSavedProfiles) {
    selectSavedProfiles.addEventListener('change', () => {
      const chosen = selectSavedProfiles.value;
      if (chosen && chosen !== 'current') {
        const allProfiles = JSON.parse(localStorage.getItem(PROFILES_STORAGE_KEY) || '{}');
        if (allProfiles[chosen]) {
          appState = JSON.parse(JSON.stringify(allProfiles[chosen]));
          saveState();
          populateAdminFields();
          renderAdminLinksList();
          renderPublicView();
          showToast(`Perfil @${chosen} carregado com sucesso!`);
        }
      }
    });
  }

  const btnCreateNewProfile = document.getElementById('btnCreateNewProfile');
  if (btnCreateNewProfile) {
    btnCreateNewProfile.addEventListener('click', () => {
      const newHandle = prompt('Digite o @nome do novo usuário (ex: meuoutroprojeto):');
      if (newHandle && newHandle.trim() !== '') {
        const cleanH = newHandle.replace(/^@/, '').toLowerCase().trim();
        appState = JSON.parse(JSON.stringify(CLEAN_INITIAL_DATA));
        appState.profile.handle = cleanH;
        appState.profile.name = cleanH;
        saveState();
        populateAdminFields();
        renderAdminLinksList();
        renderPublicView();
        showToast(`Novo perfil @${cleanH} criado e pronto para editar!`);
      }
    });
  }

  // 11. Backup & Demonstração
  const exportDataBtn = document.getElementById('exportDataBtn');
  if (exportDataBtn) exportDataBtn.addEventListener('click', exportBackupJson);

  const importFileInput = document.getElementById('importFileInput');
  if (importFileInput) importFileInput.addEventListener('change', importBackupJson);

  const resetDemoBtn = document.getElementById('resetDemoBtn');
  if (resetDemoBtn) {
    resetDemoBtn.addEventListener('click', () => {
      if (confirm('Deseja carregar a demonstração com exemplos pré-configurados de links, redes e foto?')) {
        appState = JSON.parse(JSON.stringify(DEMO_DATA));
        saveState();
        populateAdminFields();
        renderAdminLinksList();
        renderPublicView();
        showToast('Demonstração carregada com sucesso!');
      }
    });
  }

  // 12. Modal de Compartilhar
  const closeShareModalBtn = document.getElementById('closeShareModalBtn');
  if (closeShareModalBtn) closeShareModalBtn.addEventListener('click', closeShareModal);

  const copyShareUrlBtn = document.getElementById('copyShareUrlBtn');
  if (copyShareUrlBtn) {
    copyShareUrlBtn.addEventListener('click', () => {
      const url = document.getElementById('shareUrlInput').value;
      copyToClipboard(url, 'Link copiado para a área de transferência!');
    });
  }

  // Fechar modais ao clicar no backdrop escuro
  window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-backdrop')) {
      e.target.classList.remove('open');
      e.target.setAttribute('aria-hidden', 'true');
      renderPublicView();
    }
  });

  // Fechar ao pressionar ESC
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.open').forEach(m => {
        m.classList.remove('open');
        m.setAttribute('aria-hidden', 'true');
      });
      renderPublicView();
    }
  });
}

/**
 * Exporta os dados do appState como arquivo JSON
 */
function exportBackupJson() {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(appState, null, 2));
  const downloadAnchor = document.createElement('a');
  const dateStr = new Date().toISOString().split('T')[0];
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `linktree-backup-${dateStr}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  showToast('Arquivo de backup exportado!');
}

/**
 * Importa dados de um arquivo JSON
 */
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
        socials: { ...CLEAN_INITIAL_DATA.socials, ...(importedData.socials || {}) },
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
