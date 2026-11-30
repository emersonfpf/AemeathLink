# 🌳 LinkTree Pro - Hub de Links Moderno e Responsivo

Uma aplicação web completa, fluida e moderna inspirada no Linktree, desenvolvida para centralizar seus links, redes sociais, serviços e conteúdos em um único endereço com alta performance.

---

## ✨ Recursos e Funcionalidades

### 1. 🎨 Visual & Layout Mobile-First
- **Cartão Centralizado:** Proporção confortável e fluida (largura máxima de `520px` no desktop e `100%` adaptável no celular).
- **Cabeçalho de Perfil Completo:**
  - Foto de perfil personalizável (com suporte a upload local ou link externo).
  - Fallback automático para as **iniciais do nome** quando não houver imagem.
  - Nome de exibição, `@usuario`, bio curta com contador de caracteres e selo opcional de **perfil verificado**.
  - Indicador sutil de status online.
- **Barra de Redes Sociais Rápidas:** Acesso rápido ao Instagram, WhatsApp, LinkedIn, GitHub, YouTube, X (Twitter), TikTok e E-mail.
- **5 Temas Visuais Prontos com 1 Clique:**
  1. 🌙 **Escuro Moderno** (Slate/Zinc, detalhes ciano/indigo e glassmorphism).
  2. ☀️ **Claro Minimalista** (Visual editorial limpo, alto contraste).
  3. 🌅 **Gradiente Vibrante** (Sunset cósmico, rosa, violeta e âmbar).
  4. ⚡ **Neon Cyberpunk** (Fundo profundo com contornos esmeralda fluorescentes).
  5. 🌸 **Pastel & Elegância** (Tons lavanda e champanhe sofisticados).
- **Formatos de Botão Customizáveis:** Arredondado total (pílula), cantos suaves médios ou quadrado moderno.
- **Link em Destaque Especial (⭐):** Efeito visual de brilho pulsante (*shimmer pulse*) e badge exclusivo para atrair mais cliques para seu produto ou link principal.
- **Contador de Cliques:** Registra e exibe no painel a quantidade de acessos a cada link.

### 2. ⚙️ Gerenciamento Completo de Links & Perfil (Painel Integrado)
- **Sem necessidade de editar código:** Basta clicar no botão **"Editar Página"** no topo da tela para abrir o painel administrativo.
- **Ações disponíveis:**
  - ➕ **Adicionar novo link:** com título, URL, subtítulo/descrição, ícone/emoji e categoria.
  - ✏️ **Editar qualquer link:** atualize textos e URLs a qualquer momento.
  - ↕️ **Reordenar links:** arraste e solte (*drag & drop*) ou use os botões de subir/descer (perfeito para celulares).
  - 👁️ **Ativar/Desativar links:** oculte links temporariamente sem precisar apagá-los.
  - 🗑️ **Excluir links:** com confirmação de segurança.
- **Compartilhamento & QR Code:**
  - Botão de copiar URL com feedback imediato (*Toast notification*).
  - Modal com **QR Code gerado automaticamente** para exibir em apresentações ou escanear via celular.
  - Compartilhamento rápido com 1 clique para WhatsApp, Telegram, LinkedIn e Twitter.
- **Persistência Automática:** Todas as alterações ficam salvas no `localStorage` do seu navegador.
- **Backup & Restauração:** Exporte seus dados em arquivo `.json` ou importe para restaurar em outro dispositivo.

---

## 🚀 Como Rodar Localmente

### Opção 1: Abrir direto no navegador (Mais rápido)
Basta dar dois cliques no arquivo `index.html` ou arrastá-lo para dentro de qualquer navegador (Chrome, Edge, Firefox, Safari).

### Opção 2: Com um servidor local leve (Recomendado)
Se tiver Python instalado, abra o terminal nesta pasta e execute:
```bash
python -m http.server 8085
```
Em seguida, acesse no navegador: `http://localhost:8085`

---

