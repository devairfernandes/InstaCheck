<div align="center">

# InstaCheck

[![Release](https://img.shields.io/github/v/release/devairfernandes/InstaCheck?style=for-the-badge&color=38bdf8&label=Release)](https://github.com/devairfernandes/InstaCheck/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge)](./LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-818cf8?style=for-the-badge)](./extension)

**Extensão Chrome/Edge (1 clique) e script local para descobrir quem não te segue de volta no Instagram, detectar novos unfollows e gerenciar fãs — 100% no seu navegador, sem senha e sem servidores externos.**

</div>

---

## ✨ Recursos (v1.1.0)

- **Não te seguem de volta:** cruza sua lista de *Seguindo* com *Seguidores* usando sua sessão já aberta no navegador.
- **Detector de Novos Unfollows:** salva um snapshot local no `localStorage` a cada checagem e mostra exatamente quem deixou de te seguir desde a última vez.
- **Aba Fãs:** exibe quem te segue e você ainda não segue de volta.
- **Whitelist (`Ignorar`):** oculte marcas, famosos ou amigos que você quer manter na lista mesmo que não sigam de volta.
- **Exportação CSV & Busca Instantânea:** filtre por `@usuario` ou nome e baixe a lista em `.csv`.
- **Segurança em 1º lugar:** faz pausas aleatórias (`950ms–1650ms`) entre páginas, pausa automática em `429` e **não** dispara *unfollow* em massa automatizado (você abre o perfil e decide manualmente).

---

## 🚀 Instalação da Extensão (Chrome / Edge / Brave)

1. Baixe ou clone este repositório:
   ```bash
   git clone https://github.com/devairfernandes/InstaCheck.git
   ```
2. No navegador, abra `chrome://extensions` (ou `edge://extensions`).
3. Ative o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** (*Load unpacked*) e selecione a pasta `InstaCheck/extension`.
5. Abra [instagram.com](https://www.instagram.com) logado na sua conta e clique no ícone do **InstaCheck → Analisar Agora**.

*(Opcional: quem preferir rodar sem instalar a extensão pode colar o arquivo [`ig_unfollowers_console.js`](./ig_unfollowers_console.js) direto no Console `F12` do navegador.)*

---

## 📄 Licença

Distribuído sob a licença **MIT**. Veja [`LICENSE`](./LICENSE).

---

## Apoie o projeto ☕

Se o **InstaCheck** te ajudou ou economizou tempo, considere apoiar a evolução contínua do projeto via **PIX**:

<p align="left">
  <img src="./assets/pix-qr.png" alt="QR Code PIX — contato@sentineldns.net" width="210" />
</p>

- **Chave PIX (e-mail):** `contato@sentineldns.net`
- **Favorecido:** Devair Fernandes

**PIX Copia e Cola:**

```text
00020126660014br.gov.bcb.pix0123contato@sentineldns.net0217Apoio Open Source5204000053039865802BR5916DEVAIR FERNANDES6006BRASIL62070503***6304E6AC
```
