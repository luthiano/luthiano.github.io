# luthiano.com

Vitrine pessoal de projetos open-source e utilitários baseados em dados públicos e telemetria esportiva privada, hospedada em **GitHub Pages** (`https://luthiano.com`).

## Estrutura

- `index.html` e `styles.css`: página inicial estática, responsiva, acessível (com widget oficial VLibras) e sem dependências de build.
- `sobre/index.html`: página `luthiano.com/sobre` com informações públicas sobre trajetória, princípios e perfis públicos.
- `js/coruja-interativa.js`: animação em SVG puro da coruja (olhar acompanhando o cursor, piscadas e modo cochilo, com suporte a `prefers-reduced-motion`).
- `js/onca-interativa.js`: versão interativa em SVG da logomarca da onça-pintada do **Free FIT Viewer** (olhos acompanhando o cursor, piscadas orgânicas e modo cochilo após 7 segundos de inatividade, com suporte a `prefers-reduced-motion`).
- `js/playground-tre-ce.js`: simulador interativo 100% client-side da extensão **Legislação Compilada do TRE-CE**, com consulta ao vivo à API pública do TRE-CE e fallback offline.
- `js/esporte-interativo.js`: pipeline interativo do ecossistema esportivo, simulador de evento do **fit2cal** e controles ao vivo + telemetria acumulada + auditoria do contrato de privacidade para o `<workout-heatmap>`.
- `js/analytics-consent.js`: controle estritamente *opt-in* (Consent Mode v2) do Google Analytics 4 sem recursos de publicidade, com banner discreto, revogação de cookies e eventos anônimos de conversão.
- `assets/favicon.svg`: marca vetorial da vitrine.
- `assets/coruja-legislacao-tre-ce.svg`: ícone da extensão **Legislação Compilada do TRE-CE**.
- `assets/free-fit-viewer-icon.png`: ícone do aplicativo **Free FIT Viewer**.

## Projetos em destaque

- **Legislação Compilada do TRE-CE (v1.0.0):** [Instalar no Google Chrome](https://chromewebstore.google.com/detail/legisla%C3%A7%C3%A3o-compilada-do-t/cdngcapoapafkcgjkplkpmkcknggokke) · [Instalar no Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/legisla%C3%A7%C3%A3o-compilada-do-t/ifnodcofkhncanfjpakdjijhpcacdifl) · [Código-fonte no GitHub](https://github.com/luthiano/tre-ce-legislacao-compilada-linker)
- **Free FIT Viewer:** [Instalar no Google Workspace Marketplace](https://workspace.google.com/marketplace/app/free_fit_viewer/372977403655) · [Abrir aplicativo web](https://luthiano.com/free-fit-viewer/) · [Código-fonte no GitHub](https://github.com/luthiano/free-fit-viewer)
- **fit2cal:** [Guia de instalação](https://github.com/luthiano/fit2cal#como-instalar-e-usar-5-minutos) · [Código-fonte no GitHub](https://github.com/luthiano/fit2cal)
- **workout-heatmap:** [Demonstração ao vivo com dados reais](https://luthiano.com/#heatmap-live) · [Configurador](https://luthiano.com/workout-heatmap/) · [Código-fonte no GitHub](https://github.com/luthiano/workout-heatmap)

## Aviso

Projetos pessoais independentes, sem vínculo institucional com o TRE-CE e sem afiliação ou endosso das marcas citadas.

O formato `.FIT` (*Flexible and Interoperable Data Transfer*) é tecnologia proprietária da Garmin International, Inc. Garmin® e ANT+® são marcas registradas da Garmin Ltd. ou de suas subsidiárias; Amazfit® e Zepp® são marcas registradas da Zepp Health Corporation; COROS® é marca registrada da COROS Wearables, Inc.; Polar® é marca registrada da Polar Electro Oy; Suunto® é marca registrada da Suunto Oy; Strava® é marca registrada da Strava, Inc.; GitHub® é marca registrada da GitHub, Inc.; Google Drive™, Google Calendar™, Google Apps Script™ e Google Workspace™ são marcas comerciais da Google LLC.
