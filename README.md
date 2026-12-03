# ✦ Aemeath Link

<p align="center">
  <img src="Aemeath/happy.gif" alt="Aemeath" width="84" />
  <br />
  <img src="logo/aemeath-wordmark.png" alt="Aemeath Link" width="280" />
</p>

Aplicação web moderna e responsiva para centralização de links com estética **anime / waifu tech**, sistema completo de contas via **Supabase (Auth + PostgreSQL + Storage)**, links públicos exclusivos `/@usuario`, painel lateral em tempo real e galeria integrada de **GIFs animados da Aemeath**.

---

## ✨ Recursos Principais

- **Sistema de Contas Completo (Supabase Auth + PKCE):**
  - Cadastro e login por **E-mail e Senha**, **Google** e **Discord**.
  - **Vinculação de Contas:** conecte Google e Discord na mesma conta (ou vice-versa).
  - **Reset e Alteração de Senha** + **Auto-exclusão de conta** (LGPD).
  - Endereço exclusivo por usuário (`/@usuario`) e tela 404 com opção de reivindicar `@` livre.
- **Mascotes & Stickers Aemeath (GIF):**
  - Galeria com **18 stickers GIF animados** para usar como ícones de links ou mascote no canto do avatar.
  - Upload de **GIFs e imagens** (até 10 MB) para avatar, wallpaper e ícones via **Supabase Storage**.
- **Links Inteligentes (`@` ou `/`):**
  - Escolha a plataforma (YouTube, Twitch, X, Instagram, TikTok, Discord, GitHub, WhatsApp, Spotify, etc.) e digite apenas `@usuario` ou `/canal`.
- **Visual Themes & Painel Lateral em Tempo Real:**
  - `Cyber Starlight` (padrão), `Golden Darkness`, `Pastel Sakura` e `Obsidian Glass`.
  - Wallpaper personalizado com controles de desfoque (*blur*) e escurecimento (*overlay*).
  - **✦ Card Raro** com brilho animado para links em destaque.
- **Segurança Aplicada:**
  - **Row Level Security (RLS)** no PostgreSQL e Storage por pasta do usuário.
  - Proteção contra XSS, injeção de URL (`javascript:` bloqueado), upload de SVG bloqueado e headers HTTP (`HSTS`, `X-Frame-Options`, `Referrer-Policy`).

---

## ⚙️ Configuração do Banco (Supabase)

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. Rode [`supabase/schema.sql`](supabase/schema.sql) e [`supabase/security-upgrade.sql`](supabase/security-upgrade.sql) no **SQL Editor**.
3. Configure `url` e `anonKey` (**Publishable Key**) em [`js/supabase-config.js`](js/supabase-config.js).
4. Em **Authentication ➔ URL Configuration**, adicione a URL da Vercel/domínio e `https://seu-dominio/**` em **Redirect URLs**.

---

## 🚀 Rodar Localmente & Deploy

```bash
python -m http.server 8085
```
Acesse `http://localhost:8085`.

Para hospedar gratuitamente na **Vercel**, basta importar o repositório do GitHub e clicar em **Deploy** (o [`vercel.json`](vercel.json) já configura rotas limpas `/@usuario` e headers de segurança).
