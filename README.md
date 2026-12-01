# ✦ Aemeath Link

Aplicação web completa para centralização de links com estética anime / waifu tech minimalista, sistema de contas com **Supabase (Auth + PostgreSQL + Storage)**, links exclusivos `/@usuario`, painel lateral em tempo real e suporte a GIFs.

---

## ✨ Recursos Principais

- **Sistema de Contas & Link Exclusivo:**
  - Tela inicial (`/`) com **Entrar / Criar Conta** (E-mail e Senha + **Google** e **Discord**).
  - Cada usuário escolhe seu `@usuario` único e recebe uma página pública em `/@usuario` (ou `?u=usuario` localmente).
  - Segurança completa via **Row Level Security (RLS)**: visitantes leem páginas públicas, apenas o dono autenticado edita seus dados.
- **Upload na Nuvem (Suporte a GIFs até 10MB):**
  - Envie avatares, wallpapers e ícones de links (PNG, JPG, WebP e **GIFs animados**) direto para o **Supabase Storage**.
- **Painel Lateral em Tempo Real:** O editor fica acoplado no canto direito da tela para acompanhar todas as mudanças ao vivo.
- **Links Inteligentes (`@` ou `/`):** Escolha a plataforma (YouTube, Twitch, X, Instagram, TikTok, GitHub, Discord, WhatsApp, etc.) e digite apenas `@usuario` ou `/canal`.
- **Visual Themes:** `Golden Darkness`, `Cyber Starlight`, `Pastel Sakura` e `Obsidian Glass`.
- **Card Raro (Destaque):** Cartão de link com brilho animado e badge `✦ CARD RARO`.

---

## ⚙️ Como Configurar o Banco de Dados e Contas (Supabase — Grátis)

### 1. Criar o projeto no Supabase
1. Acesse [supabase.com](https://supabase.com) e crie um novo projeto gratuito.
2. No menu lateral, clique em **SQL Editor** ➔ **New Query**.
3. Abra o arquivo [`supabase/schema.sql`](supabase/schema.sql), copie todo o conteúdo, cole no SQL Editor e clique em **Run**.
   - Isso cria automaticamente as tabelas `profiles` e `links`, as regras de segurança (RLS), o contador de cliques seguro, o trigger de criação automática de perfil e o bucket público `media` (10MB por arquivo para GIFs e imagens).

### 2. Conectar o site ao seu projeto Supabase
1. No painel do Supabase, vá em **Project Settings** ➔ **API**.
2. Copie a **Project URL** e a chave **anon / public**.
3. Abra o arquivo [`js/supabase-config.js`](js/supabase-config.js) e cole ambos nos campos `url` e `anonKey`.

### 3. Configurar URLs e Login Social (Google / Discord)
No Supabase, vá em **Authentication** ➔ **URL Configuration**:
- **Site URL:** coloque a URL do seu site publicado (ex: `https://aemeath-link.vercel.app`) ou `http://localhost:8085` para testes locais.
- **Redirect URLs:** adicione `http://localhost:8085/**` e `https://seu-dominio.vercel.app/**`.

Para ativar **Google** e **Discord**:
- Vá em **Authentication** ➔ **Providers** ➔ ative **Google** e/ou **Discord** e cole o `Client ID` e `Client Secret` gerados no Google Cloud Console / Discord Developer Portal (usando a Callback URL fornecida pelo próprio Supabase).

*(Dica: Se quiser que novos cadastros por e-mail entrem imediatamente sem aguardar confirmação por e-mail durante testes, desative "Confirm email" em Authentication ➔ Providers ➔ Email.)*

---

## 🚀 Rodar Localmente e Publicar na Web

### Localmente
```bash
python -m http.server 8085
```
Acesse: `http://localhost:8085`

### Publicação Gratuita (com rotas limpas `/@usuario`)
- **Vercel:** Conecte o repositório do GitHub e clique em **Deploy**. O arquivo `vercel.json` já faz o rewrite automático de `/@usuario` para a aplicação sem quebrar CSS/JS.
- **Netlify:** Suba o repositório ou arraste a pasta em [app.netlify.com/drop](https://app.netlify.com/drop). O arquivo `_redirects` já habilita as rotas `/@usuario`.
