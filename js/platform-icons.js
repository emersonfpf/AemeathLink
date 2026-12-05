/**
 * PLATFORM ICONS & SMART URL NORMALIZER
 * Coleção de ícones SVG vetorizados e resolvedor inteligente de links curtos (@usuario, /canal, etc.)
 */

const PLATFORM_ICONS = {
  youtube: {
    name: 'YouTube',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`,
    domains: ['youtube.com', 'youtu.be'],
    baseUrl: 'https://youtube.com/',
    placeholder: '@seucanal, /canal ou link completo',
    defaultTitle: 'Meu Canal no YouTube'
  },
  twitch: {
    name: 'Twitch',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z"/></svg>`,
    domains: ['twitch.tv'],
    baseUrl: 'https://twitch.tv/',
    placeholder: '@seucanal ou /seucanal',
    defaultTitle: 'Transmissões na Twitch'
  },
  instagram: {
    name: 'Instagram',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>`,
    domains: ['instagram.com', 'instagr.am'],
    baseUrl: 'https://instagram.com/',
    placeholder: '@seuperfil ou seuperfil',
    defaultTitle: 'Siga no Instagram'
  },
  twitter: {
    name: 'X (Twitter)',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
    domains: ['x.com', 'twitter.com'],
    baseUrl: 'https://x.com/',
    placeholder: '@seuperfil ou /seuperfil',
    defaultTitle: 'Acompanhe no X'
  },
  tiktok: {
    name: 'TikTok',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>`,
    domains: ['tiktok.com'],
    baseUrl: 'https://tiktok.com/@',
    placeholder: '@seuperfil ou seuperfil',
    defaultTitle: 'Vídeos no TikTok'
  },
  whatsapp: {
    name: 'WhatsApp',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/></svg>`,
    domains: ['wa.me', 'whatsapp.com'],
    baseUrl: 'https://wa.me/',
    placeholder: 'Número com DDD (ex: 11999999999) ou link',
    defaultTitle: 'Fale Comigo no WhatsApp'
  },
  github: {
    name: 'GitHub',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>`,
    domains: ['github.com'],
    baseUrl: 'https://github.com/',
    placeholder: '@usuario ou /usuario',
    defaultTitle: 'Projetos no GitHub'
  },
  discord: {
    name: 'Discord',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>`,
    domains: ['discord.gg', 'discord.com'],
    baseUrl: 'https://discord.gg/',
    placeholder: 'Código de convite ou link completo',
    defaultTitle: 'Servidor no Discord',
    copyTitle: 'Meu Discord',
    copyPlaceholder: 'Ex.: seunick (usuário do Discord)'
  },
  wutheringwaves: {
    name: 'Wuthering Waves',
    svg: `<svg viewBox="-2 -6 74 74" width="22" height="22" fill="currentColor"><path d="M0 .08093v.00338l11.08982.00727c3.51699-.1166 5.20716 2.79578 5.57353 4.40235l9.90266 52.44843h.01155l7.35825-38.00337-2.0385-9.21528h3.77654c2.31395 0 4.56848 1.74369 4.92114 3.55672l8.49393 43.67543 9.63996-50.43308c.37022-2.5275-1.00458-5.85932-3.16312-6.4447l7.6984.00493c3.9103.0026 6.45807 2.36336 6.32673 5.22407.01419 1.61929-10.206 56.09476-10.206 56.09476l-17.49329.01376-4.87663-21.9938-3.55187 21.9629-17.44132-.01169L5.59711 6.52745C4.78426 3.74855 2.09601.17235.00001.07755Z"/></svg>`,
    domains: ['wutheringwaves.kurogames.com', 'kurogames.com', 'wuwatracker.com'],
    baseUrl: 'https://wutheringwaves.kurogames.com/',
    placeholder: 'Link do perfil ou mude para "Copiar ao Clicar" para o UID',
    defaultTitle: 'Wuthering Waves',
    copyTitle: 'UID Wuthering Waves',
    copyPlaceholder: 'Ex.: 701234567 (seu UID no jogo)'
  },
  riot: {
    name: 'Riot Account',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M13.458.86 0 7.093l3.353 12.761 2.552-.313-.701-8.024.838-.373 1.447 8.202 4.361-.535-.775-8.857.83-.37 1.591 9.025 4.412-.542-.849-9.708.84-.374 1.74 9.87L24 17.318V3.5Zm.316 19.356.222 1.256L24 23.14v-4.18l-10.22 1.256Z"/></svg>`,
    domains: ['riotgames.com', 'op.gg', 'tracker.gg', 'u.gg', 'porofessor.gg', 'blitz.gg'],
    baseUrl: 'https://www.riotgames.com/',
    placeholder: 'Link OP.GG / Tracker.gg ou use "Copiar ao Clicar" para Riot ID',
    defaultTitle: 'Riot Account',
    copyTitle: 'Riot ID',
    copyPlaceholder: 'Ex.: SeuNick#BR1'
  },
  telegram: {
    name: 'Telegram',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.832.942z"/></svg>`,
    domains: ['t.me', 'telegram.me'],
    baseUrl: 'https://t.me/',
    placeholder: '@canal ou canal',
    defaultTitle: 'Canal no Telegram'
  },
  spotify: {
    name: 'Spotify',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>`,
    domains: ['spotify.com'],
    baseUrl: 'https://open.spotify.com/',
    placeholder: 'Link da playlist, música ou artista',
    defaultTitle: 'Ouça no Spotify'
  },
  linkedin: {
    name: 'LinkedIn',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>`,
    domains: ['linkedin.com'],
    baseUrl: 'https://linkedin.com/in/',
    placeholder: '@perfil ou in/perfil',
    defaultTitle: 'Conecte-se no LinkedIn'
  },
  website: {
    name: 'Website / Link',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10z"/></svg>`,
    domains: [],
    baseUrl: 'https://',
    placeholder: 'https://seusite.com.br',
    defaultTitle: 'Acesse Meu Site Oficial'
  },
  shop: {
    name: 'Loja / Loja Virtual',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
    domains: ['shopify.com', 'mercadolivre.com', 'shopee.com', 'amazon.com', 'hotmart.com', 'kiwify.com'],
    baseUrl: 'https://',
    placeholder: 'Link da sua loja ou produto',
    defaultTitle: 'Conheça Minha Loja'
  },
  calendar: {
    name: 'Agendamento',
    svg: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    domains: ['calendly.com', 'cal.com'],
    baseUrl: 'https://calendly.com/',
    placeholder: 'usuario ou link do Calendly',
    defaultTitle: 'Agendar Horário / Reunião'
  }
};

