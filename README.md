# ✦ Konekta / YumeHub - Waifu Tech Link & Creator Hub

Uma aplicação web completa, moderna e responsiva inspirada no Linktree, com estética inspirada em anime moderno e waifu tech minimalista. Centralize seus links, redes sociais, lives e conteúdos com alta performance e identidade visual única.

---

## 🌸 Identidade Visual & Waifu Tech

### 1. ✦ Cabeçalho de Perfil Estilizado
- **Moldura do Avatar Alternável:**
  - ✦ **Ouro Estelar (Black & Gold):** Borda cósmica com brilho metálico dourado.
  - ⚡ **Cyber Holograma (Neon):** Gradiente rotativo ciano e magenta estilo assistente virtual.
  - 🌸 **Pétalas de Sakura (Pastel):** Tons delicados de flor de cerejeira.
  - ⚪ **Minimalista Clean:** Borda discreta de alta precisão.
- **Mascote / Badge de Status no Avatar:**
  - Badge flutuante estilizado no canto inferior do avatar (ex: `🌸 Online`, `🎮 Ao Vivo`, `✦ Holo-AI`, `⚡ Criando`, `💤 AFK`).
- **Marca Customizável no Topo:** Edite facilmente o nome da sua plataforma (ex: **Konekta**, **YumeHub** ou o nome da sua marca/VTuber).

### 2. 🎴 Cartões de Link & "Card Raro" (SSR)
- **Efeito Card Raro / Destaque:** Estilo gacha colecionável com brilho holográfico animado, borda policromática e badge especial `✦ CARD RARO`.
- **Efeito Hover Suave:** Micro-elevação, reflexo de luz e acentuação da cor do tema.

### 3. 🎨 3 Temas Principais Prontos
1. 🌙 **Noite Dourada (Black & Gold):** Fundo escuro fosco sofisticado com detalhes em dourado metálico e brilho de estelar.
2. 🌌 **Cyber Neon / Estelar (Waifu Tech):** Tons profundos azulados e violeta com brilho suave estilo assistente virtual (ciano e magenta).
3. 🌸 **Claro Minimalista / Pastel (Sakura):** Fundo marfim limpo com toques suaves de flor de cerejeira e tipografia nítida.
- **Suporte a Wallpaper:** Presets estéticos ou upload de foto do computador, com sliders de **Desfoque (Blur)** e **Escurecimento (Overlay)** para garantir leitura perfeita dos botões.

---

## ⚡ Entrada Inteligente de Links: Apenas `@` ou `/`

Você não precisa digitar `https://youtube.com/...` ou `https://twitch.tv/...` manualmente:
- **YouTube:** Digite apenas `@seucanal` ou `/c/seucanal` -> o sistema normaliza automaticamente para `https://youtube.com/@seucanal`.
- **Twitch:** Digite apenas `@seucanal` ou `/seucanal` ou `seucanal` -> converte para `https://twitch.tv/seucanal`.
- **X (Twitter):** Digite `@usuario` ou `usuario` -> converte para `https://x.com/usuario`.
- **Instagram:** Digite `@usuario` -> converte para `https://instagram.com/usuario`.
- **TikTok:** Digite `@usuario` -> converte para `https://tiktok.com/@usuario`.
- **GitHub:** Digite `@usuario` ou `usuario` -> converte para `https://github.com/usuario`.
- **WhatsApp:** Digite o número com DDD (ex: `11999999999`) -> converte para `https://wa.me/5511999999999`.
- **Preview em Tempo Real:** Conforme você digita, a tela mostra o link canônico final gerado.

---

## 🛠️ Como Gerenciar seus Dados

1. **Pelo Painel Integrado:**
   - Ao abrir a página pela primeira vez, ela já inicia diretamente no **Painel de Gerenciamento**.
   - Adicione seus links, escolha sua moldura, seu mascote e selecione seu tema favorito.
   - Suas alterações são salvas automaticamente no `localStorage` do navegador.
2. **Exportar & Importar Backup:**
   - Na aba **Backup & Dados**, baixe o arquivo `.json` para manter seus dados salvos em segurança ou restaurá-los em outro dispositivo.
3. **Carregar Demonstração:**
   - Se quiser visualizar um exemplo temático pronto com links da Twitch, YouTube e Discord, clique em **"Carregar Demonstração"**.

---

## 🌐 Como Publicar Gratuitamente na Web

Este projeto não possui dependências pesadas e roda 100% no navegador (HTML5, CSS3, JavaScript puro). Você pode publicá-lo de graça em menos de 2 minutos:

### 1. Vercel (Recomendado)
1. Crie uma conta em [vercel.com](https://vercel.com).
2. Suba este projeto para um repositório no seu GitHub.
3. Importe o repositório na Vercel e clique em **Deploy**. Sua página terá SSL gratuito e endereço `seu-link.vercel.app`.

### 2. GitHub Pages
1. Crie um repositório no GitHub e envie o código:
   ```bash
   git add .
   git commit -m "feat: Konekta Waifu Tech Link Hub"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
   git push -u origin main
   ```
2. No GitHub, vá em **Settings** > **Pages** > em Branch selecione `main` e `/ (root)` > **Save**.

### 3. Netlify Drop (Sem Git)
1. Acesse [app.netlify.com/drop](https://app.netlify.com/drop).
2. Arraste a pasta inteira `c:\DADOS\Projetos\LinkTree` para a tela do navegador. O site entra no ar imediatamente com link público gratuito!