## 🛠️ Como Adicionar ou Modificar seus Dados

### Método 1: Pela própria interface (Recomendado para o dia a dia)
1. Abra a página e clique no botão **"Editar Página"** no canto superior direito.
2. Na aba **Links**, adicione, edite ou reorganize seus links.
3. Na aba **Perfil**, informe seu nome, bio e faça upload da sua foto.
4. Na aba **Redes**, insira os links das suas contas sociais.
5. Na aba **Temas & Estilo**, escolha o tema e o formato dos botões.
6. Na aba **Backup & Dados**, você pode baixar uma cópia de segurança em `.json` clicando em **"Exportar Backup"**.

### Método 2: Definindo valores padrão no código (Para subir já pronto)
Se você quer que a página já carregue seus dados automaticamente para qualquer visitante na internet:
1. Abra o arquivo `js/app.js`.
2. Logo no topo, localize o objeto `DEFAULT_DATA`.
3. Altere os valores de `profile`, `socials` e `links` com os seus dados reais.
4. Salve o arquivo. Ao subir para a web, qualquer pessoa que acessar verá suas informações pré-configuradas!

---

## 🌐 Como Publicar Gratuitamente na Web

Você pode publicar este projeto em menos de 2 minutos sem pagar nada. Escolha a plataforma de sua preferência:

### Opção A: Vercel (Recomendadíssimo - Rápido e com HTTPS grátis)
1. Crie uma conta gratuita em [vercel.com](https://vercel.com).
2. Se você usa GitHub:
   - Crie um repositório no seu GitHub e suba os arquivos desta pasta.
   - No painel da Vercel, clique em **"Add New Project"** e selecione o repositório.
   - Clique em **"Deploy"** (nenhuma configuração de build é necessária).
3. Pronto! Você receberá um link como `seu-linktree.vercel.app` e pode vincular seu domínio próprio se desejar.

### Opção B: GitHub Pages
1. Crie um novo repositório no GitHub (ex: `meus-links` ou `seunome.github.io`).
2. Suba todos os arquivos desta pasta para o branch `main`.
3. No repositório, acesse **Settings** > **Pages** (no menu lateral esquerdo).
4. Em **Build and deployment**:
   - **Source:** selecione `Deploy from a branch`.
   - **Branch:** selecione `main` e a pasta `/ (root)`.
   - Clique em **Save**.
5. Em cerca de 1 minuto, sua página estará no ar no endereço `https://seunome.github.io/meus-links`.

### Opção C: Netlify Drop (Arrastar e Soltar - Sem precisar de Git!)
1. Acesse [app.netlify.com/drop](https://app.netlify.com/drop) (faça login ou crie uma conta gratuita).
2. Arraste a pasta inteira `c:\DADOS\Projetos\LinkTree` para dentro da área pontilhada na página da Netlify.
3. O deploy ocorre em 10 segundos e você já recebe o link ativo para compartilhar!

---

## 📁 Estrutura de Arquivos

```text
LinkTree/
├── index.html         # Estrutura semântica e acessível (Mobile-first)
├── css/
│   └── style.css      # Sistema de design, temas, variáveis e animações
├── js/
│   └── app.js         # Estado reativo, drag-and-drop, localStorage e backup
├── assets/            # Imagens, ícones ou recursos locais adicionais
├── vercel.json        # Configuração opcional de cabeçalhos e rotas para Vercel
├── .gitignore         # Arquivos ignorados pelo Git
└── README.md          # Documentação completa
```

---

## 💡 Dicas de Personalização
- **Emojis nos botões:** Você pode digitar qualquer emoji no campo de ícone do link (ex: 🚀, 📚, 💼, 🎥, 🛍️) ou utilizar nomes de ícones do Lucide (ex: `globe`, `code`, `star`, `mail`).
- **Foto de perfil leve:** Se optar por upload local de imagem, o sistema converte para Base64 para salvar no seu navegador. Para melhor desempenho na web, prefira imagens quadradas de até 500x500px.
