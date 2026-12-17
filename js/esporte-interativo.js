/**
 * Interatividade do Ecossistema Esportivo Aberto em luthiano.com:
 * 1. Pipeline interativo de privacidade (.fit -> fit2cal -> Free FIT Viewer -> workout-heatmap)
 * 2. Simulador ao vivo de evento do Google Calendar gerado pelo fit2cal
 * 3. Painel de controle, telemetria acumulada e contrato de privacidade ao vivo do workout-heatmap
 *
 * 100% client-side, zero dependências, acessível por teclado e respeita prefers-reduced-motion.
 */
(function () {
  'use strict';

  const WORKOUT_JSON_URL =
    'https://gist.githubusercontent.com/luthiano/c6a232fa334877be33cf05fc4cf7255c/raw/workouts.json';

  const SPORT_LABELS = {
    run: { emoji: '🏃‍♂️', label: 'Corrida', color: '#009aab' },
    ride: { emoji: '🚴', label: 'Ciclismo', color: '#1b6ca8' },
    walk: { emoji: '🚶', label: 'Caminhada', color: '#2ea88e' },
    strength: { emoji: '🏋️', label: 'Musculação', color: '#d97706' },
    row: { emoji: '🚣', label: 'Remo', color: '#6366f1' },
    swim: { emoji: '🏊', label: 'Natação', color: '#0ea5e9' },
    hike: { emoji: '🥾', label: 'Trilha', color: '#16a34a' },
    yoga: { emoji: '🧘', label: 'Ioga', color: '#a855f7' },
    hiit: { emoji: '🔥', label: 'HIIT', color: '#ef4444' },
    other: { emoji: '🏅', label: 'Outros', color: '#64748b' }
  };

  /* =========================================================================
     1. Pipeline Interativo do Ecossistema Esportivo
     ========================================================================= */
  const PIPELINE_STAGES = {
    drive: {
      badge: 'Etapa 1 · Origem privada',
      title: 'Relógio / App → Pasta privada no Google Drive™',
      text: 'Seus arquivos .fit (Amazfit®/Zepp®, Garmin®, COROS®, Polar® ou Suunto®) ficam armazenados apenas na sua própria pasta privada do Google Drive™.',
      privacy: 'Privacidade: arquivo bruto 100% sob sua custódia; nenhum terceiro tem acesso.',
      ctaLabel: 'Ver como o fit2cal lê essa pasta ↓',
      ctaHref: '#fit2cal'
    },
    viewer: {
      badge: 'Etapa 2 · Inspeção detalhada local',
      title: 'Free FIT Viewer → Telemetria rica em 1 clique',
      text: 'Ao clicar no anexo .fit do evento na Agenda ou no Drive, o Free FIT Viewer decodifica o binário direto na memória do navegador com KPIs, zonas Z1–Z5 e silhueta vetorial.',
      privacy: 'Privacidade: processamento 100% client-side, zero upload para servidor.',
      ctaLabel: 'Ir para o Free FIT Viewer ↓',
      ctaHref: '#free-fit-viewer'
    },
    fit2cal: {
      badge: 'Etapa 2 · Automação self-hosted',
      title: 'fit2cal (Google Apps Script) → Agenda + Gist anônimo',
      text: 'Lê novos .fit a cada 30 min sem duplicatas, cria eventos com emoji e anexo .fit na sua Agenda e publica 1x/dia apenas o resumo anônimo (data, minutos, km, modalidade) em um Gist.',
      privacy: 'Privacidade: roda na sua conta Google; GPS bruto nunca entra na descrição nem no Gist.',
      ctaLabel: 'Testar simulador do fit2cal ↓',
      ctaHref: '#fit2cal'
    },    
    heatmap: {
      badge: 'Etapa 4 · Vitrine pública ao vivo',
      title: 'workout-heatmap → Consistência anual sem expor sua rotina',
      text: 'Web Component estático que lê o workouts.json do Gist para renderizar sua grade de consistência no site pessoal, Notion ou README do GitHub — sem backend.',
      privacy: 'Privacidade: expõe apenas agregados diários (zero mapa, zero endereço, zero horário exato).',
      ctaLabel: 'Explorar dados reais ao vivo ↓',
      ctaHref: '#workout-heatmap'
    }
  };

  function initPipeline() {
    const nodes = document.querySelectorAll('[data-pipe-stage]');
    const detailBadge = document.getElementById('pipe-detail-badge');
    const detailTitle = document.getElementById('pipe-detail-title');
    const detailText = document.getElementById('pipe-detail-text');
    const detailPrivacy = document.getElementById('pipe-detail-privacy');
    const detailCta = document.getElementById('pipe-detail-cta');

    if (!nodes.length || !detailTitle) return;

    function selectStage(stageKey) {
      const info = PIPELINE_STAGES[stageKey];
      if (!info) return;

      nodes.forEach((btn) => {
        const active = btn.dataset.pipeStage === stageKey;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      if (detailBadge) detailBadge.textContent = info.badge;
      detailTitle.textContent = info.title;
      if (detailText) detailText.textContent = info.text;
      if (detailPrivacy) detailPrivacy.textContent = info.privacy;
      if (detailCta) {
        detailCta.textContent = info.ctaLabel;
        detailCta.setAttribute('href', info.ctaHref);
      }
    }

    nodes.forEach((btn) => {
      btn.addEventListener('click', () => selectStage(btn.dataset.pipeStage));
    });

    selectStage('fit2cal');
  }

  /* =========================================================================
     2. Simulador Interativo do fit2cal (Evento Google Calendar + Gist diff)
     ========================================================================= */
  const FIT2CAL_SAMPLES = {
    run: {
      file: '2026-12-16_corrida_zona2.fit',
      title: '🏃‍♂️ Corrida · 10,0 km (52 min)',
      when: 'Quarta, 16 de dezembro · 05:30 – 06:22',
      locationArea: 'Beira-Mar, Fortaleza - CE (exemplo ilustrativo)',
      locationOff: '',
      metrics: 'Ritmo médio: 5:12 /km · Zona aeróbica (Z2) · Ganho alt.: 38 m',
      badge: 'Outdoor · modo area',
      gistJson: '"2026-12-16": { "count": 1, "minutes": 52, "km": 10, "types": ["run"] }'
    },
    strength: {
      file: '2026-12-15_musculacao_indoor.fit',
      title: '🏋️ Musculação · 53 min',
      when: 'Terça, 15 de dezembro · 06:15 – 07:08',
      locationArea: 'Sem GPS (indoor · local mantido vazio por padrão)',
      locationOff: '',
      metrics: 'Treino indoor · Duração ativa: 53 min · Anexo .fit vinculado',
      badge: 'Indoor · Sem GPS',
      gistJson: '"2026-12-15": { "count": 1, "minutes": 53, "km": 0, "types": ["strength"] }'
    },
    ride: {
      file: '2026-12-12_ciclismo_litoral.fit',
      title: '🚴 Ciclismo · 32,4 km (1h 10min)',
      when: 'Sábado, 12 de dezembro · 06:00 – 07:10',
      locationArea: 'Meireles, Fortaleza - CE (exemplo ilustrativo)',
      locationOff: '',
      metrics: 'Vel. média: 27,8 km/h · Idempotente via fitFileId',
      badge: 'Outdoor · Anexo Drive',
      gistJson: '"2026-12-12": { "count": 1, "minutes": 70, "km": 32.4, "types": ["ride"] }'
    }
  };

  function initFit2CalSimulator() {
    const sampleBtns = document.querySelectorAll('[data-f2c-sample]');
    const privacyToggle = document.getElementById('f2c-privacy-toggle');
    const elFile = document.getElementById('f2c-sim-file');
    const elBadge = document.getElementById('f2c-sim-badge');
    const elTitle = document.getElementById('f2c-sim-title');
    const elWhen = document.getElementById('f2c-sim-when');
    const elLocRow = document.getElementById('f2c-sim-loc-row');
    const elLoc = document.getElementById('f2c-sim-loc');
    const elMetrics = document.getElementById('f2c-sim-metrics');
    const elAttach = document.getElementById('f2c-sim-attach');
    const elGist = document.getElementById('f2c-sim-gist');

    if (!sampleBtns.length || !elTitle) return;

    let currentKey = 'run';
    let locMode = 'area';

    function renderSample() {
      const s = FIT2CAL_SAMPLES[currentKey] || FIT2CAL_SAMPLES.run;
      sampleBtns.forEach((b) => {
        const active = b.dataset.f2cSample === currentKey;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      if (elFile) elFile.textContent = s.file;
      if (elBadge) elBadge.textContent = s.badge;
      elTitle.textContent = s.title;
      if (elWhen) elWhen.textContent = s.when;

      const locText = locMode === 'area' ? s.locationArea : s.locationOff;
      if (elLocRow && elLoc) {
        if (locText) {
          elLocRow.hidden = false;
          elLoc.textContent = locText;
        } else {
          elLocRow.hidden = true;
        }
      }

      if (elMetrics) elMetrics.textContent = s.metrics;
      if (elAttach) elAttach.textContent = s.file;
      if (elGist) elGist.textContent = s.gistJson;
    }

    sampleBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentKey = btn.dataset.f2cSample;
        renderSample();
      });
    });

    if (privacyToggle) {
      privacyToggle.addEventListener('click', () => {
        locMode = locMode === 'area' ? 'off' : 'area';
        privacyToggle.setAttribute('aria-pressed', locMode === 'off' ? 'true' : 'false');
        privacyToggle.textContent =
          locMode === 'area' ? 'Local: modo area (bairro)' : 'Local: oculto (off)';
        renderSample();
      });
    }

    renderSample();
  }

  /* =========================================================================
     3. Showcase Ao Vivo do workout-heatmap (Dados reais do Gist)
     ========================================================================= */
  function formatPtDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return iso || '—';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }

  function formatInt(n) {
    return Math.round(Number(n) || 0).toLocaleString('pt-BR');
  }

  function initWorkoutHeatmapShowcase() {
    const widget = document.getElementById('luthiano-live-heatmap');
    const statusBadge = document.getElementById('wh-live-status');
    const statusText = document.getElementById('wh-live-status-text');
    const snippetEl = document.getElementById('wh-live-snippet');
    const copyBtn = document.getElementById('wh-copy-snippet-btn');
    const copyFeedback = document.getElementById('wh-copy-feedback');

    const kpiRange = document.getElementById('wh-kpi-range');
    const kpiDays = document.getElementById('wh-kpi-days');
    const kpiWorkouts = document.getElementById('wh-kpi-workouts');
    const kpiHours = document.getElementById('wh-kpi-hours');
    const kpiKm = document.getElementById('wh-kpi-km');
    const mixBar = document.getElementById('wh-modality-bar');
    const mixLegend = document.getElementById('wh-modality-legend');
    const sampleJsonEl = document.getElementById('wh-privacy-sample-json');

    if (!widget) return;

    const state = {
      palette: widget.getAttribute('palette') || 'teal',
      metric: widget.getAttribute('metric') || 'minutes',
      theme: widget.getAttribute('theme') || 'light',
      lang: widget.getAttribute('lang') || 'pt-BR'
    };

    function updateSnippet() {
      if (!snippetEl) return;
      snippetEl.textContent =
        `<script type="module" src="https://luthiano.com/workout-heatmap/workout-heatmap.js"><\/script>\n` +
        `<workout-heatmap\n` +
        `  src="${WORKOUT_JSON_URL}"\n` +
        `  palette="${state.palette}"\n` +
        `  metric="${state.metric}"\n` +
        `  theme="${state.theme}"\n` +
        `  lang="${state.lang}"\n` +
        `  show-totals="true"\n` +
        `  show-controls="true"\n` +
        `></workout-heatmap>`;
    }

    function syncControlGroup(attrName, value) {
      state[attrName] = value;
      widget.setAttribute(attrName, value);
      if (attrName === 'lang') {
        widget.setAttribute(
          'title',
          value === 'en'
            ? 'Live Workouts · Luthiano Vasconcelos'
            : 'Treinos reais · Luthiano Vasconcelos'
        );
      }
      document.querySelectorAll(`[data-wh-attr="${attrName}"]`).forEach((btn) => {
        const active = btn.dataset.whVal === value;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      updateSnippet();
    }

    document.querySelectorAll('[data-wh-attr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncControlGroup(btn.dataset.whAttr, btn.dataset.whVal);
      });
    });

    if (copyBtn && snippetEl) {
      copyBtn.addEventListener('click', async () => {
        const text = snippetEl.textContent || '';
        try {
          await navigator.clipboard.writeText(text);
          if (copyFeedback) {
            copyFeedback.textContent = 'Snippet copiado!';
            setTimeout(() => {
              copyFeedback.textContent = '';
            }, 2500);
          }
        } catch {
          if (copyFeedback) copyFeedback.textContent = 'Selecione e copie o código acima.';
        }
      });
    }

    updateSnippet();

    // Carrega o mesmo workouts.json (cacheado pelo navegador) para telemetria acumulada + prova de privacidade
    fetch(WORKOUT_JSON_URL, { cache: 'default' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const daysObj = data && typeof data.days === 'object' ? data.days : {};
        const dates = Object.keys(daysObj).sort();
        if (!dates.length) throw new Error('JSON sem dias ativos');

        let totalWorkouts = 0;
        let totalMinutes = 0;
        let totalKm = 0;
        const sportCounts = {};

        for (const d of dates) {
          const entry = daysObj[d];
          if (!entry) continue;
          totalWorkouts += Number(entry.count) || 0;
          totalMinutes += Number(entry.minutes) || 0;
          totalKm += Number(entry.km) || 0;

          if (entry.byType && typeof entry.byType === 'object') {
            for (const [sp, sub] of Object.entries(entry.byType)) {
              sportCounts[sp] = (sportCounts[sp] || 0) + (Number(sub?.count) || 1);
            }
          } else if (Array.isArray(entry.types)) {
            for (const sp of entry.types) {
              sportCounts[sp] = (sportCounts[sp] || 0) + 1;
            }
          }
        }

        const firstYear = dates[0].slice(0, 4);
        const lastDate = dates[dates.length - 1];
        const lastYear = lastDate.slice(0, 4);
        const totalHours = Math.round(totalMinutes / 60);

        if (statusBadge) {
          statusBadge.classList.remove('is-loading', 'is-fallback');
          statusBadge.classList.add('is-live');
        }
        if (statusText) {
          const upd = data.updatedAt ? ` · Atualizado em ${formatPtDate(data.updatedAt)}` : '';
          statusText.textContent = `Ao vivo via GitHub Gist · ${formatInt(dates.length)} dias ativos${upd}`;
        }

        if (kpiRange) kpiRange.textContent = `${firstYear}–${lastYear}`;
        if (kpiDays) kpiDays.textContent = `${formatInt(dates.length)} dias ativos`;
        if (kpiWorkouts) kpiWorkouts.textContent = formatInt(totalWorkouts);
        if (kpiHours) kpiHours.textContent = `${formatInt(totalHours)} h`;
        if (kpiKm) kpiKm.textContent = `${formatInt(totalKm)} km`;

        // Barra proporcional de modalidades (top 4 + demais)
        if (mixBar && mixLegend) {
          const sortedSports = Object.entries(sportCounts).sort((a, b) => b[1] - a[1]);
          const sumSessions = sortedSports.reduce((acc, [, v]) => acc + v, 0) || 1;
          const top = sortedSports.slice(0, 4);
          const restCount = sortedSports.slice(4).reduce((acc, [, v]) => acc + v, 0);
          if (restCount > 0) {
            const otherIdx = top.findIndex(([k]) => k === 'other');
            if (otherIdx >= 0) top[otherIdx][1] += restCount;
            else top.push(['other', restCount]);
          }

          mixBar.innerHTML = '';
          mixLegend.innerHTML = '';

          top.forEach(([key, count]) => {
            const meta = SPORT_LABELS[key] || SPORT_LABELS.other;
            const pct = Math.max(2, Math.round((count / sumSessions) * 100));

            const seg = document.createElement('span');
            seg.className = 'wh-mix-seg';
            seg.style.width = `${pct}%`;
            seg.style.background = meta.color;
            seg.title = `${meta.label}: ${formatInt(count)} sessões (${pct}%)`;
            mixBar.appendChild(seg);

            const item = document.createElement('span');
            item.className = 'wh-mix-item';
            const dot = document.createElement('i');
            dot.style.background = meta.color;
            item.appendChild(dot);
            item.appendChild(
              document.createTextNode(`${meta.emoji} ${meta.label} (${pct}%)`)
            );
            mixLegend.appendChild(item);
          });
        }

        // Prova real do contrato de privacidade: exibe o último dia ativo do Gist
        if (sampleJsonEl) {
          const sample = {
            version: data.version || 1,
            source: data.source || 'fit2cal',
            timezone: data.timezone || 'America/Fortaleza',
            updatedAt: data.updatedAt || lastDate,
            days: {
              [lastDate]: daysObj[lastDate]
            }
          };
          sampleJsonEl.textContent = JSON.stringify(sample, null, 2);
        }
      })
      .catch(() => {
        if (statusBadge) {
          statusBadge.classList.remove('is-loading');
          statusBadge.classList.add('is-fallback');
        }
        if (statusText) {
          statusText.textContent = 'Gist indisponível no momento — recarregue para tentar novamente';
        }
      });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initPipeline();
    initFit2CalSimulator();
    initWorkoutHeatmapShowcase();
  });
})();
