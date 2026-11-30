# 🌳 LinkTree Pro - Hub de Links Moderno e Responsivo

Uma aplicação web completa, fluida e moderna inspirada no Linktree, desenvolvida para centralizar seus links, redes sociais, serviços e conteúdos em um único endereço com alta performance.

---

## ✨ Novidades e Recursos Implementados

### 1. 🚀 Inicialização Direta no Gerenciador (Estado Limpo)
- Ao abrir o site, ele **inicia diretamente na tela de gerenciamento** com tudo limpo e pronto para você preencher seu nome, biografia, redes e links.
- Se quiser visualizar como fica para o público, basta clicar no botão **"Ver Página"** ou acessar com `?view=public` ou `?u=seu-usuario`.
- Disponível um botão **"Carregar Demonstração"** na aba Backup para quem quiser visualizar um modelo completo de exemplo.

### 2. 🎯 Catálogo de SVGs Oficiais de Plataformas & Autodetecção Inteligente
- **Autodetecção por URL:** Ao colar ou digitar um link no campo de URL (ex: `youtube.com/...`, `instagram.com/...`, `wa.me/...`, `github.com/...`, `spotify.com/...`, `tiktok.com/...`), o sistema:
  1. Detecta instantaneamente a plataforma oficial.
  2. Seleciona o **ícone SVG oficial e vetorizado** da rede social.
  3. Sugere automaticamente um título amigável (ex.: *"Meu Canal no YouTube"*).
  4. Exibe um badge visual de confirmação (*"Plataforma detectada: YouTube ✨"*).
- **Seletor de Plataformas:** Grid com mais de 20 plataformas para escolher manualmente com 1 clique:
  - YouTube, Instagram, WhatsApp, TikTok, GitHub, LinkedIn, X (Twitter), Spotify, Twitch, Discord, Telegram, Threads, Medium, Behance, Dribbble, Website, Loja/E-commerce, Calendly/Agendamento, Podcasts e E-mail.
  - Suporte também a emojis personalizados (ex.: ⭐, 🚀, 💼, 📚, 🔥).

### 3. 🖼️ Suporte a Wallpaper & Plano de Fundo Personalizado
Na aba **Temas & Wallpaper**, você pode:
- Escolher entre **Presets de Wallpaper** de alta qualidade (Dark Waves, Cyber Neon, Aurora Cósmica, Floresta Suave).
- Informar qualquer **URL externa de imagem** (Unsplash, Pexels, etc.).
- Fazer **upload direto de imagem do computador** (salvo localmente).
- **Ajustar Desfoque (Blur):** De 0px a 25px para dar foco nos links.
- **Ajustar Contraste / Escurecimento (Overlay):** De 0% a 90% para garantir 100% de legibilidade e acessibilidade dos botões.
- Restaurar a qualquer momento para o fundo original do tema.

### 4. 👤 Sistema de Contas e Link Próprio (`/@usuario`)
A aba **"Conta & Link Único"** já exibe seu link exclusivo (`https://seusite.com/?u=usuario`) e prepara sua aplicação para multi-usuários. Veja abaixo a arquitetura recomendada para levar esse sistema para produção.

---

## 🏗️ Como Implementar o Sistema de Contas na Web (Arquitetura)

Para que qualquer pessoa crie uma conta, personalize sua página e tenha seu próprio endereço na web (ex.: `meuhub.com/@maria` ou `meuhub.com/@joao`), a melhor solução gratuita e moderna é o **Supabase**:

### Opção Recomendada: Supabase (PostgreSQL + Auth Gratuito)
O Supabase oferece banco de dados PostgreSQL com API em tempo real e sistema de autenticação completo sem custo.

#### 1. Estrutura do Banco de Dados (Schema SQL):
```sql
-- 1. Tabela de Perfis de Usuário
create table profiles (
  id uuid references auth.users not null primary key,
  username text unique not null,
  name text,
  bio text,
  avatar_url text,
  verified boolean default false,
  theme text default 'dark-modern',
  wallpaper_url text default 'none',
  wallpaper_blur integer default 0,
  wallpaper_overlay integer default 40,
  button_shape text default 'rounded-pill',
  socials jsonb default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Tabela de Links dos Usuários
create table links (
  id uuid default gen_random_uuid() primary key,
  profile_id uuid references profiles(id) on delete cascade not null,
  title text not null,
  url text not null,
  subtitle text,
  icon text,
  category text,
  highlight boolean default false,
  active boolean default true,
  position integer default 0,
  clicks integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Regras de Segurança (RLS - Row Level Security)
-- Leitura pública: qualquer visitante pode ver o perfil e links ativos pelo username
alter table profiles enable row level security;
alter table links enable row level security;

create policy "Perfis visíveis publicamente" on profiles for select using (true);
create policy "Links ativos visíveis publicamente" on links for select using (active = true);

-- Edição: apenas o dono autenticado pode alterar seus dados
create policy "Usuário edita o próprio perfil" on profiles for all using (auth.uid() = id);
create policy "Usuário edita seus próprios links" on links for all using (auth.uid() = profile_id);
```

#### 2. Como funciona a consulta no Frontend:
Quando um visitante entra em `https://seusite.com/?u=joao` ou `https://seusite.com/@joao`:
```javascript
// Busca dados públicos de 'joao'
const { data: profile } = await supabase
  .from('profiles')
  .select('*')
  .eq('username', 'joao')
  .single();

const { data: links } = await supabase
  .from('links')
  .select('*')
  .eq('profile_id', profile.id)
  .order('position', { ascending: true });
```

---

## 🚀 Como Rodar Localmente

Basta executar o servidor local Python ou abrir diretamente no navegador:
```bash
python -m http.server 8085
```
Acesse no navegador: `http://localhost:8085`

---

## 🌐 Como Publicar Gratuitamente na Web

1. **Vercel:** Conecte o repositório GitHub criado na Vercel e clique em Deploy.
2. **Netlify Drop:** Arraste a pasta para [app.netlify.com/drop](https://app.netlify.com/drop).
3. **GitHub Pages:** Ative nas configurações do repositório no branch `main`.
