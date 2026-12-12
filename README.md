<div align="center">
  <img src="Aemeath/happy.gif" alt="Aemeath" width="88" />
  <br />
  <img src="logo/aemeath-wordmark.png" alt="Aemeath Link" width="300" />

  <p>
    <strong>Hub moderno de links com estética anime / waifu tech, suporte a GIFs animados e edição em tempo real.</strong>
  </p>

  <p>
    <a href="https://aemeath-link.vercel.app"><strong>Acessar Plataforma Online »</strong></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white" alt="HTML5" />
    <img src="https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white" alt="CSS3" />
    <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript" />
    <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel" />
  </p>
</div>

---

## Sobre o Projeto

O **Aemeath Link** é uma aplicação web de página de links (*link-in-bio*) desenvolvida em **HTML5, CSS3 e JavaScript puro** integrada ao **Supabase** (Auth, PostgreSQL e Storage). Cada usuário possui um endereço público exclusivo (`aemeath-link.vercel.app/usuario`) com personalização ao vivo em painel lateral, temas visuais e galeria de stickers GIF da Aemeath.

---

## Funcionalidades

### Personalização & Interface
- **Painel Lateral em Tempo Real:** edite links, avatar, bio, tema e wallpaper acompanhando a prévia instantaneamente ao lado.
- **5 Temas Visuais:** `Cyber Starlight` *(padrão)*, `Golden Darkness`, `Pastel Sakura`, `Obsidian Glass` e `Cyberpunk`.
- **Wallpaper & Mídia Animada:** suporte a imagens e GIFs (URL ou upload de até 10 MB via Supabase Storage) com ajustes de desfoque (*blur*) e escurecimento (*overlay*).
- **Galeria Aemeath (18 GIFs):** stickers animados para usar como ícones de links ou badge de status no avatar, além de 4 molduras exclusivas de avatar.
- **Card Raro (`✦`):** destaque especial com borda luminosa animada, além de 3 estilos de botão (*Pílula*, *Cantos Suaves* e *Tech Quadrado*).

### Links & Compartilhamento
- **Resolução Inteligente (`@` e `/`):** escolha a plataforma (YouTube, Twitch, X, Instagram, TikTok, Discord, GitHub, WhatsApp, Telegram, Spotify, LinkedIn, etc.) e digite apenas `@usuario` ou `/canal`.
- **Organização Completa:** reordenação por *drag-and-drop* ou setas, categorias personalizadas, ativação/ocultação rápida e contador de cliques.
- **Compartilhamento Rápido:** modal com QR Code gerado automaticamente, cópia do link público e botões diretos para WhatsApp, X, LinkedIn e Telegram.

### Contas & Segurança
- **Autenticação OAuth (PKCE):** entrada e criação de conta com **Google**, **Discord**, **Twitch** e **GitHub**, além de vinculação de múltiplas contas no mesmo perfil.
- **Gerenciamento de Conta:** validação de nome de usuário único em tempo real, vinculação/desvinculação de provedores OAuth e exclusão permanente de conta.
- **Proteção de Dados:** políticas de **Row Level Security (RLS)** no banco e Storage por usuário, sanitização contra XSS e injeção de protocolos (`javascript:`, `data:image/svg+xml`) e headers de segurança HTTP configurados na Vercel (`HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`).

---

## Tecnologias Utilizadas

| Camada | Tecnologia |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 (Custom Properties & Responsive Layout), Vanilla JavaScript |
| **Ícones & Tipografia** | Lucide Icons, SVGs vetoriais de plataformas, Plus Jakarta Sans, Orbitron & Inter |
| **Backend & Banco** | Supabase (PostgreSQL + RLS + RPCs) |
| **Autenticação & Storage** | Supabase Auth (Google, Discord, Twitch e GitHub OAuth) e Supabase Storage |
| **Hospedagem** | Vercel (SPA Rewrites & Security Headers) |

---

## Estrutura do Projeto

```text
AemeathLink/
├── index.html                  # Estrutura da aplicação (Auth, Perfil Público, 404 e Painel)
├── vercel.json                 # Rewrites SPA (/usuario) e headers de segurança HTTP
├── css/
│   └── style.css               # Temas, responsividade, animações e componentes
├── js/
│   ├── app.js                  # Estado, roteamento, renderização e eventos da UI
│   ├── auth-db.js              # Integração com Supabase Auth, PostgreSQL e Storage
│   ├── platform-icons.js       # SVGs de plataformas, normalizador de URLs e stickers Aemeath
│   └── supabase-config.js      # Inicialização do cliente Supabase (PKCE)
├── supabase/
│   ├── schema.sql              # Schema consolidado (tabelas, triggers, RLS, RPCs e bucket)
│   ├── security-upgrade.sql    # Hardening de constraints, limites e bloqueio de SVG
│   ├── v2-features-upgrade.sql # Efeitos, mídia em destaque, copiar ao clicar e expiração
│   ├── v3-carousel-upgrade.sql # Modo carrossel 3D por link
│   ├── v4-default-cyber-font.sql
│   ├── v5-security-hardening.sql
│   ├── v6-rls-storage-hardening.sql
│   ├── v7-username-cooldown-and-auth-display.sql
│   ├── v8-featured-media-layout.sql # Posição e modo compacto da mídia em destaque
│   ├── v9-expired-links-rls.sql     # Bloqueio de leitura pública de links expirados via RLS
│   ├── v10-analytics-anti-spam.sql  # Proteção anti-spam e deduplicação em cliques/visitas
│   └── v11-analytics-privacy-hardening.sql # Throttle privado de cliques e bloqueio de escrita direta em profile_visits
├── Aemeath/                    # 18 GIFs animados da mascote Aemeath
└── logo/                       # Wordmark oficial e banner OpenGraph (og:image)
```

---

## Como Rodar Localmente

1. **Clone o repositório:**
   ```bash
   git clone https://github.com/emersonfpf/AemeathLink.git
   cd AemeathLink
   ```

2. **Configure o Supabase (para usar sua própria instância):**
   - Em uma instalação nova, execute `supabase/schema.sql`, `supabase/security-upgrade.sql` e as migrations incrementais (`v2` a `v11`) no **SQL Editor** do seu projeto Supabase (`schema.sql` já traz as colunas, throttle privado e policies consolidadas; todas as migrations são idempotentes).
   - Informe sua `Project URL` e `Publishable Key` em `js/supabase-config.js` *(nunca exponha a Secret Key no frontend)*.
   - Em **Authentication → URL Configuration**, adicione `http://localhost:8085/**` nas *Redirect URLs*.

3. **Inicie um servidor estático local:**
   ```bash
   python -m http.server 8085
   ```
   Acesse `http://localhost:8085` no navegador.

---

<div align="center">
  Desenvolvido por <a href="https://github.com/emersonfpf"><strong>emersonfpf</strong></a> • <a href="https://aemeath-link.vercel.app">aemeath-link.vercel.app</a>
</div>