/**
 * Detecta a plataforma a partir de uma URL digitada
 */
function detectPlatformFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const lowerUrl = url.toLowerCase().trim();

  for (const [key, platform] of Object.entries(PLATFORM_ICONS)) {
    if (platform.domains && platform.domains.some(domain => lowerUrl.includes(domain))) {
      return { key, ...platform };
    }
  }
  return null;
}

/**
 * NORMALIZADOR INTELIGENTE DE URLS
 * Permite que o usuário digite apenas @usuario, /canal ou número,
 * e converte automaticamente para a URL canônica completa.
 *
 * Ex:
 * YouTube + "@seucanal" -> "https://youtube.com/@seucanal"
 * YouTube + "/c/seucanal" -> "https://youtube.com/c/seucanal"
 * Twitch + "@seucanal" ou "/seucanal" ou "seucanal" -> "https://twitch.tv/seucanal"
 * X + "@usuario" -> "https://x.com/usuario"
 * Instagram + "meunome" -> "https://instagram.com/meunome"
 * WhatsApp + "11999999999" -> "https://wa.me/5511999999999"
 */
function normalizePlatformInput(platformKey, input) {
  if (!input || typeof input !== 'string') return '';
  let str = input.trim();
  if (str === '') return '';

  // Se já for uma URL completa com http ou https, retorna direto
  if (/^https?:\/\//i.test(str)) {
    return str;
  }

  const platform = PLATFORM_ICONS[platformKey ? platformKey.toLowerCase() : ''];

  // Caso específico do YouTube
  if (platformKey === 'youtube') {
    if (str.startsWith('/')) {
      return `https://youtube.com${str}`;
    }
    if (str.startsWith('@')) {
      return `https://youtube.com/${str}`;
    }
    return `https://youtube.com/@${str}`;
  }

  // Caso específico da Twitch
  if (platformKey === 'twitch') {
    const clean = str.replace(/^[@/]/, '');
    return `https://twitch.tv/${clean}`;
  }

  // Caso específico do X / Twitter
  if (platformKey === 'twitter') {
    const clean = str.replace(/^[@/]/, '');
    return `https://x.com/${clean}`;
  }

  // Caso específico do Instagram
  if (platformKey === 'instagram') {
    const clean = str.replace(/^[@/]/, '');
    return `https://instagram.com/${clean}`;
  }

  // Caso específico do TikTok
  if (platformKey === 'tiktok') {
    const clean = str.replace(/^[@/]/, '');
    return `https://tiktok.com/@${clean}`;
  }

  // Caso específico do GitHub
  if (platformKey === 'github') {
    const clean = str.replace(/^[@/]/, '');
    return `https://github.com/${clean}`;
  }

  // Caso específico do WhatsApp
  if (platformKey === 'whatsapp') {
    const digits = str.replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 11 && !digits.startsWith('55')) {
      return `https://wa.me/55${digits}`;
    }
    return `https://wa.me/${digits}`;
  }

  // Caso específico do Telegram
  if (platformKey === 'telegram') {
    const clean = str.replace(/^[@/]/, '');
    return `https://t.me/${clean}`;
  }

  // Caso específico do LinkedIn
  if (platformKey === 'linkedin') {
    const clean = str.replace(/^[@/]/, '').replace(/^in\//, '');
    return `https://linkedin.com/in/${clean}`;
  }

  // Caso específico do Discord
  if (platformKey === 'discord') {
    const clean = str.replace(/^(https?:\/\/)?(discord\.gg\/)/, '');
    return `https://discord.gg/${clean}`;
  }

  // Se tiver baseUrl cadastrado
  if (platform && platform.baseUrl) {
    if (str.startsWith('/')) {
      return `${platform.baseUrl.replace(/\/$/, '')}${str}`;
    }
    if (str.startsWith('@')) {
      return `${platform.baseUrl}${str}`;
    }
    return `${platform.baseUrl}${str}`;
  }

  // Fallback padrão se não for plataforma específica: adiciona https://
  if (str.startsWith('/')) {
    return `https://${str.replace(/^\/+/, '')}`;
  }
  return `https://${str}`;
}

