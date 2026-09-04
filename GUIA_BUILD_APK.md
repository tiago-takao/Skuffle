# Guia de Geração do APK e Deploy Cloudflare - Skuffle 🛹

Este guia explica como testar localmente, gerar o **APK Android nativo** para instalação direta no celular e como fazer o deploy na **Cloudflare**.

---

## 📱 1. Como Gerar o APK Android

O Skuffle utiliza o **Capacitor 6** para empacotar o aplicativo diretamente em código nativo Android.

### Opção A: Usando o Android Studio (Recomendado)

1. Certifique-se de ter o [Android Studio](https://developer.android.com/studio) instalado no seu computador.
2. No terminal da pasta do projeto, execute o comando de build e sincronização:
   ```bash
   npm run cap:build
   ```
3. Abra o projeto nativo no Android Studio:
   ```bash
   npx cap open android
   ```
4. No Android Studio:
   - Aguarde o Gradle sincronizar os arquivos.
   - Vá no menu superior em **Build** > **Build Bundle(s) / APK(s)** > **Build APK(s)**.
   - Ao finalizar, o Android Studio mostrará uma notificação com o botão **locate** para pegar o arquivo `.apk` pronto!
   - Para publicar na **Google Play Store**, vá em **Build** > **Generate Signed Bundle / APK** e selecione **Android App Bundle (.aab)**.

---

### Opção B: Gerar APK via Linha de Comando (Gradle CLI)

Se você já tiver o JDK (Java 17 ou 21) e o Android SDK configurados no PATH:

1. Gere o build de produção:
   ```bash
   npm run cap:build
   ```
2. Entre na pasta `android` e compile o APK em modo Debug:
   ```bash
   cd android
   .\gradlew.bat assembleDebug
   ```
3. O arquivo APK gerado estará em:
   `android/app/build/outputs/apk/debug/app-debug.apk`

Você pode transferir este arquivo diretamente para o seu smartphone Android (via USB, WhatsApp, Google Drive, etc.) e instalá-lo!

---

## ☁️ 2. Deploy no Cloudflare

O projeto já possui o arquivo `wrangler.toml` configurado e o bundle estático otimizado em `dist/`.

### Como fazer o deploy no Cloudflare Pages:

1. Instale o Wrangler se ainda não o tiver:
   ```bash
   npm install -g wrangler
   ```
2. Faça login na sua conta da Cloudflare:
   ```bash
   wrangler login
   ```
3. Execute o build e envie para o Cloudflare Pages:
   ```bash
   npm run build
   npx wrangler pages deploy dist --project-name=skuffle
   ```
4. Se você tiver o domínio customizado `skuffle.com.br` no Cloudflare, basta vinculá-lo na aba **Custom domains** do seu projeto Pages no painel do Cloudflare!

---

## 🎮 3. Funcionalidades Prontas no App

- **🎲 Modo Clássico (Sorteador / Randomizer):**
  - 338 manobras autênticas distribuídas nas 6 categorias (*Iniciante, Amador 1, 2, 3, Profissional e Insano*).
  - Filtro por categorias e seletor de base (*Todas, Regular, Fakie, Nollie, Switch*).
  - Animação precisa de roleta com feedback tátil/vibração.
  - Histórico de sorteios da sessão.

- **🏆 Game of Skate (Solo & Versus Local):**
  - **Solo Challenge:** Placar S-K-A-T-E com letras animadas, botão de acertou/errou, regra oficial de **2ª Chance na letra T** e telas de vitória/game over com estatísticas de acerto.
  - **Versus Local (2 a 4 Jogadores):** Disputa presencial (Pass & Play) com nomes customizados, alternância de turnos (ataque/defesa), letras individuais e eliminação até o campeão.

- **📖 Lista Completa de Manobras (338 Manobras):**
  - Pesquisa instantânea por nome.
  - Filtros por categoria e base.
  - Marcação de manobras favoritas.

- **🛹 Jornada do Skatista (Skater Journey):**
  - Perfil do skatista com base (*Regular/Goofy*), nível e apelido.
  - Checklist de manobras dominadas vs. em aprendizado vs. metas.
  - Registro de vídeo / links para cada manobra.
  - Persistência offline-first local (pronta para sincronização com Cloudflare R2 e D1).

- **💚 Suporte & Doação Pix:**
  - Chave Pix oficial `tiagocsk8@gmail.com` com botão de cópia com um clique.

---

## 🛠️ 4. Comandos Úteis do Projeto

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia o servidor local de desenvolvimento web |
| `npm run build` | Compila o TypeScript e gera o bundle de produção em `dist/` |
| `npm run cap:build` | Compila o app e sincroniza com a pasta nativa Android |
| `npx cap open android` | Abre o projeto nativo no Android Studio |
