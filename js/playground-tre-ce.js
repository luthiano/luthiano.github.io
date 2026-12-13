/**
 * Playground Interativo da Extensão "Legislação Compilada do TRE-CE"
 * Compatível com GitHub Pages (100% client-side, JS puro, zero backend/telemetria).
 *
 * Réplica fiel de `tre-ce-legislacao-compilada-linker`:
 * - Botão compacto da coruja na barra do editor (idêntico a `src/sei-toolbar.js`).
 * - Janela popup (396x540) oculta por padrão: abre apenas ao clicar no botão da coruja
 *   (ou pressionar Alt+Shift+L) e fecha automaticamente ao perder o foco.
 * - Interface e comportamentos fiéis a `src/popup.html`, `src/popup.css`, `src/popup.js`,
 *   `src/api.js` e `src/utils.js`: chips com contadores, badges de origem/situação/especial,
 *   ementa expansível ("Ver mais"/"Ver menos"), botões "Copiar link", "Inserir" e botão
 *   ícone para abrir a norma oficial, carregamento sob demanda de anos anteriores e fallback
 *   offline transparente caso a API pública não responda.
 */
(() => {
  "use strict";

  const root = document.getElementById("tre-ce-playground");
  if (!root) return;

  const API_BASE_URL = "https://apps.tre-ce.jus.br/tre/api/get-docs";
  const REQUEST_TIMEOUT_MS = 8500;
  const CACHE_KEY = "luthiano_trece_playground_cache_v2";
  const CACHE_TTL_MS = 30 * 60 * 1000; // 30 min
  const MAX_RENDERED_ITEMS = 80;
  const EMENTA_EXPAND_THRESHOLD = 145;

  const YEAR_GROUPS = {
    PORTARIAS: "portarias",
    RESOLUCOES: "resolucoes",
    PROVIMENTOS: "provimentos",
  };

  const ORIGINS = {
    ALL: "todas",
    TRE_CE: "tre-ce",
    CRE: "cre",
    CONJUNTAS: "conjuntas",
    RESOLUCOES: "resolucoes",
    PROVIMENTOS: "provimentos",
  };

  const PORTARIA_ORIGINS = [ORIGINS.TRE_CE, ORIGINS.CRE, ORIGINS.CONJUNTAS];

  const DEFAULT_RECENT_COUNTS = {
    [YEAR_GROUPS.PORTARIAS]: 2,
    [YEAR_GROUPS.RESOLUCOES]: 4,
    [YEAR_GROUPS.PROVIMENTOS]: 4,
  };

  const ORIGIN_META = {
    [ORIGINS.TRE_CE]: {
      id: ORIGINS.TRE_CE,
      chipLabel: "Port. TRE-CE",
      badgeLabel: "TRE-CE",
      prefix: "Portaria TRE-CE",
      yearGroup: YEAR_GROUPS.PORTARIAS,
    },
    [ORIGINS.CRE]: {
      id: ORIGINS.CRE,
      chipLabel: "Port. CRE-CE",
      badgeLabel: "CRE-CE",
      prefix: "Portaria CRE-CE",
      yearGroup: YEAR_GROUPS.PORTARIAS,
    },
    [ORIGINS.CONJUNTAS]: {
      id: ORIGINS.CONJUNTAS,
      chipLabel: "Conjuntas",
      badgeLabel: "Conjunta",
      prefix: "Portaria Conjunta",
      yearGroup: YEAR_GROUPS.PORTARIAS,
    },
    [ORIGINS.RESOLUCOES]: {
      id: ORIGINS.RESOLUCOES,
      chipLabel: "Resoluções",
      badgeLabel: "Resolução",
      prefix: "Resolução TRE-CE",
      yearGroup: YEAR_GROUPS.RESOLUCOES,
    },
    [ORIGINS.PROVIMENTOS]: {
      id: ORIGINS.PROVIMENTOS,
      chipLabel: "Provimentos",
      badgeLabel: "Provimento",
      prefix: "Provimento CRE-CE",
      yearGroup: YEAR_GROUPS.PROVIMENTOS,
    },
  };

  const SPECIAL_REGULATIONS = [
    {
      id: "especial:regimento-interno",
      canonicalName: "Regimento Interno",
      matchPhrase: "regimento interno",
      resolutionRef: "Resolução TRE-CE nº 708/2018",
      numero: "708",
      ano: "2018",
      numeroAno: "708/2018",
      origin: ORIGINS.RESOLUCOES,
      url: "https://www.tre-ce.jus.br/legislacao/compilada/resolucao/2018/resolucao-no-708-de-2-de-agosto-de-2018",
      ementa:
        "Link para a Resolução TRE-CE nº 708/2018 · Institui o Regimento Interno do Tribunal Regional Eleitoral do Ceará.",
    },
    {
      id: "especial:regulamento-da-secretaria",
      canonicalName: "Regulamento da Secretaria",
      matchPhrase: "regulamento da secretaria",
      resolutionRef: "Resolução TRE-CE nº 1.083/2025",
      numero: "1083",
      ano: "2025",
      numeroAno: "1083/2025",
      origin: ORIGINS.RESOLUCOES,
      url: "https://www.tre-ce.jus.br/legislacao/compilada/resolucao/2025/resolucao-no-1-083-de-24-de-outubro-de-2025",
      ementa:
        "Link para a Resolução TRE-CE nº 1.083/2025 · Dispõe sobre o Regulamento da Secretaria do Tribunal Regional Eleitoral do Ceará.",
    },
    {
      id: "especial:codigo-de-etica",
      canonicalName: "Código de Ética",
      matchPhrase: "codigo de etica",
      resolutionRef: "Resolução TRE-CE nº 601/2015",
      numero: "601",
      ano: "2015",
      numeroAno: "601/2015",
      origin: ORIGINS.RESOLUCOES,
      url: "https://www.tre-ce.jus.br/legislacao/compilada/resolucao/2015/resolucao-no-601-de-21-de-outubro-de-2015",
      ementa:
        "Link para a Resolução TRE-CE nº 601/2015 · Institui o Código de Ética dos Servidores do Tribunal Regional Eleitoral do Ceará.",
    },
  ];

  const FALLBACK_SNAPSHOT_RAW = [
    {
      origin: ORIGINS.TRE_CE,
      numero: "312",
      ano: "2026",
      numeroAno: "312/2026",
      numOrdenavel: "2026/00000312",
      titulo: "PORTARIA Nº 312, DE 24 DE ABRIL DE 2026",
      ementa:
        "Dispõe sobre o uso responsável de ferramentas de Inteligência Artificial no âmbito do Tribunal Regional Eleitoral do Ceará e dá outras providências.",
      url: "https://www.tre-ce.jus.br/legislacao/compilada/portaria/2026/portaria-no-312-de-24-de-abril-de-2026",
    },
    {
      origin: ORIGINS.RESOLUCOES,
      numero: "1134",
      ano: "2026",
      numeroAno: "1134/2026",
      titulo: "RESOLUÇÃO Nº 1.134, DE 26 DE NOVEMBRO DE 2026",
      ementa:
        "Dispõe sobre o Planejamento Estratégico Institucional da Justiça Eleitoral do Ceará 2027-2032.",
      url: "https://www.tre-ce.jus.br/legislacao/compilada/resolucao/2026/resolucao-no-1-134-de-26-de-novembro-de-2026",
    },
    {
      origin: ORIGINS.RESOLUCOES,
      numero: "1083",
      ano: "2025",
      numeroAno: "1083/2025",
      titulo: "RESOLUÇÃO Nº 1.083, DE 24 DE OUTUBRO DE 2025",
      ementa:
        "Dispõe sobre o Regulamento da Secretaria do Tribunal Regional Eleitoral do Ceará.",
      url: "https://www.tre-ce.jus.br/legislacao/compilada/resolucao/2025/resolucao-no-1-083-de-24-de-outubro-de-2025",
    },
    {
      origin: ORIGINS.RESOLUCOES,
      numero: "1049",
      ano: "2024",
      numeroAno: "1049/2024",
      titulo: "RESOLUÇÃO Nº 1.049, DE 26 DE NOVEMBRO DE 2024",
      ementa:
        "Dispõe sobre a Política de Equidade Racial no âmbito da Justiça Eleitoral do Ceará.",
      url: "https://www.tre-ce.jus.br/legislacao/compilada/resolucao/2024/resolucao-no-1-049-de-26-de-novembro-de-2024",
    },
    {
      origin: ORIGINS.RESOLUCOES,
      numero: "708",
      ano: "2018",
      numeroAno: "708/2018",
      titulo: "RESOLUÇÃO Nº 708, DE 2 DE AGOSTO DE 2018",
      ementa: "Institui o Regimento Interno do Tribunal Regional Eleitoral do Ceará.",
      url: "https://www.tre-ce.jus.br/legislacao/compilada/resolucao/2018/resolucao-no-708-de-2-de-agosto-de-2018",
    },
    {
      origin: ORIGINS.RESOLUCOES,
      numero: "601",
      ano: "2015",
      numeroAno: "601/2015",
      titulo: "RESOLUÇÃO Nº 601, DE 21 DE OUTUBRO DE 2015",
      ementa:
        "Institui o Código de Ética dos Servidores do Tribunal Regional Eleitoral do Ceará.",
      url: "https://www.tre-ce.jus.br/legislacao/compilada/resolucao/2015/resolucao-no-601-de-21-de-outubro-de-2015",
    },
    {
      origin: ORIGINS.CONJUNTAS,
      numero: "19",
      ano: "2026",
      numeroAno: "19/2026",
      numOrdenavel: "2026/00000019",
      titulo: "PORTARIA CONJUNTA Nº 19, DE 4 DE DEZEMBRO DE 2026",
      ementa:
        "Dispõe sobre o funcionamento da Justiça Eleitoral do Ceará no período de 20 de dezembro de 2026 a 6 de janeiro de 2027, correspondente ao recesso forense.",
      url: "https://www.tre-ce.jus.br/legislacao/compilada/portaria-conjunta/2026/portaria-conjunta-no-19-de-4-de-dezembro-de-2026",
    },
    {
      origin: ORIGINS.PROVIMENTOS,
      numero: "5",
      ano: "2026",
      numeroAno: "5/2026",
      titulo: "PROVIMENTO CRE-CE Nº 5, DE 9 DE JUNHO DE 2026",
      ementa:
        "Dispõe sobre as rotinas relativas ao exercício do poder de polícia sobre a propaganda eleitoral no Estado do Ceará nas Eleições 2026.",
      url: "https://www.tre-ce.jus.br/legislacao/compilada/provimento-cre/2026/provimento-cre-ce-no-5-de-9-de-junho-de-2026",
    },
    {
      origin: ORIGINS.PROVIMENTOS,
      numero: "5",
      ano: "2025",
      numeroAno: "5/2025",
      titulo: "PROVIMENTO CRE-CE Nº 5, DE 15 DE DEZEMBRO DE 2025",
      ementa: "Define o calendário para as Inspeções de Ciclo do primeiro semestre de 2026.",
      url: "https://www.tre-ce.jus.br/legislacao/compilada/provimento-cre/2025/provimento-cre-ce-no-5-de-15-de-dezembro-de-2025",
    },
  ];

  // =========================================================================
  // Utilitários puros (espelhando `tre-ce-legislacao-compilada-linker/src/utils.js`)
  // =========================================================================

  function sanitizeText(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeText(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeNumeroAbbreviation(value) {
    const cleaned = sanitizeText(value);
    if (!cleaned) return "";
    return cleaned
      .replace(/\bn\.\s*[º°]/gi, (m) => (m[0] === "N" ? "Nº" : "nº"))
      .replace(/\bn°/gi, (m) => (m[0] === "N" ? "Nº" : "nº"));
  }

  function escapeHtml(value) {
    return sanitizeText(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeHttpsUrl(rawUrl) {
    const cleaned = sanitizeText(rawUrl);
    if (!cleaned) return null;
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol !== "https:") return null;
      if (!parsed.hostname) return null;
      return parsed.href;
    } catch {
      return null;
    }
  }

  function formatSyncDate(timestamp) {
    if (!timestamp) return "Nunca sincronizado";
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "Data indisponível";
    try {
      return new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).format(date);
    } catch {
      return date.toISOString().slice(0, 16).replace("T", " ");
    }
  }

  function stripLeadingZeros(raw) {
    const cleaned = sanitizeText(raw);
    if (!cleaned) return "";
    const slashMatch = cleaned.match(/^0*(\d+(?:\.\d{3})*)\s*\/\s*(\d{2,4})$/);
    if (slashMatch) {
      const digits = slashMatch[1].replace(/\./g, "");
      const year = slashMatch[2].length === 2 ? `20${slashMatch[2]}` : slashMatch[2];
      return `${Number.parseInt(digits, 10)}/${year}`;
    }
    const thousandMatch = cleaned.match(/^0*(\d{1,3}(?:\.\d{3})+)$/);
    if (thousandMatch) {
      return String(Number.parseInt(thousandMatch[1].replace(/\./g, ""), 10));
    }
    const numMatch = cleaned.match(/^0*(\d+)([^\d].*)?$/);
    if (numMatch) {
      return `${Number.parseInt(numMatch[1], 10)}${numMatch[2] || ""}`;
    }
    return cleaned;
  }

  function parseNormNumberYear(item) {
    const rawNumeroAno = sanitizeText(item && item.numeroAno);
    const rawNumero = sanitizeText(item && item.numero);
    const rawAno = sanitizeText(item && item.ano);
    const rawTitulo = normalizeNumeroAbbreviation(item && item.titulo);
    const fallbackYear = sanitizeText(item && item.fallbackYear);

    let numero = "";
    let ano = "";

    const fromNumeroAno = rawNumeroAno.match(/0*(\d+(?:\.\d{3})*)\s*\/\s*(\d{2,4})/);
    if (fromNumeroAno) {
      numero = String(Number.parseInt(fromNumeroAno[1].replace(/\./g, ""), 10));
      ano = fromNumeroAno[2].length === 2 ? `20${fromNumeroAno[2]}` : fromNumeroAno[2];
    } else {
      if (rawNumero) numero = stripLeadingZeros(rawNumero);
      if (rawAno) {
        const yMatch = rawAno.match(/(\d{4})/);
        ano = yMatch ? yMatch[1] : rawAno;
      }
    }

    if ((!numero || !ano) && rawTitulo) {
      const withSlash = rawTitulo.match(/n\.?\s*[º°o.]?\s*0*(\d+(?:\.\d{3})*)\s*\/\s*(\d{4})/i);
      if (withSlash) {
        if (!numero) numero = String(Number.parseInt(withSlash[1].replace(/\./g, ""), 10));
        if (!ano) ano = withSlash[2];
      } else {
        const numOnly = rawTitulo.match(/n\.?\s*[º°o.]?\s*0*(\d+(?:\.\d{3})*)\b/i);
        if (numOnly && !numero) {
          numero = String(Number.parseInt(numOnly[1].replace(/\./g, ""), 10));
        }
        if (!ano) {
          const yearInDate = rawTitulo.match(/\bde\s+(\d{4})\b/i);
          if (yearInDate) ano = yearInDate[1];
        }
      }
    }

    if (!ano && /^\d{4}$/.test(fallbackYear)) ano = fallbackYear;
    const numeroAno = numero && ano ? `${numero}/${ano}` : stripLeadingZeros(rawNumeroAno);
    return { numero, ano, numeroAno };
  }

  function formatNumberWithThousands(rawNumber) {
    const cleaned = stripLeadingZeros(rawNumber);
    if (!cleaned) return "";
    const match = cleaned.match(/^(\d+)(.*)$/);
    if (!match) return cleaned;
    return `${match[1].replace(/\B(?=(\d{3})+(?!\d))/g, ".")}${match[2] || ""}`;
  }

  function buildNormLabel(item) {
    const origin = (item && item.origin) || ORIGINS.TRE_CE;
    const meta = ORIGIN_META[origin] || ORIGIN_META[ORIGINS.TRE_CE];
    const parsed = parseNormNumberYear(item);
    const titulo = normalizeNumeroAbbreviation(item && item.titulo);
    if (parsed.numero && parsed.ano) {
      return `${meta.prefix} nº ${formatNumberWithThousands(parsed.numero)}/${parsed.ano}`;
    }
    if (parsed.numero) {
      return `${meta.prefix} nº ${formatNumberWithThousands(parsed.numero)}`;
    }
    if (parsed.numeroAno) return `${meta.prefix} nº ${parsed.numeroAno}`;
    return titulo || meta.prefix;
  }

  function attachSearchIndex(norm) {
    const parsed = parseNormNumberYear(norm);
    const numeroNorm = normalizeText(parsed.numero);
    const numeroFormattedNorm = normalizeText(formatNumberWithThousands(parsed.numero));
    const anoNorm = normalizeText(parsed.ano);
    const numeroAnoNorm = normalizeText(parsed.numeroAno);
    const numeroAnoFormattedNorm =
      numeroFormattedNorm && anoNorm ? `${numeroFormattedNorm}/${anoNorm}` : numeroAnoNorm;
    const rotuloNorm = normalizeText(norm.rotulo);
    const tituloNorm = normalizeText(norm.titulo);
    const ementaNorm = normalizeText(norm.ementa);
    const aliases =
      norm.origin === ORIGINS.CRE || norm.origin === ORIGINS.PROVIMENTOS
        ? "cre-ce cre/ce cre"
        : norm.origin === ORIGINS.TRE_CE || norm.origin === ORIGINS.RESOLUCOES
          ? "tre-ce tre/ce tre"
          : "conjunta tre-ce/cre-ce";

    return {
      ...norm,
      _idx: {
        numero: numeroNorm,
        ano: anoNorm,
        numeroAno: numeroAnoNorm,
        rotulo: rotuloNorm,
        titulo: tituloNorm,
        ementa: ementaNorm,
        haystack:
          `${numeroAnoNorm} ${numeroAnoFormattedNorm} ${numeroNorm} ${numeroFormattedNorm} ${anoNorm} ${rotuloNorm} ${tituloNorm} ${ementaNorm} ${aliases}`.trim(),
      },
    };
  }

  function normalizeApiRecord(raw, origin, fallbackYear, index) {
    if (!raw || typeof raw !== "object") return null;
    const safeUrl = sanitizeHttpsUrl(raw.url || raw.link || raw.href);
    if (!safeUrl) return null;

    const rawTitulo = sanitizeText(raw.titulo || "");
    const rawEmenta = sanitizeText(raw.ementa || raw.descricao || "");
    const rawSituacao = sanitizeText(raw.situacao || "");
    const parsed = parseNormNumberYear({
      numeroAno: raw.numeroAno,
      numero: raw.numero,
      ano: raw.ano,
      titulo: rawTitulo,
      fallbackYear,
    });

    const rotulo = buildNormLabel({
      origin,
      numeroAno: parsed.numeroAno,
      numero: parsed.numero,
      ano: parsed.ano,
      titulo: rawTitulo,
      fallbackYear,
    });

    const numOrdenavel =
      sanitizeText(raw.numOrdenavel) ||
      (parsed.ano && parsed.numero && /^\d+$/.test(parsed.numero)
        ? `${parsed.ano}/${parsed.numero.padStart(8, "0")}`
        : "");

    return attachSearchIndex({
      id: `${origin}:${numOrdenavel || parsed.numeroAno || rawTitulo || index}:${safeUrl}`,
      origin,
      numero: parsed.numero,
      ano: parsed.ano,
      numeroAno: parsed.numeroAno,
      numOrdenavel,
      rotulo,
      titulo: rawTitulo,
      ementa: rawEmenta,
      situacao: rawSituacao,
      url: safeUrl,
    });
  }

  function extractSortKeys(item) {
    if (item && item.numOrdenavel) {
      const m = String(item.numOrdenavel).match(/^(\d{4})\s*\/\s*0*(\d+)$/);
      if (m) {
        return { yearNum: Number.parseInt(m[1], 10), numNum: Number.parseInt(m[2], 10) };
      }
    }
    const parsed = parseNormNumberYear(item);
    const yearNum = Number.parseInt(parsed.ano || "", 10);
    const numNum = Number.parseInt(String(parsed.numero || "").replace(/\D+/g, ""), 10);
    return {
      yearNum: Number.isFinite(yearNum) ? yearNum : 0,
      numNum: Number.isFinite(numNum) ? numNum : 0,
    };
  }

  function compareNormsDesc(a, b) {
    const ka = extractSortKeys(a);
    const kb = extractSortKeys(b);
    if (kb.yearNum !== ka.yearNum) return kb.yearNum - ka.yearNum;
    if (kb.numNum !== ka.numNum) return kb.numNum - ka.numNum;
    return (a.rotulo || "").localeCompare(b.rotulo || "", "pt-BR");
  }

  function tokenizeSearchQuery(query) {
    const corrected = normalizeNumeroAbbreviation(query);
    const qNorm = normalizeText(corrected)
      .replace(/[(),;:!?[\]"]/g, " ")
      .replace(/\bcre\/ce\b/g, "cre-ce")
      .replace(/\btre\/ce\b/g, "tre-ce")
      .replace(/\bn\.?\s*[º°o]\.?/g, " ")
      .replace(/\bn\.(?=\s*\d)/g, " ")
      .replace(/\bnumero\b/g, " ");

    const rawTokens = qNorm
      .split(/\s+/)
      .map((t) => t.replace(/^\.+|\.+$/g, ""))
      .map((t) => stripLeadingZeros(t))
      .filter(Boolean);

    const stopWords = new Set(["de", "do", "da", "dos", "das", "e", "a", "o", "em", "no", "na"]);
    const filtered = rawTokens.filter((t) => !stopWords.has(t));
    return filtered.length > 0 ? filtered : rawTokens;
  }

  function matchSpecialRegulations(rawQuery, origin) {
    if (origin && origin !== ORIGINS.ALL && origin !== ORIGINS.RESOLUCOES) return [];
    const trimmedQuery = normalizeNumeroAbbreviation(rawQuery);
    const qNorm = normalizeText(trimmedQuery);
    if (!qNorm || qNorm.length < 3) return [];
    const qTokens = tokenizeSearchQuery(trimmedQuery);
    if (qTokens.length === 0) return [];

    const matches = [];
    for (const reg of SPECIAL_REGULATIONS) {
      const phraseNorm = reg.matchPhrase;
      const phraseTokens = tokenizeSearchQuery(reg.canonicalName);
      const exactOrContainsPhrase = qNorm === phraseNorm || qNorm.includes(phraseNorm);
      const allQueryTokensInPhrase = qTokens.every((t) => phraseNorm.includes(t));
      const allPhraseTokensInQuery = phraseTokens.every((t) => qNorm.includes(t));

      if (!exactOrContainsPhrase && !allQueryTokensInPhrase && !allPhraseTokensInQuery) continue;

      const preserveUserText = exactOrContainsPhrase || allPhraseTokensInQuery;
      matches.push({
        score: exactOrContainsPhrase ? 2000 : allPhraseTokensInQuery ? 1800 : 1400,
        item: {
          id: reg.id,
          origin: ORIGINS.RESOLUCOES,
          numero: reg.numero,
          ano: reg.ano,
          numeroAno: reg.numeroAno,
          rotulo: preserveUserText ? trimmedQuery : reg.canonicalName,
          titulo: reg.resolutionRef,
          ementa: reg.ementa,
          situacao: "",
          url: reg.url,
          isSpecial: true,
          specialRef: reg.resolutionRef,
        },
      });
    }
    return matches;
  }

  function searchNorms(items, { query = "", origin = ORIGINS.ALL, limit = MAX_RENDERED_ITEMS } = {}) {
    const byOrigin =
      origin && origin !== ORIGINS.ALL ? items.filter((item) => item.origin === origin) : items;

    const qNorm = normalizeText(query);
    if (!qNorm) {
      const sorted = [...byOrigin].sort(compareNormsDesc);
      return { total: sorted.length, items: sorted.slice(0, limit) };
    }

    const tokens = tokenizeSearchQuery(query);
    if (tokens.length === 0) {
      const sorted = [...byOrigin].sort(compareNormsDesc);
      return { total: sorted.length, items: sorted.slice(0, limit) };
    }

    const qCompact = tokens.join(" ");
    const scored = [...matchSpecialRegulations(query, origin)];

    for (const rawItem of byOrigin) {
      const item = rawItem._idx ? rawItem : attachSearchIndex(rawItem);
      const idx = item._idx;
      let allMatch = true;
      for (const tok of tokens) {
        if (!idx.haystack.includes(tok)) {
          allMatch = false;
          break;
        }
      }
      if (!allMatch) continue;

      let score = 0;
      if (idx.numeroAno && idx.numeroAno === qCompact) score += 1000;
      else if (idx.numeroAno && tokens.includes(idx.numeroAno)) score += 850;
      else if (idx.numeroAno && idx.numeroAno.includes(qCompact)) score += 600;
      if (idx.numero && idx.numero === qCompact) score += 500;
      if (idx.rotulo.includes(qCompact)) score += 450;
      if (idx.titulo.includes(qCompact)) score += 250;
      if (idx.ementa.includes(qCompact)) score += 120;

      for (const tok of tokens) {
        if (idx.numeroAno === tok || idx.numero === tok) score += 180;
        else if (idx.ano === tok) score += 90;
        else if (idx.rotulo.includes(tok)) score += 75;
        else if (idx.titulo.includes(tok)) score += 55;
        else if (idx.ementa.includes(tok)) score += 30;
      }

      scored.push({ item, score });
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return compareNormsDesc(a.item, b.item);
    });

    return {
      total: scored.length,
      items: scored.slice(0, limit).map((entry) => entry.item),
    };
  }

  function mergeNorms(baseItems, incomingItems) {
    const map = new Map();
    for (const item of baseItems || []) map.set(item.id, item);
    for (const item of incomingItems || []) map.set(item.id, item);
    const merged = Array.from(map.values());
    merged.sort(compareNormsDesc);
    return merged;
  }

  function extractYearsFromQuery(query) {
    const matches = String(query || "").match(/\b(19\d{2}|20\d{2})\b/g);
    return matches ? Array.from(new Set(matches)) : [];
  }

  // =========================================================================
  // Cliente HTTP para a API pública oficial do TRE-CE (fiel a `src/api.js`)
  // =========================================================================

  function originsForGroup(group) {
    if (group === YEAR_GROUPS.RESOLUCOES) return [ORIGINS.RESOLUCOES];
    if (group === YEAR_GROUPS.PROVIMENTOS) return [ORIGINS.PROVIMENTOS];
    return PORTARIA_ORIGINS;
  }

  function buildYearsUrl(group) {
    return `${API_BASE_URL}/v1/${encodeURIComponent(group)}/anos`;
  }

  function buildEndpointUrl(origin, year) {
    const y = encodeURIComponent(year);
    if (origin === ORIGINS.RESOLUCOES) return `${API_BASE_URL}/v1/resolucoes/${y}`;
    if (origin === ORIGINS.PROVIMENTOS) return `${API_BASE_URL}/v1/provimentos/${y}`;
    return `${API_BASE_URL}/v1/portarias/${encodeURIComponent(origin)}/${y}`;
  }

  async function fetchJsonWithTimeout(url, timeoutMs = REQUEST_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) {
        const err = new Error(`HTTP ${response.status}`);
        err.status = response.status;
        throw err;
      }
      return await response.json();
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error(`Tempo limite esgotado (${Math.round(timeoutMs / 1000)}s).`);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  function extractRecordsList(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === "object") {
      for (const key of ["dados", "items", "data", "results", "docs", "portarias"]) {
        if (Array.isArray(payload[key])) return payload[key];
      }
    }
    return [];
  }

  async function fetchGroupYears(group) {
    const payload = await fetchJsonWithTimeout(buildYearsUrl(group));
    const rawYears = Array.isArray(payload && payload.anos) ? payload.anos : [];
    const valid = rawYears.map((y) => sanitizeText(y)).filter((y) => /^\d{4}$/.test(y));
    const yearSet = new Set(valid);

    if (valid.length > 0) {
      const maxListed = Math.max(...valid.map((y) => Number.parseInt(y, 10)));
      const currentYear = new Date().getFullYear();
      for (let y = maxListed + 1; y <= currentYear; y += 1) {
        yearSet.add(String(y));
      }
    }
    return Array.from(yearSet).sort((a, b) => Number(b) - Number(a));
  }

  async function fetchAllAvailableYears() {
    const groups = [YEAR_GROUPS.PORTARIAS, YEAR_GROUPS.RESOLUCOES, YEAR_GROUPS.PROVIMENTOS];
    const settled = await Promise.allSettled(groups.map((g) => fetchGroupYears(g)));
    const byGroup = {
      [YEAR_GROUPS.PORTARIAS]: [],
      [YEAR_GROUPS.RESOLUCOES]: [],
      [YEAR_GROUPS.PROVIMENTOS]: [],
    };
    let anySuccess = false;
    let firstError = null;

    settled.forEach((res, idx) => {
      const g = groups[idx];
      if (res.status === "fulfilled") {
        byGroup[g] = res.value;
        if (res.value.length > 0) anySuccess = true;
      } else if (!firstError) {
        firstError = res.reason;
      }
    });

    if (!anySuccess) {
      throw firstError || new Error("A API pública do TRE-CE não retornou anos disponíveis.");
    }
    return byGroup;
  }

  async function runWithConcurrency(tasks, worker, concurrency = 5) {
    const results = new Array(tasks.length);
    let cursor = 0;

    async function next() {
      while (cursor < tasks.length) {
        const idx = cursor;
        cursor += 1;
        try {
          const value = await worker(tasks[idx]);
          results[idx] = { status: "fulfilled", value };
        } catch (reason) {
          results[idx] = { status: "rejected", reason };
        }
      }
    }

    const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, () => next());
    await Promise.all(workers);
    return results;
  }

  async function fetchNormsByGroupYears(groupYearsPlan, { concurrency = 5, onProgress } = {}) {
    const jobs = [];
    for (const [group, years] of Object.entries(groupYearsPlan || {})) {
      const origins = originsForGroup(group);
      const cleanYears = Array.from(
        new Set((years || []).map((y) => sanitizeText(y)).filter((y) => /^\d{4}$/.test(y)))
      );
      for (const year of cleanYears) {
        for (const origin of origins) {
          jobs.push({ group, origin, year });
        }
      }
    }

    if (jobs.length === 0) {
      return {
        items: [],
        loadedYearsByGroup: {
          [YEAR_GROUPS.PORTARIAS]: [],
          [YEAR_GROUPS.RESOLUCOES]: [],
          [YEAR_GROUPS.PROVIMENTOS]: [],
        },
        failedRequests: [],
      };
    }

    let completed = 0;
    const settled = await runWithConcurrency(
      jobs,
      async ({ group, origin, year }) => {
        const url = buildEndpointUrl(origin, year);
        try {
          const payload = await fetchJsonWithTimeout(url);
          const rawList = extractRecordsList(payload);
          const normalized = [];
          for (let i = 0; i < rawList.length; i += 1) {
            const rec = normalizeApiRecord(rawList[i], origin, year, i);
            if (rec) normalized.push(rec);
          }
          return { group, origin, year, items: normalized };
        } catch (err) {
          if (err && err.status === 404) return { group, origin, year, items: [] };
          throw err;
        } finally {
          completed += 1;
          if (typeof onProgress === "function") {
            onProgress({ completed, total: jobs.length, year, group });
          }
        }
      },
      concurrency
    );

    const items = [];
    const failedRequests = [];
    const successByGroupYear = {
      [YEAR_GROUPS.PORTARIAS]: new Set(),
      [YEAR_GROUPS.RESOLUCOES]: new Set(),
      [YEAR_GROUPS.PROVIMENTOS]: new Set(),
    };

    settled.forEach((res, idx) => {
      const job = jobs[idx];
      if (res.status === "fulfilled") {
        items.push(...res.value.items);
        successByGroupYear[job.group].add(job.year);
      } else {
        failedRequests.push({
          group: job.group,
          origin: job.origin,
          year: job.year,
          message: (res.reason && res.reason.message) || `Falha em ${job.origin}/${job.year}`,
        });
      }
    });

    if (failedRequests.length === jobs.length) {
      throw new Error(
        (failedRequests[0] && failedRequests[0].message) ||
          "A API pública do TRE-CE não respondeu dentro do tempo limite."
      );
    }

    const loadedYearsByGroup = {
      [YEAR_GROUPS.PORTARIAS]: Array.from(successByGroupYear[YEAR_GROUPS.PORTARIAS]).sort(
        (a, b) => Number(b) - Number(a)
      ),
      [YEAR_GROUPS.RESOLUCOES]: Array.from(successByGroupYear[YEAR_GROUPS.RESOLUCOES]).sort(
        (a, b) => Number(b) - Number(a)
      ),
      [YEAR_GROUPS.PROVIMENTOS]: Array.from(successByGroupYear[YEAR_GROUPS.PROVIMENTOS]).sort(
        (a, b) => Number(b) - Number(a)
      ),
    };

    return {
      items: mergeNorms([], items),
      loadedYearsByGroup,
      failedRequests,
    };
  }

  function mergeYearsMap(base, incoming) {
    const out = {
      [YEAR_GROUPS.PORTARIAS]: [],
      [YEAR_GROUPS.RESOLUCOES]: [],
      [YEAR_GROUPS.PROVIMENTOS]: [],
    };
    for (const g of Object.keys(out)) {
      out[g] = Array.from(new Set([...((base && base[g]) || []), ...((incoming && incoming[g]) || [])])).sort(
        (a, b) => Number(b) - Number(a)
      );
    }
    return out;
  }

  function readSessionCache() {
    try {
      const raw = window.sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items) || !parsed.updatedAt) return null;
      if (Date.now() - parsed.updatedAt > CACHE_TTL_MS) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function writeSessionCache(items, meta) {
    try {
      const stripped = items.map(({ _idx, ...rest }) => rest);
      window.sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          updatedAt: meta.updatedAt || Date.now(),
          availableYearsByGroup: meta.availableYearsByGroup,
          loadedYearsByGroup: meta.loadedYearsByGroup,
          items: stripped,
        })
      );
    } catch {
      // ignora quota excedida ou sandbox sem sessionStorage
    }
  }

  function getFallbackItems() {
    return FALLBACK_SNAPSHOT_RAW.map((r, i) => normalizeApiRecord(r, r.origin, r.ano, i)).filter(
      Boolean
    );
  }

  // =========================================================================
  // Elementos de DOM e Estado
  // =========================================================================

  const workspaceEl = root.querySelector(".pg-workspace");
  const editorEl = document.getElementById("pg-editor");
  const owlToolbarBtn = document.getElementById("pg-owl-btn");
  const quickChips = Array.from(root.querySelectorAll("[data-pg-select]"));
  const resetBtn = document.getElementById("pg-reset-btn");
  const apiBadgeEl = document.getElementById("pg-api-badge");
  const apiBadgeTextEl = document.getElementById("pg-api-badge-text");
  const linksCountEl = document.getElementById("pg-links-count");
  const selectionPillEl = document.getElementById("pg-selection-pill");
  const pgToastEl = document.getElementById("pg-toast");

  // Popup simulado (idêntico à extensão)
  const popupEl = document.getElementById("pg-ext-popup");
  const syncStatusEl = document.getElementById("pg-ext-sync-status");
  const refreshBtn = document.getElementById("pg-ext-refresh");
  const searchInput = document.getElementById("pg-ext-search");
  const clearSearchBtn = document.getElementById("pg-ext-clear");
  const filterChips = Array.from(root.querySelectorAll(".ext-chip[data-pg-origin]"));
  const bannerEl = document.getElementById("pg-ext-banner");
  const bannerTextEl = document.getElementById("pg-ext-banner-text");
  const retryLiveBtn = document.getElementById("pg-retry-live");
  const resultsMetaEl = document.getElementById("pg-ext-meta");
  const stateLoadingEl = document.getElementById("pg-state-loading");
  const stateErrorEl = document.getElementById("pg-state-error");
  const errorDetailEl = document.getElementById("pg-error-detail");
  const stateRetryBtn = document.getElementById("pg-state-retry-btn");
  const stateEmptyEl = document.getElementById("pg-state-empty");
  const emptyDetailEl = document.getElementById("pg-empty-detail");
  const resultsListEl = document.getElementById("pg-ext-list");
  const extToastEl = document.getElementById("pg-ext-toast");

  const INITIAL_DRAFT_HTML = editorEl ? editorEl.innerHTML : "";
  const pendingGroupYearKeys = new Set();

  const state = {
    allItems: [],
    availableYearsByGroup: { portarias: [], resolucoes: [], provimentos: [] },
    loadedYearsByGroup: { portarias: [], resolucoes: [], provimentos: [] },
    updatedAt: null,
    mode: "loading", // "loading" | "live" | "fallback"
    query: "",
    origin: ORIGINS.ALL,
    loading: false,
    refreshing: false,
    loadingHistory: false,
    progressText: "",
    bannerMessage: "",
    errorMessage: "",
    popupOpen: false,
    savedRange: null,
    savedText: "",
    pgToastTimer: 0,
    extToastTimer: 0,
    closeAfterInsertTimer: 0,
  };

  // =========================================================================
  // Toasts e Status
  // =========================================================================

  function showPgToast(message, isError = false) {
    if (!pgToastEl) return;
    pgToastEl.textContent = message;
    pgToastEl.classList.toggle("is-error", isError);
    pgToastEl.hidden = false;
    clearTimeout(state.pgToastTimer);
    state.pgToastTimer = window.setTimeout(() => {
      pgToastEl.hidden = true;
    }, 2800);
  }

  function showExtToast(message, variant = "default") {
    if (!extToastEl) return;
    extToastEl.textContent = message;
    extToastEl.classList.remove("is-success", "is-warn");
    if (variant === "success") extToastEl.classList.add("is-success");
    if (variant === "warn") extToastEl.classList.add("is-warn");
    extToastEl.hidden = false;
    clearTimeout(state.extToastTimer);
    state.extToastTimer = window.setTimeout(() => {
      extToastEl.hidden = true;
    }, 2800);
  }

  function setBanner(message, { showRetry = false } = {}) {
    state.bannerMessage = message || "";
    if (!bannerEl || !bannerTextEl) return;
    if (state.bannerMessage) {
      bannerTextEl.textContent = state.bannerMessage;
      bannerEl.hidden = false;
      if (retryLiveBtn) retryLiveBtn.hidden = !showRetry;
    } else {
      bannerTextEl.textContent = "";
      bannerEl.hidden = true;
      if (retryLiveBtn) retryLiveBtn.hidden = true;
    }
  }

  function updateTopApiBadge() {
    if (!apiBadgeEl || !apiBadgeTextEl) return;
    apiBadgeEl.classList.remove("is-loading", "is-live", "is-fallback");
    if (state.mode === "loading") {
      apiBadgeEl.classList.add("is-loading");
      apiBadgeTextEl.textContent = "Conectando à API pública do TRE-CE...";
    } else if (state.mode === "live") {
      apiBadgeEl.classList.add("is-live");
      apiBadgeTextEl.textContent = `Consulta ao vivo na API pública do TRE-CE (${state.allItems.length} normas)`;
    } else {
      apiBadgeEl.classList.add("is-fallback");
      apiBadgeTextEl.textContent = "Modo demonstração offline · links oficiais preservados";
    }
  }

  function updateSyncStatus() {
    if (!syncStatusEl) return;
    if (state.progressText) {
      syncStatusEl.textContent = state.progressText;
    } else if (state.refreshing) {
      syncStatusEl.textContent = "Atualizando base...";
    } else if (state.mode === "fallback") {
      syncStatusEl.textContent = `Modo demonstração · ${state.allItems.length} normas oficiais`;
    } else if (state.updatedAt) {
      syncStatusEl.textContent = `Atualizado em ${formatSyncDate(state.updatedAt)}`;
    } else {
      syncStatusEl.textContent = "Sem cache local";
    }

    if (refreshBtn) {
      const busy = state.refreshing || state.loading || state.loadingHistory;
      refreshBtn.disabled = busy;
      refreshBtn.classList.toggle("is-spinning", busy);
    }
    updateTopApiBadge();
  }

  function updateLinksCounter() {
    if (!linksCountEl || !editorEl) return;
    const count = editorEl.querySelectorAll("a.pg-inserted-link").length;
    linksCountEl.textContent =
      count === 0
        ? "Nenhum link inserido ainda"
        : count === 1
          ? "1 link oficial inserido"
          : `${count} links oficiais inseridos`;
    linksCountEl.classList.toggle("has-links", count > 0);
  }

  function updateSelectionUI() {
    const hasSel = Boolean(state.savedText && state.savedText.length >= 2);
    if (owlToolbarBtn) {
      owlToolbarBtn.classList.toggle("has-selection", hasSel && !state.popupOpen);
    }
    if (selectionPillEl) {
      if (hasSel) {
        const preview =
          state.savedText.length > 34 ? `${state.savedText.slice(0, 34)}…` : state.savedText;
        selectionPillEl.textContent = `Selecionado: "${preview}" · clique na coruja ou Alt+Shift+L`;
        selectionPillEl.classList.add("is-active");
      } else {
        selectionPillEl.textContent = "Selecione uma norma no texto e clique no ícone da coruja";
        selectionPillEl.classList.remove("is-active");
      }
    }
  }

  // =========================================================================
  // Comportamento de Popup (abre no botão da coruja, fecha ao perder foco)
  // =========================================================================

  function positionPopup() {
    if (!popupEl || !owlToolbarBtn || !workspaceEl) return;
    if (window.innerWidth <= 680) {
      popupEl.style.left = "";
      popupEl.style.top = "";
      return;
    }

    const wsRect = workspaceEl.getBoundingClientRect();
    const btnRect = owlToolbarBtn.getBoundingClientRect();
    const desiredLeft = Math.max(8, btnRect.left - wsRect.left);
    const maxLeft = Math.max(8, wsRect.width - 396 - 8);
    const top = Math.max(44, btnRect.bottom - wsRect.top + 6);

    popupEl.style.left = `${Math.round(Math.min(desiredLeft, maxLeft))}px`;
    popupEl.style.top = `${Math.round(top)}px`;
  }

  function openPopup() {
    if (!popupEl) return;
    clearTimeout(state.closeAfterInsertTimer);

    // Captura eventual seleção ativa no editor antes de mover o foco para o popup
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const r = sel.getRangeAt(0);
      if (editorEl && editorEl.contains(r.commonAncestorContainer)) {
        const currentText = sanitizeText(sel.toString());
        if (currentText.length >= 2) {
          state.savedRange = r.cloneRange();
          state.savedText = currentText;
        }
      }
    }

    const normalizedQuery = state.savedText ? normalizeNumeroAbbreviation(state.savedText) : "";
    state.query = normalizedQuery;
    state.origin = ORIGINS.ALL;
    if (searchInput) {
      searchInput.value = normalizedQuery;
    }

    state.popupOpen = true;
    positionPopup();
    popupEl.hidden = false;

    if (owlToolbarBtn) {
      owlToolbarBtn.classList.add("is-open");
      owlToolbarBtn.setAttribute("aria-expanded", "true");
    }

    updateSelectionUI();
    renderPopup();

    if (normalizedQuery) {
      maybeFetchMentionedYears(normalizedQuery);
    }

    if (searchInput) {
      searchInput.focus({ preventScroll: true });
      if (normalizedQuery) {
        searchInput.select();
      }
    }
  }

  function closePopup({ restoreFocus = false } = {}) {
    if (!popupEl || !state.popupOpen) return;
    clearTimeout(state.closeAfterInsertTimer);
    state.popupOpen = false;
    popupEl.hidden = true;

    if (owlToolbarBtn) {
      owlToolbarBtn.classList.remove("is-open");
      owlToolbarBtn.setAttribute("aria-expanded", "false");
    }
    updateSelectionUI();

    if (restoreFocus && editorEl) {
      editorEl.focus({ preventScroll: true });
    }
  }

  function togglePopup() {
    if (state.popupOpen) {
      closePopup({ restoreFocus: true });
    } else {
      openPopup();
    }
  }

  // =========================================================================
  // Seleção e Inserção ao vivo no mini-editor
  // =========================================================================

  function captureEditorSelection() {
    if (!editorEl || state.popupOpen) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!editorEl.contains(range.commonAncestorContainer)) return;

    const text = sanitizeText(sel.toString());
    if (text.length >= 2) {
      state.savedRange = range.cloneRange();
      state.savedText = text;
      updateSelectionUI();
    } else if (sel.isCollapsed) {
      state.savedRange = range.cloneRange();
      state.savedText = "";
      updateSelectionUI();
    }
  }

  function findTextRangeInEditor(targetText) {
    if (!editorEl || !targetText) return null;
    const targetNorm = normalizeText(targetText);
    const walker = document.createTreeWalker(editorEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.closest("a.pg-inserted-link")) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    let node;
    while ((node = walker.nextNode())) {
      const value = node.nodeValue;
      let idx = value.indexOf(targetText);
      let len = targetText.length;

      if (idx === -1) {
        const lowerIdx = value.toLowerCase().indexOf(targetText.toLowerCase());
        if (lowerIdx !== -1) {
          idx = lowerIdx;
        } else if (normalizeText(value).includes(targetNorm)) {
          const words = targetText.split(/\s+/);
          const firstIdx = value.toLowerCase().indexOf(words[0].toLowerCase());
          if (firstIdx !== -1) {
            idx = firstIdx;
            len = Math.min(value.length - firstIdx, targetText.length);
          }
        }
      }

      if (idx !== -1) {
        const range = document.createRange();
        range.setStart(node, idx);
        range.setEnd(node, idx + len);
        return range;
      }
    }
    return null;
  }

  function selectPhraseFromChip(phrase) {
    if (!editorEl) return;
    if (state.popupOpen) {
      closePopup({ restoreFocus: false });
    }

    const range = findTextRangeInEditor(phrase);
    if (!range) {
      const existingLinks = Array.from(editorEl.querySelectorAll("a.pg-inserted-link"));
      const matchLink = existingLinks.find((a) =>
        normalizeText(a.textContent).includes(normalizeText(phrase))
      );
      if (matchLink) {
        matchLink.classList.remove("pg-link-flash");
        void matchLink.offsetWidth;
        matchLink.classList.add("pg-link-flash");
        showPgToast(`"${phrase}" já está vinculado na minuta. Clique em "Restaurar minuta" para testar novamente.`);
        return;
      }
      showPgToast(`Trecho "${phrase}" não encontrado na minuta atual.`, true);
      return;
    }

    editorEl.focus({ preventScroll: true });
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }

    state.savedRange = range.cloneRange();
    state.savedText = sanitizeText(phrase);
    updateSelectionUI();

    if (owlToolbarBtn) {
      owlToolbarBtn.classList.remove("is-nudge");
      void owlToolbarBtn.offsetWidth;
      owlToolbarBtn.classList.add("is-nudge");
    }
  }

  async function copyNormLinkToClipboard(item) {
    const safeUrl = sanitizeHttpsUrl(item && item.url);
    const safeLabel = normalizeNumeroAbbreviation(item && item.rotulo);
    if (!safeUrl || !safeLabel) return { ok: false, error: "URL oficial indisponível." };

    const html = `<a href="${escapeHtml(safeUrl)}">${escapeHtml(safeLabel)}</a>`;
    const plain = `${safeLabel} (${safeUrl})`;

    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([
          new window.ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([plain], { type: "text/plain" }),
          }),
        ]);
        return { ok: true };
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(plain);
        return { ok: true };
      }
    } catch {
      // fallback abaixo
    }

    try {
      const ta = document.createElement("textarea");
      ta.value = plain;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand("copy");
      ta.remove();
      return copied ? { ok: true } : { ok: false, error: "Não foi possível copiar o link." };
    } catch {
      return { ok: false, error: "Não foi possível copiar o link." };
    }
  }

  async function handleCopy(item) {
    const normalizedItem = { ...item, rotulo: normalizeNumeroAbbreviation(item.rotulo) };
    const res = await copyNormLinkToClipboard(normalizedItem);
    if (res.ok) {
      showExtToast("Link clicável copiado!", "success");
    } else {
      showExtToast(res.error || "Não foi possível copiar o link.", "warn");
    }
  }

  async function handleInsert(item) {
    if (!editorEl || !item) return;
    const safeUrl = sanitizeHttpsUrl(item.url);
    const safeLabel = normalizeNumeroAbbreviation(item.rotulo);
    if (!safeUrl || !safeLabel) return;

    const normalizedItem = { ...item, rotulo: safeLabel };
    await copyNormLinkToClipboard(normalizedItem);

    const anchor = document.createElement("a");
    anchor.href = safeUrl;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.className = "pg-inserted-link pg-link-flash";
    anchor.title = `Abrir na Legislação Compilada do TRE-CE (${item.specialRef || safeLabel})`;
    anchor.textContent = safeLabel;

    let inserted = false;

    if (
      state.savedRange &&
      !state.savedRange.collapsed &&
      editorEl.contains(state.savedRange.commonAncestorContainer)
    ) {
      try {
        const range = state.savedRange.cloneRange();
        range.deleteContents();
        range.insertNode(anchor);
        range.setStartAfter(anchor);
        range.collapse(true);
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(range);
        }
        inserted = true;
      } catch {
        inserted = false;
      }
    }

    if (!inserted) {
      const autoRange = findTextRangeInEditor(safeLabel);
      if (autoRange) {
        autoRange.deleteContents();
        autoRange.insertNode(anchor);
        inserted = true;
      }
    }

    if (!inserted) {
      if (state.savedRange && editorEl.contains(state.savedRange.commonAncestorContainer)) {
        const range = state.savedRange.cloneRange();
        range.insertNode(anchor);
        range.setStartAfter(anchor);
        range.insertNode(document.createTextNode(" "));
      } else {
        const lastP = editorEl.querySelector("p:last-of-type") || editorEl;
        lastP.appendChild(document.createTextNode(" "));
        lastP.appendChild(anchor);
      }
    }

    state.savedRange = null;
    state.savedText = "";
    updateLinksCounter();
    updateSelectionUI();

    showExtToast("Link inserido no editor ativo!", "success");
    window.dispatchEvent(new CustomEvent("owl:react"));

    clearTimeout(state.closeAfterInsertTimer);
    state.closeAfterInsertTimer = window.setTimeout(() => {
      closePopup({ restoreFocus: true });
    }, 450);
  }

  function openExternalUrl(rawUrl) {
    const safeUrl = sanitizeHttpsUrl(rawUrl);
    if (!safeUrl) {
      showExtToast("URL oficial indisponível.", "warn");
      return;
    }
    window.open(safeUrl, "_blank", "noopener,noreferrer");
  }

  function resetDraft() {
    if (!editorEl) return;
    closePopup({ restoreFocus: false });
    editorEl.innerHTML = INITIAL_DRAFT_HTML;
    state.savedRange = null;
    state.savedText = "";
    state.query = "";
    state.origin = ORIGINS.ALL;
    if (searchInput) searchInput.value = "";
    updateSelectionUI();
    updateLinksCounter();
    renderPopup();
    showPgToast("Minuta fictícia restaurada.");
  }

  // =========================================================================
  // Renderização fiel do Popup (`src/popup.js` + `src/popup.html`)
  // =========================================================================

  function getRelevantGroupsForOrigin(origin) {
    if (origin === ORIGINS.ALL) {
      return [YEAR_GROUPS.PORTARIAS, YEAR_GROUPS.RESOLUCOES, YEAR_GROUPS.PROVIMENTOS];
    }
    const meta = ORIGIN_META[origin];
    return meta ? [meta.yearGroup] : [YEAR_GROUPS.PORTARIAS];
  }

  function getUnloadedPlanForOrigin(origin) {
    const groups = getRelevantGroupsForOrigin(origin);
    const plan = {};
    let totalYears = 0;

    for (const g of groups) {
      const avail = state.availableYearsByGroup[g] || [];
      const loadedSet = new Set(state.loadedYearsByGroup[g] || []);
      const missing = avail.filter((y) => !loadedSet.has(y));
      if (missing.length > 0) {
        plan[g] = missing;
        totalYears += missing.length;
      }
    }
    return { plan, totalYears };
  }

  function updateChipCounts() {
    const counts = {
      [ORIGINS.ALL]: state.allItems.length,
      [ORIGINS.TRE_CE]: 0,
      [ORIGINS.CRE]: 0,
      [ORIGINS.CONJUNTAS]: 0,
      [ORIGINS.RESOLUCOES]: 0,
      [ORIGINS.PROVIMENTOS]: 0,
    };

    for (const item of state.allItems) {
      if (counts[item.origin] !== undefined) {
        counts[item.origin] += 1;
      }
    }

    for (const chip of filterChips) {
      const origin = chip.dataset.pgOrigin;
      const isActive = origin === state.origin;
      chip.classList.toggle("is-active", isActive);
      chip.setAttribute("aria-selected", String(isActive));

      const badge = chip.querySelector(".ext-chip-count");
      if (badge) {
        badge.textContent = state.allItems.length > 0 ? `(${counts[origin] ?? 0})` : "";
      }
    }
  }

  function createExternalIconSvg() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "14");
    svg.setAttribute("height", "14");
    svg.setAttribute("aria-hidden", "true");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("fill", "currentColor");
    path.setAttribute(
      "d",
      "M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"
    );
    svg.appendChild(path);
    return svg;
  }

  function createNormCard(item) {
    const li = document.createElement("li");
    li.className = "ext-card";

    const header = document.createElement("div");
    header.className = "ext-card-header";

    const title = document.createElement("h5");
    title.className = "ext-card-title";
    title.textContent = item.rotulo;

    const badgesWrap = document.createElement("div");
    badgesWrap.className = "ext-card-badges";

    if (item.isSpecial) {
      const specialBadge = document.createElement("span");
      specialBadge.className = "ext-badge ext-badge-special";
      specialBadge.textContent = "Especial";
      badgesWrap.appendChild(specialBadge);
    }

    if (item.situacao && /revogad|sem efeito|n[aã]o utilizada/i.test(item.situacao)) {
      const statusBadge = document.createElement("span");
      statusBadge.className = "ext-badge ext-badge-status-warn";
      statusBadge.textContent = item.situacao;
      badgesWrap.appendChild(statusBadge);
    }

    const badge = document.createElement("span");
    const meta = ORIGIN_META[item.origin] || ORIGIN_META[ORIGINS.TRE_CE];
    badge.className = `ext-badge ext-badge-${item.origin}`;
    badge.textContent = meta.badgeLabel;
    badgesWrap.appendChild(badge);

    header.appendChild(title);
    header.appendChild(badgesWrap);
    li.appendChild(header);

    const ementaText = item.ementa || item.titulo || "Sem ementa informada na API pública.";
    const ementa = document.createElement("p");
    ementa.className = "ext-card-ementa";
    ementa.textContent = ementaText;
    li.appendChild(ementa);

    if (ementaText.length > EMENTA_EXPAND_THRESHOLD) {
      const expandBtn = document.createElement("button");
      expandBtn.type = "button";
      expandBtn.className = "ext-btn-expand";
      expandBtn.textContent = "Ver mais";
      expandBtn.setAttribute("aria-expanded", "false");
      expandBtn.addEventListener("click", () => {
        const expanded = ementa.classList.toggle("is-expanded");
        expandBtn.textContent = expanded ? "Ver menos" : "Ver mais";
        expandBtn.setAttribute("aria-expanded", String(expanded));
      });
      li.appendChild(expandBtn);
    }

    const actions = document.createElement("div");
    actions.className = "ext-card-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "ext-btn-primary";
    copyBtn.textContent = "Copiar link";
    copyBtn.addEventListener("click", () => handleCopy(item));

    const insertBtn = document.createElement("button");
    insertBtn.type = "button";
    insertBtn.className = "ext-btn-secondary";
    insertBtn.textContent = "Inserir";
    insertBtn.title = "Inserir no editor ativo (ou copiar automaticamente)";
    insertBtn.addEventListener("mousedown", (e) => e.preventDefault());
    insertBtn.addEventListener("click", () => handleInsert(item));

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "ext-btn-icon";
    openBtn.title = "Abrir norma oficial em nova aba";
    openBtn.setAttribute("aria-label", `Abrir ${item.rotulo} em nova aba`);
    openBtn.appendChild(createExternalIconSvg());
    openBtn.addEventListener("click", () => openExternalUrl(item.url));

    actions.appendChild(copyBtn);
    actions.appendChild(insertBtn);
    actions.appendChild(openBtn);
    li.appendChild(actions);

    return li;
  }

  function renderResultsMeta(total, shown) {
    if (!resultsMetaEl) return;
    resultsMetaEl.replaceChildren();

    const textSpan = document.createElement("span");
    textSpan.textContent =
      total > shown
        ? `Mostrando ${shown} de ${total} normas`
        : `${total} ${total === 1 ? "norma encontrada" : "normas encontradas"}`;
    resultsMetaEl.appendChild(textSpan);

    if (state.mode === "live") {
      const { plan, totalYears } = getUnloadedPlanForOrigin(state.origin);
      if (totalYears > 0 && !state.loadingHistory) {
        const batchPlan = {};
        for (const [g, years] of Object.entries(plan)) {
          batchPlan[g] = years.slice(0, 5);
        }
        const batchYears = Object.values(batchPlan).flat();
        const oldest = batchYears.reduce(
          (min, y) => (Number(y) < Number(min) ? y : min),
          batchYears[0]
        );
        const newest = batchYears.reduce(
          (max, y) => (Number(y) > Number(max) ? y : max),
          batchYears[0]
        );
        const rangeLabel = oldest === newest ? oldest : `${oldest}–${newest}`;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ext-btn-link-inline";
        btn.textContent = `Carregar anteriores (${rangeLabel})`;
        btn.title = "Baixar normas de anos anteriores para o cache local";
        btn.addEventListener("click", () => loadAdditionalPlan(batchPlan, { announce: true }));
        resultsMetaEl.appendChild(btn);
      }
    }
  }

  function renderPopup() {
    updateSyncStatus();
    updateChipCounts();

    if (clearSearchBtn) {
      clearSearchBtn.hidden = !state.query;
    }

    if (!resultsListEl || !resultsMetaEl || !stateLoadingEl || !stateErrorEl || !stateEmptyEl) {
      return;
    }

    if (state.loading && state.allItems.length === 0) {
      stateLoadingEl.hidden = false;
      stateErrorEl.hidden = true;
      stateEmptyEl.hidden = true;
      resultsMetaEl.hidden = true;
      resultsListEl.replaceChildren();
      return;
    }

    if (state.errorMessage && state.allItems.length === 0) {
      stateLoadingEl.hidden = true;
      stateErrorEl.hidden = false;
      if (errorDetailEl) errorDetailEl.textContent = state.errorMessage;
      stateEmptyEl.hidden = true;
      resultsMetaEl.hidden = true;
      resultsListEl.replaceChildren();
      return;
    }

    stateLoadingEl.hidden = true;
    stateErrorEl.hidden = true;

    const { total, items } = searchNorms(state.allItems, {
      query: state.query,
      origin: state.origin,
      limit: MAX_RENDERED_ITEMS,
    });

    if (total === 0) {
      stateEmptyEl.hidden = false;
      const { totalYears } =
        state.mode === "live" ? getUnloadedPlanForOrigin(state.origin) : { totalYears: 0 };
      if (emptyDetailEl) {
        emptyDetailEl.textContent =
          totalYears > 0
            ? "Nenhum item nos anos carregados. Digite o ano completo (ex.: 2019) ou carregue anos anteriores."
            : "Tente outro número (ex.: 312/2026), termo da ementa ou mude o filtro.";
      }
      resultsMetaEl.hidden = totalYears === 0;
      if (totalYears > 0) {
        renderResultsMeta(0, 0);
      }
      resultsListEl.replaceChildren();
      return;
    }

    stateEmptyEl.hidden = true;
    resultsMetaEl.hidden = false;
    renderResultsMeta(total, items.length);

    const fragment = document.createDocumentFragment();
    for (const item of items) {
      fragment.appendChild(createNormCard(item));
    }
    resultsListEl.replaceChildren(fragment);
  }

  // =========================================================================
  // Sincronização com a API pública oficial do TRE-CE
  // =========================================================================

  async function loadAdditionalPlan(rawPlan, { announce = false } = {}) {
    if (state.mode !== "live") return;
    const filteredPlan = {};
    const addedKeys = [];

    for (const [group, years] of Object.entries(rawPlan || {})) {
      const avail = state.availableYearsByGroup[group] || [];
      const loadedSet = new Set(state.loadedYearsByGroup[group] || []);
      const missing = (years || []).filter((y) => {
        const k = `${group}:${y}`;
        return avail.includes(y) && !loadedSet.has(y) && !pendingGroupYearKeys.has(k);
      });
      if (missing.length > 0) {
        filteredPlan[group] = missing;
        for (const y of missing) {
          const k = `${group}:${y}`;
          pendingGroupYearKeys.add(k);
          addedKeys.push(k);
        }
      }
    }

    if (addedKeys.length === 0) return;

    state.loadingHistory = true;
    state.progressText = "Carregando anos anteriores...";
    renderPopup();

    try {
      const result = await fetchNormsByGroupYears(filteredPlan, {
        concurrency: 4,
        onProgress: ({ completed, total, year }) => {
          state.progressText = `Carregando ${year} (${completed}/${total})...`;
          updateSyncStatus();
        },
      });

      state.allItems = mergeNorms(state.allItems, result.items);
      state.loadedYearsByGroup = mergeYearsMap(
        state.loadedYearsByGroup,
        result.loadedYearsByGroup
      );
      state.updatedAt = Date.now();

      writeSessionCache(state.allItems, {
        updatedAt: state.updatedAt,
        availableYearsByGroup: state.availableYearsByGroup,
        loadedYearsByGroup: state.loadedYearsByGroup,
      });

      if (result.failedRequests.length > 0) {
        setBanner(
          `Carga parcial: ${result.failedRequests.length} consulta(s) oscilaram. Demais normas disponíveis.`
        );
      } else if (announce) {
        setBanner("");
        showExtToast(
          `Anos anteriores carregados (${state.allItems.length} normas no cache).`,
          "success"
        );
      }
    } catch (err) {
      const msg = (err && err.message) || "Falha ao carregar anos anteriores.";
      setBanner(`Não foi possível carregar anos anteriores (${msg}).`);
    } finally {
      for (const k of addedKeys) pendingGroupYearKeys.delete(k);
      state.loadingHistory = false;
      state.progressText = "";
      renderPopup();
    }
  }

  function maybeFetchMentionedYears(query) {
    if (state.mode !== "live") return;
    const years = extractYearsFromQuery(query);
    if (years.length === 0) return;

    const plan = {};
    let hasMissing = false;
    for (const g of [YEAR_GROUPS.PORTARIAS, YEAR_GROUPS.RESOLUCOES, YEAR_GROUPS.PROVIMENTOS]) {
      const avail = state.availableYearsByGroup[g] || [];
      const loadedSet = new Set(state.loadedYearsByGroup[g] || []);
      const missing = years.filter((y) => avail.includes(y) && !loadedSet.has(y));
      if (missing.length > 0) {
        plan[g] = missing;
        hasMissing = true;
      }
    }

    if (hasMissing) {
      loadAdditionalPlan(plan, { announce: false });
    }
  }

  async function syncFromApi({ manual = false } = {}) {
    if (!manual) {
      const cached = readSessionCache();
      if (cached && cached.items.length > 0) {
        state.allItems = mergeNorms(
          getFallbackItems(),
          cached.items.map((item) => attachSearchIndex(item))
        );
        state.availableYearsByGroup = cached.availableYearsByGroup || state.availableYearsByGroup;
        state.loadedYearsByGroup = cached.loadedYearsByGroup || state.loadedYearsByGroup;
        state.updatedAt = cached.updatedAt;
        state.mode = "live";
        setBanner("");
        renderPopup();
        return;
      }
    }

    const hasExistingLive = state.mode === "live" && state.allItems.length > 0;
    state.loading = !hasExistingLive;
    state.refreshing = true;
    state.errorMessage = "";
    state.mode = hasExistingLive ? "live" : "loading";
    state.progressText = "Consultando normas recentes...";
    if (manual) setBanner("");
    renderPopup();

    try {
      const availableYearsByGroup = await fetchAllAvailableYears();
      const plan = {
        [YEAR_GROUPS.PORTARIAS]: availableYearsByGroup[YEAR_GROUPS.PORTARIAS].slice(
          0,
          DEFAULT_RECENT_COUNTS[YEAR_GROUPS.PORTARIAS]
        ),
        [YEAR_GROUPS.RESOLUCOES]: availableYearsByGroup[YEAR_GROUPS.RESOLUCOES].slice(
          0,
          DEFAULT_RECENT_COUNTS[YEAR_GROUPS.RESOLUCOES]
        ),
        [YEAR_GROUPS.PROVIMENTOS]: availableYearsByGroup[YEAR_GROUPS.PROVIMENTOS].slice(
          0,
          DEFAULT_RECENT_COUNTS[YEAR_GROUPS.PROVIMENTOS]
        ),
      };

      const result = await fetchNormsByGroupYears(plan, {
        concurrency: 5,
        onProgress: ({ completed, total, year }) => {
          state.progressText = `Sincronizando ${year} (${completed}/${total})...`;
          updateSyncStatus();
        },
      });

      const refreshedSets = {
        [YEAR_GROUPS.PORTARIAS]: new Set(result.loadedYearsByGroup[YEAR_GROUPS.PORTARIAS] || []),
        [YEAR_GROUPS.RESOLUCOES]: new Set(result.loadedYearsByGroup[YEAR_GROUPS.RESOLUCOES] || []),
        [YEAR_GROUPS.PROVIMENTOS]: new Set(
          result.loadedYearsByGroup[YEAR_GROUPS.PROVIMENTOS] || []
        ),
      };

      const preservedOlder =
        hasExistingLive
          ? state.allItems.filter((item) => {
              const grp =
                (ORIGIN_META[item.origin] && ORIGIN_META[item.origin].yearGroup) ||
                YEAR_GROUPS.PORTARIAS;
              return !refreshedSets[grp].has(item.ano);
            })
          : [];

      state.allItems = mergeNorms(mergeNorms(getFallbackItems(), preservedOlder), result.items);
      state.availableYearsByGroup = availableYearsByGroup;
      state.loadedYearsByGroup = mergeYearsMap(
        state.loadedYearsByGroup,
        result.loadedYearsByGroup
      );
      state.updatedAt = Date.now();
      state.mode = "live";

      writeSessionCache(state.allItems, {
        updatedAt: state.updatedAt,
        availableYearsByGroup: state.availableYearsByGroup,
        loadedYearsByGroup: state.loadedYearsByGroup,
      });

      if (result.failedRequests.length > 0) {
        setBanner(
          `Sincronização parcial: ${result.failedRequests.length} consulta(s) oscilaram. Demais normas disponíveis.`
        );
      } else {
        setBanner("");
      }

      if (manual) {
        showExtToast(`Base atualizada (${state.allItems.length} normas).`, "success");
      }
    } catch {
      if (hasExistingLive) {
        setBanner(
          `Não foi possível atualizar agora. Exibindo cache salvo em ${formatSyncDate(state.updatedAt)}.`
        );
        if (manual) {
          showExtToast("Falha na atualização. Mantendo base em cache.", "warn");
        }
      } else {
        state.allItems = getFallbackItems();
        state.mode = "fallback";
        setBanner(
          "Modo demonstração offline: exibindo normas oficiais verificadas da Legislação Compilada.",
          { showRetry: true }
        );
      }
    } finally {
      state.loading = false;
      state.refreshing = false;
      state.progressText = "";
      renderPopup();
      if (state.popupOpen && state.query) {
        maybeFetchMentionedYears(state.query);
      }
    }
  }

  // =========================================================================
  // Listeners
  // =========================================================================

  if (editorEl) {
    editorEl.addEventListener("mouseup", () => window.setTimeout(captureEditorSelection, 0));
    editorEl.addEventListener("keyup", () => window.setTimeout(captureEditorSelection, 0));
    editorEl.addEventListener("touchend", () => window.setTimeout(captureEditorSelection, 60));

    editorEl.addEventListener("click", (event) => {
      const link =
        event.target && event.target.closest ? event.target.closest("a.pg-inserted-link") : null;
      if (!link) return;
      const safeUrl = sanitizeHttpsUrl(link.getAttribute("href"));
      if (!safeUrl) return;
      event.preventDefault();
      window.open(safeUrl, "_blank", "noopener,noreferrer");
    });
  }

  document.addEventListener("selectionchange", () => {
    if (!editorEl || state.popupOpen) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    if (editorEl.contains(sel.anchorNode)) {
      captureEditorSelection();
    }
  });

  if (owlToolbarBtn) {
    owlToolbarBtn.addEventListener("mousedown", (e) => e.preventDefault());
    owlToolbarBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePopup();
    });
  }

  for (const chip of quickChips) {
    chip.addEventListener("click", () => {
      const phrase = chip.dataset.pgSelect;
      if (phrase) selectPhraseFromChip(phrase);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", resetDraft);
  }

  if (searchInput) {
    let searchTimer = 0;
    searchInput.addEventListener("input", (event) => {
      state.query = event.target.value;
      renderPopup();
      clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => maybeFetchMentionedYears(state.query), 250);
    });
  }

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener("click", () => {
      state.query = "";
      if (searchInput) {
        searchInput.value = "";
        searchInput.focus();
      }
      renderPopup();
    });
  }

  for (const chip of filterChips) {
    chip.addEventListener("click", () => {
      state.origin = chip.dataset.pgOrigin || ORIGINS.ALL;
      renderPopup();
      if (searchInput) searchInput.focus({ preventScroll: true });
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => syncFromApi({ manual: true }));
  }

  if (retryLiveBtn) {
    retryLiveBtn.addEventListener("click", () => syncFromApi({ manual: true }));
  }

  if (stateRetryBtn) {
    stateRetryBtn.addEventListener("click", () => syncFromApi({ manual: true }));
  }

  for (const fmtBtn of root.querySelectorAll("[data-pg-cmd]")) {
    fmtBtn.addEventListener("mousedown", (e) => e.preventDefault());
    fmtBtn.addEventListener("click", () => {
      const cmd = fmtBtn.dataset.pgCmd;
      if (!editorEl || !cmd) return;
      editorEl.focus();
      try {
        document.execCommand(cmd, false, null);
      } catch {
        // ignora em navegadores sem suporte a execCommand
      }
    });
  }

  // Fecha o popup automaticamente ao perder o foco (clique fora, tab fora ou janela perder foco)
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!state.popupOpen || !popupEl) return;
      const target = event.target;
      if (popupEl.contains(target)) return;
      if (owlToolbarBtn && owlToolbarBtn.contains(target)) return;
      closePopup({ restoreFocus: false });
    },
    true
  );

  document.addEventListener("focusin", (event) => {
    if (!state.popupOpen || !popupEl) return;
    const target = event.target;
    if (popupEl.contains(target)) return;
    if (owlToolbarBtn && owlToolbarBtn.contains(target)) return;
    closePopup({ restoreFocus: false });
  });

  window.addEventListener("blur", () => {
    if (state.popupOpen) {
      closePopup({ restoreFocus: false });
    }
  });

  window.addEventListener("resize", () => {
    if (state.popupOpen) positionPopup();
  });

  // Teclado: Alt+Shift+L abre/alterna popup; Escape limpa busca ou fecha; "/" foca busca
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey) {
        const isKeyL =
          event.code === "KeyL" || String(event.key || "").toLowerCase() === "l";
        if (isKeyL) {
          event.preventDefault();
          event.stopPropagation();
          togglePopup();
          return;
        }
      }

      if (!state.popupOpen) return;

      if (event.key === "Escape") {
        event.preventDefault();
        if (state.query && document.activeElement === searchInput) {
          state.query = "";
          if (searchInput) searchInput.value = "";
          renderPopup();
        } else {
          closePopup({ restoreFocus: true });
        }
      } else if (event.key === "/" && document.activeElement !== searchInput) {
        event.preventDefault();
        if (searchInput) searchInput.focus();
      }
    },
    true
  );

  // Inicialização (popup começa fechado; API pré-carrega em segundo plano)
  updateSelectionUI();
  updateLinksCounter();
  renderPopup();
  syncFromApi({ manual: false });
})();
