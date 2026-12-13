# luthiano.com

Vitrine pessoal de projetos open-source e utilitários baseados em dados públicos, hospedada em **GitHub Pages** (`https://luthiano.com`).

## Estrutura

- `index.html` e `styles.css`: página inicial estática, responsiva e sem dependências externas.
- `js/coruja-interativa.js`: animação em SVG puro da coruja (olhar acompanhando o cursor, piscadas e modo cochilo, com suporte a `prefers-reduced-motion`).
- `js/playground-tre-ce.js`: simulador interativo 100% client-side da extensão **Legislação Compilada do TRE-CE**, com consulta ao vivo à API pública do TRE-CE e fallback offline.
- `assets/favicon.svg`: marca vetorial da vitrine.
- `assets/coruja-legislacao-tre-ce.svg`: ícone da extensão **Legislação Compilada do TRE-CE**.
- `CNAME`: mapeamento do domínio personalizado `luthiano.com` (preservado no repositório).

## Projeto em destaque

- **Legislação Compilada do TRE-CE (v1.0.0):** [Instalar no Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/legisla%C3%A7%C3%A3o-compilada-do-t/ifnodcofkhncanfjpakdjijhpcacdifl) · [Código-fonte no GitHub](https://github.com/luthiano/tre-ce-legislacao-compilada-linker)

## Atualização após aprovação na Chrome Web Store

Quando a extensão for publicada na Chrome Web Store, substitua o badge `Chrome Web Store (aguardando homologação)` em `index.html` (seção `#destaque`, bloco `.store-actions`) pelo link direto da página da loja.

## Aviso

Projetos pessoais independentes, sem vínculo institucional com o TRE-CE.
