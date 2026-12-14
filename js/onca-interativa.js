/**
 * Onça-Pintada Interativa em SVG (Free FIT Viewer) — luthiano.com
 *
 * Recursos:
 * - Preserva a logomarca oficial do Free FIT Viewer em alta fidelidade (viewBox 256x256)
 *   com órbitas oculares vetoriais recortadas por clipPath, pupilas felinas animadas
 *   e ponto de brilho especular.
 * - Acompanha suavemente o ponteiro do mouse (lerp independente de FPS em requestAnimationFrame).
 * - Piscadas orgânicas em intervalos naturais (com piscadas duplas ocasionais).
 * - Modo cochilo após 7 segundos com o ponteiro parado: pálpebras felinas baixam suavemente
 *   e surge o `zZz` vetorial flutuante; desperta imediatamente ao mover o mouse, clicar ou tocar.
 * - Respeita `prefers-reduced-motion: reduce` de forma reativa.
 * - Zero dependências externas, 100% compatível com GitHub Pages.
 */
(() => {
  "use strict";

  const LEFT_EYE = { cx: 88.5, cy: 110.2 };
  const RIGHT_EYE = { cx: 166.5, cy: 110.2 };
  const GLINT_OFFSET = { dx: -1.7, dy: -1.7 };
  const MAX_OFFSET_X = 4.6;
  const MAX_OFFSET_Y = 3.0;
  const EYE_SMOOTH_SPEED = 11;
  const SLEEP_CLOSE_SPEED = 5.2;
  const SLEEP_OPEN_SPEED = 14;
  const IDLE_SLEEP_MS = 7000;

  // Deslocamento vertical das pálpebras superiores (de totalmente abertas a fechadas)
  const LID_OPEN_Y = -16.5;
  const LID_CLOSED_Y = 0;

  const jaguars = Array.from(document.querySelectorAll("svg.interactive-jaguar"));
  if (jaguars.length === 0) return;

  const statusEls = Array.from(document.querySelectorAll("[data-jaguar-status]"));
  for (const el of statusEls) {
    const initial = (el.textContent || "").trim();
    if (initial && !el.dataset.awakeLabel) el.dataset.awakeLabel = initial;
  }

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const instances = jaguars
    .map((svg) => {
      const pupilL = svg.querySelector(".jaguar-pupil-left");
      const pupilR = svg.querySelector(".jaguar-pupil-right");
      const glintL = svg.querySelector(".jaguar-glint-left");
      const glintR = svg.querySelector(".jaguar-glint-right");
      const upperLidL = svg.querySelector(".jaguar-upper-lid-left");
      const upperLidR = svg.querySelector(".jaguar-upper-lid-right");
      const sleepLidL = svg.querySelector(".jaguar-sleep-lid-left");
      const sleepLidR = svg.querySelector(".jaguar-sleep-lid-right");
      if (!pupilL || !pupilR || !upperLidL || !upperLidR) return null;

      return {
        svg,
        pupilL,
        pupilR,
        glintL,
        glintR,
        upperLidL,
        upperLidR,
        sleepLidL,
        sleepLidR,
        curX: 0,
        curY: 0,
        targetX: 0,
        targetY: 0,
        openness: 1,
        sleepBlend: 0,
      };
    })
    .filter(Boolean);

  if (instances.length === 0) return;

  let pointer = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5, active: false };
  let isSleeping = false;
  let lastActivityAt = performance.now();
  let lastFrameAt = performance.now();
  let rafId = 0;
  let blinkTimer = 0;
  let idleTimer = 0;
  let blinkAnim = null;
  let running = false;

  function setStatusText(mode) {
    for (const el of statusEls) {
      el.dataset.state = mode;
      const pill = el.closest(".fit-status-pill");
      if (pill) pill.dataset.state = mode;
      if (mode === "sleeping") {
        el.textContent = "Cochilando · mova o mouse para acordar";
      } else if (mode === "reduced") {
        el.textContent = "Modo estático (movimento reduzido ativo)";
      } else {
        el.textContent =
          el.dataset.awakeLabel || "De olho · pausa de 7s para cochilar";
      }
    }
  }

  function setPupilPosition(inst, ox, oy, glintOpacity) {
    const lx = (LEFT_EYE.cx + ox).toFixed(2);
    const ly = (LEFT_EYE.cy + oy).toFixed(2);
    const rx = (RIGHT_EYE.cx + ox).toFixed(2);
    const ry = (RIGHT_EYE.cy + oy).toFixed(2);

    inst.pupilL.setAttribute("cx", lx);
    inst.pupilL.setAttribute("cy", ly);
    inst.pupilR.setAttribute("cx", rx);
    inst.pupilR.setAttribute("cy", ry);

    if (inst.glintL) {
      inst.glintL.setAttribute("cx", (LEFT_EYE.cx + ox + GLINT_OFFSET.dx).toFixed(2));
      inst.glintL.setAttribute("cy", (LEFT_EYE.cy + oy + GLINT_OFFSET.dy).toFixed(2));
      inst.glintL.setAttribute("opacity", glintOpacity.toFixed(2));
    }
    if (inst.glintR) {
      inst.glintR.setAttribute("cx", (RIGHT_EYE.cx + ox + GLINT_OFFSET.dx).toFixed(2));
      inst.glintR.setAttribute("cy", (RIGHT_EYE.cy + oy + GLINT_OFFSET.dy).toFixed(2));
      inst.glintR.setAttribute("opacity", glintOpacity.toFixed(2));
    }
  }

  function applyStaticRest(inst) {
    inst.curX = 0;
    inst.curY = 0;
    inst.targetX = 0;
    inst.targetY = 0;
    inst.openness = 1;
    inst.sleepBlend = 0;
    inst.svg.classList.remove("is-sleeping", "is-reacting");
    setPupilPosition(inst, 0, 0, 0.86);
    inst.upperLidL.setAttribute("transform", `translate(0 ${LID_OPEN_Y})`);
    inst.upperLidR.setAttribute("transform", `translate(0 ${LID_OPEN_Y})`);
    if (inst.sleepLidL) inst.sleepLidL.setAttribute("opacity", "0");
    if (inst.sleepLidR) inst.sleepLidR.setAttribute("opacity", "0");
  }

  function renderInstance(inst) {
    const effectiveOpen = Math.max(0, Math.min(1, inst.openness * (1 - inst.sleepBlend)));
    const closedRatio = 1 - effectiveOpen;
    const lidY = (LID_OPEN_Y + (LID_CLOSED_Y - LID_OPEN_Y) * closedRatio).toFixed(2);
    const glintOpacity = Math.max(0, Math.min(0.86, effectiveOpen * 0.92 - 0.06));
    const sleepLidOpacity =
      inst.sleepBlend > 0.4 ? Math.min(1, (inst.sleepBlend - 0.4) / 0.5) : 0;

    setPupilPosition(inst, inst.curX, inst.curY, glintOpacity);
    inst.upperLidL.setAttribute("transform", `translate(0 ${lidY})`);
    inst.upperLidR.setAttribute("transform", `translate(0 ${lidY})`);

    if (inst.sleepLidL) inst.sleepLidL.setAttribute("opacity", sleepLidOpacity.toFixed(2));
    if (inst.sleepLidR) inst.sleepLidR.setAttribute("opacity", sleepLidOpacity.toFixed(2));
  }

  function computeTargetForInstance(inst) {
    if (!pointer.active || isSleeping) {
      inst.targetX = 0;
      inst.targetY = 0;
      return;
    }

    const rect = inst.svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Centro aproximado da linha dos olhos no viewport (y ≈ 111 / 256 = 0.4336)
    const originX = rect.left + rect.width * 0.5;
    const originY = rect.top + rect.height * (111 / 256);

    const dx = pointer.x - originX;
    const dy = pointer.y - originY;
    const dist = Math.hypot(dx, dy);

    if (dist < 1) {
      inst.targetX = 0;
      inst.targetY = 0;
      return;
    }

    const strength = Math.tanh(dist / 220);
    const angle = Math.atan2(dy, dx);
    inst.targetX = Math.cos(angle) * MAX_OFFSET_X * strength;
    inst.targetY = Math.sin(angle) * MAX_OFFSET_Y * strength;
  }

  function triggerBlink(allowDouble = true) {
    if (!running || isSleeping) return;
    blinkAnim = {
      start: performance.now(),
      duration: 155,
      followUp: allowDouble && Math.random() < 0.2,
    };
  }

  function scheduleNextBlink() {
    clearTimeout(blinkTimer);
    if (!running) return;
    const delay = 3600 + Math.random() * 3200;
    blinkTimer = window.setTimeout(() => {
      if (running && !document.hidden && !isSleeping) {
        triggerBlink(true);
      }
      scheduleNextBlink();
    }, delay);
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    if (!running) return;
    idleTimer = window.setTimeout(() => {
      if (running && !document.hidden) {
        enterSleep();
      }
    }, IDLE_SLEEP_MS);
  }

  function enterSleep() {
    if (isSleeping) return;
    isSleeping = true;
    for (const inst of instances) {
      inst.svg.classList.add("is-sleeping");
    }
    setStatusText("sleeping");
  }

  function wakeUp(withQuickBlink = false) {
    lastActivityAt = performance.now();
    resetIdleTimer();
    if (isSleeping) {
      isSleeping = false;
      for (const inst of instances) {
        inst.svg.classList.remove("is-sleeping");
      }
      setStatusText("awake");
      window.setTimeout(() => {
        if (running && !isSleeping) triggerBlink(false);
      }, 240);
    } else if (withQuickBlink) {
      triggerBlink(false);
    }
  }

  function updateBlink(now) {
    if (!blinkAnim) return 1;
    const elapsed = now - blinkAnim.start;
    const t = elapsed / blinkAnim.duration;

    if (t >= 1) {
      const shouldDouble = blinkAnim.followUp;
      blinkAnim = null;
      if (shouldDouble) {
        window.setTimeout(() => {
          if (running && !isSleeping) triggerBlink(false);
        }, 130);
      }
      return 1;
    }

    if (t < 0.4) {
      const k = t / 0.4;
      return 1 - k * k;
    }
    if (t < 0.54) {
      return 0.02;
    }
    const k = (t - 0.54) / 0.46;
    return 0.02 + 0.98 * (1 - (1 - k) * (1 - k));
  }

  function tick(now) {
    if (!running) return;
    if (reducedMotionQuery.matches) {
      stop(true);
      return;
    }

    const dtSec = Math.min(0.12, Math.max(0.001, (now - lastFrameAt) / 1000));
    lastFrameAt = now;

    if (!isSleeping && now - lastActivityAt >= IDLE_SLEEP_MS) {
      enterSleep();
    }

    const blinkOpenness = updateBlink(now);
    const eyeAlpha = 1 - Math.exp(-EYE_SMOOTH_SPEED * dtSec);
    const sleepAlpha = 1 - Math.exp(-(isSleeping ? SLEEP_CLOSE_SPEED : SLEEP_OPEN_SPEED) * dtSec);

    for (const inst of instances) {
      computeTargetForInstance(inst);

      inst.curX += (inst.targetX - inst.curX) * eyeAlpha;
      inst.curY += (inst.targetY - inst.curY) * eyeAlpha;
      inst.openness = blinkOpenness;

      const sleepTarget = isSleeping ? 1 : 0;
      inst.sleepBlend += (sleepTarget - inst.sleepBlend) * sleepAlpha;
      if (Math.abs(sleepTarget - inst.sleepBlend) < 0.005) {
        inst.sleepBlend = sleepTarget;
      }

      renderInstance(inst);
    }

    rafId = window.requestAnimationFrame(tick);
  }

  function onPointerMove(event) {
    if (!running) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
    wakeUp(false);
  }

  function onTouchStart(event) {
    if (!running) return;
    const touch = event.touches && event.touches[0];
    if (touch) {
      pointer.x = touch.clientX;
      pointer.y = touch.clientY;
      pointer.active = true;
    }
    wakeUp(false);
  }

  function onUserActivity() {
    if (!running) return;
    wakeUp(false);
  }

  function start() {
    if (running || reducedMotionQuery.matches) return;
    running = true;
    isSleeping = false;
    lastActivityAt = performance.now();
    lastFrameAt = performance.now();
    setStatusText("awake");
    scheduleNextBlink();
    resetIdleTimer();
    rafId = window.requestAnimationFrame(tick);
  }

  function stop(forReducedMotion = false) {
    running = false;
    cancelAnimationFrame(rafId);
    clearTimeout(blinkTimer);
    clearTimeout(idleTimer);
    blinkAnim = null;
    isSleeping = false;
    if (forReducedMotion) {
      for (const inst of instances) applyStaticRest(inst);
      setStatusText("reduced");
    }
  }

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onUserActivity, { passive: true });
  window.addEventListener("keydown", onUserActivity, { passive: true });
  window.addEventListener("touchstart", onTouchStart, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop(false);
    } else if (!reducedMotionQuery.matches) {
      start();
    }
  });

  const handleMotionPrefChange = (event) => {
    if (event.matches) {
      stop(true);
    } else {
      start();
    }
  };

  if (typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", handleMotionPrefChange);
  } else if (typeof reducedMotionQuery.addListener === "function") {
    reducedMotionQuery.addListener(handleMotionPrefChange);
  }

  for (const inst of instances) {
    inst.svg.addEventListener("click", () => {
      if (!running) return;
      if (isSleeping) {
        wakeUp(true);
      } else {
        lastActivityAt = performance.now();
        resetIdleTimer();
        triggerBlink(true);
      }
    });
  }

  if (reducedMotionQuery.matches) {
    stop(true);
  } else {
    start();
  }
})();