/**
 * CATÁLOGO OFICIAL DE STICKERS ANIMADOS AEMEATH (GIFs em /Aemeath/)
 */
const AEMEATH_STICKERS = [
  { key: 'happy', label: 'Happy', path: '/Aemeath/happy.gif' },
  { key: 'festive', label: 'Festive', path: '/Aemeath/festive.gif' },
  { key: 'love2', label: 'Love', path: '/Aemeath/love2.gif' },
  { key: 'discord', label: 'Discord', path: '/Aemeath/discord.gif' },
  { key: 'keyboard', label: 'Typing', path: '/Aemeath/keyboard.gif' },
  { key: 'notification', label: 'Alert', path: '/Aemeath/notification.gif' },
  { key: 'money', label: 'Money', path: '/Aemeath/money.gif' },
  { key: 'cake', label: 'Cake', path: '/Aemeath/cake.gif' },
  { key: 'score', label: 'Score', path: '/Aemeath/score.gif' },
  { key: 'agree', label: 'Agree', path: '/Aemeath/agree.gif' },
  { key: 'notepad', label: 'Notes', path: '/Aemeath/notepad.gif' },
  { key: 'surprise', label: 'Surprise', path: '/Aemeath/surprise.gif' },
  { key: 'exclamation', label: 'Exclaim', path: '/Aemeath/exclamation.gif' },
  { key: 'doubt', label: 'Doubt', path: '/Aemeath/doubt.gif' },
  { key: 'angry', label: 'Angry', path: '/Aemeath/angry.gif' },
  { key: 'exhausted', label: 'Tired', path: '/Aemeath/exhausted.gif' },
  { key: 'dead', label: 'AFK', path: '/Aemeath/dead.gif' },
  { key: 'love', label: 'Love HD', path: '/Aemeath/love.gif' }
];

