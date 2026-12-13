/**
 * Coruja Interativa em SVG puro (#009aab) — luthiano.com
 *
 * Recursos:
 * - Manipula diretamente os atributos `cx`/`cy` das duas pupilas no SVG vetorial
 *   com interpolação suave (lerp em requestAnimationFrame) dentro de elipse segura.
 * - Piscadas orgânicas em intervalos aleatórios (com piscadas duplas ocasionais)
 *   usando atributos geométricos SVG (`ry` e `r`) para total compatibilidade cross-browser.
 * - Modo cochilo após inatividade (~6,8s): pálpebras tranquilas + `zZz` vetorial flutuante;
 *   desperta suavemente ao mover o cursor, clicar, tocar ou interagir com o playground.
 * - Desativação automática e reativa quando `prefers-reduced-motion: reduce` estiver ativo.
 * - Zero dependências externas, 100% compatível com GitHub Pages.
 */
(() => {
  "use strict";

  const LEFT_EYE = { cx: 53.5, cy: 36 };
  const RIGHT_EYE = { cx: 74.5, cy: 36 };
  const EYE_RY_OPEN = 8.2;
  const PUPIL_R_OPEN = 4.1;
  const MAX_OFFSET_X = 3.0;
  const MAX_OFFSET_Y = 2.65;
  const EYE_SMOOTH_SPEED = 11; // independente de FPS (monitor 60Hz/120Hz/144Hz)
  const SLEEP_CLOSE_SPEED = 5.5;
  const SLEEP_OPEN_SPEED = 14;
  const IDLE_SLEEP_MS = 6800;

  const owls = Array.from(document.querySelectorAll("svg.interactive-owl"));
  if (owls.length === 0) return;

  const statusEls = Array.from(document.querySelectorAll("[data-owl-status]"));
  for (const el of statusEls) {
    const initial = (el.textContent || "").trim();
    if (initial && !el.dataset.awakeLabel) el.dataset.awakeLabel = initial;
  }
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const instances = owls
    .map((svg) => {
      const eyeL = svg.querySelector(".owl-eye-left");
      const eyeR = svg.querySelector(".owl-eye-right");
      const pupilL = svg.querySelector(".owl-pupil-left");
      const pupilR = svg.querySelector(".owl-pupil-right");
      const lidL = svg.querySelector(".owl-sleep-lid-left");
      const lidR = svg.querySelector(".owl-sleep-lid-right");
      if (!eyeL || !eyeR || !pupilL || !pupilR) return null;

      return {
        svg,
        eyeL,
        eyeR,
        pupilL,
        pupilR,
        lidL,
        lidR,
        curX: 0,
        curY: 0,
        targetX: 0,
        targetY: 0,
        openness: 1, // 1 = olhos abertos, 0 = fechados
        sleepBlend: 0, // 0 = acordada, 1 = dormindo
      };
    })
    .filter(Boolean);

  if (instances.length === 0) return;

  let pointer = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.4, active: false };
  let isSleeping = false;
  let lastActivityAt = performance.now();
  let lastFrameAt = performance.now();
  let rafId = 0;
  let blinkTimer = 0;
  let idleTimer = 0;
  let blinkAnim = null; // { start, duration, followUp }
  let running = false;

  function setStatusText(mode) {
    for (const el of statusEls) {
      el.dataset.state = mode;
      const pill = el.closest(".owl-status-pill");
      if (pill) pill.dataset.state = mode;
      if (mode === "sleeping") {
        el.textContent = "Cochilando · mova o mouse para acordar";
      } else if (mode === "reduced") {
        el.textContent = "Modo estático (movimento reduzido ativo)";
      } else if (mode === "react") {
        el.textContent = "Norma vinculada!";
      } else {
        el.textContent =
          el.dataset.awakeLabel || "De olho · pausa de 7s para cochilar";
      }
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
    inst.eyeL.setAttribute("ry", String(EYE_RY_OPEN));
    inst.eyeR.setAttribute("ry", String(EYE_RY_OPEN));
    inst.pupilL.setAttribute("cx", String(LEFT_EYE.cx));
    inst.pupilL.setAttribute("cy", String(LEFT_EYE.cy));
    inst.pupilL.setAttribute("r", String(PUPIL_R_OPEN));
    inst.pupilR.setAttribute("cx", String(RIGHT_EYE.cx));
    inst.pupilR.setAttribute("cy", String(RIGHT_EYE.cy));
    inst.pupilR.setAttribute("r", String(PUPIL_R_OPEN));
    if (inst.lidL) inst.lidL.setAttribute("opacity", "0");
    if (inst.lidR) inst.lidR.setAttribute("opacity", "0");
  }

  function renderInstance(inst) {
    const pxL = (LEFT_EYE.cx + inst.curX).toFixed(2);
    const pyL = (LEFT_EYE.cy + inst.curY).toFixed(2);
    const pxR = (RIGHT_EYE.cx + inst.curX).toFixed(2);
    const pyR = (RIGHT_EYE.cy + inst.curY).toFixed(2);

    // Abertura efetiva combina piscada e sono
    const effectiveOpen = Math.max(0, inst.openness * (1 - inst.sleepBlend));
    const eyeRy = (EYE_RY_OPEN * effectiveOpen).toFixed(2);
    const pupilR = (PUPIL_R_OPEN * Math.min(1, effectiveOpen * 1.25)).toFixed(2);
    const lidOpacity = inst.sleepBlend > 0.35 ? Math.min(1, (inst.sleepBlend - 0.35) / 0.55) : 0;

    inst.eyeL.setAttribute("ry", eyeRy);
    inst.eyeR.setAttribute("ry", eyeRy);
    inst.pupilL.setAttribute("cx", pxL);
    inst.pupilL.setAttribute("cy", pyL);
    inst.pupilL.setAttribute("r", pupilR);
    inst.pupilR.setAttribute("cx", pxR);
    inst.pupilR.setAttribute("cy", pyR);
    inst.pupilR.setAttribute("r", pupilR);

    if (inst.lidL) inst.lidL.setAttribute("opacity", lidOpacity.toFixed(2));
    if (inst.lidR) inst.lidR.setAttribute("opacity", lidOpacity.toFixed(2));
  }

  function computeTargetForInstance(inst) {
    if (!pointer.active || isSleeping) {
      inst.targetX = 0;
      inst.targetY = 0;
      return;
    }

    const rect = inst.svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Centro aproximado dos olhos no viewport (y ≈ 36/128 = 0.281)
    const originX = rect.left + rect.width * 0.5;
    const originY = rect.top + rect.height * (36 / 128);

    const dx = pointer.x - originX;
    const dy = pointer.y - originY;
    const dist = Math.hypot(dx, dy);

    if (dist < 1) {
      inst.targetX = 0;
      inst.targetY = 0;
      return;
    }

    // Curva suave: olhar sutil de perto, limite elíptico limpo de longe
    const strength = Math.tanh(dist / 220);
    const angle = Math.atan2(dy, dx);
    inst.targetX = Math.cos(angle) * MAX_OFFSET_X * strength;
    inst.targetY = Math.sin(angle) * MAX_OFFSET_Y * strength;
  }

  function triggerBlink(allowDouble = true) {
    if (!running || isSleeping) return;
    blinkAnim = {
      start: performance.now(),
      duration: 145,
      followUp: allowDouble && Math.random() < 0.22,
    };
  }

  function scheduleNextBlink() {
    clearTimeout(blinkTimer);
    if (!running) return;
    const delay = 3500 + Math.random() * 3000;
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
      // Leve piscada natural ao despertar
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
        }, 125);
      }
      return 1;
    }

    // Curva orgânica: fecha rápido (0..0.4), segura breve (0.4..0.52), abre suave (0.52..1)
    if (t < 0.4) {
      const k = t / 0.4;
      return 1 - k * k;
    }
    if (t < 0.52) {
      return 0.05;
    }
    const k = (t - 0.52) / 0.48;
    return 0.05 + 0.95 * (1 - (1 - k) * (1 - k));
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

  function onOwlReact() {
    if (!running) return;
    wakeUp(true);
    setStatusText("react");
    for (const inst of instances) {
      inst.svg.classList.add("is-reacting");
      window.setTimeout(() => inst.svg.classList.remove("is-reacting"), 550);
    }
    window.setTimeout(() => {
      if (running && !isSleeping) setStatusText("awake");
    }, 1800);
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
  window.addEventListener("owl:react", onOwlReact);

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

  // Clique direto na coruja protagonista acorda ou pisca com simpatia
  for (const inst of instances) {
    inst.svg.addEventListener("click", () => {
      if (!running) return;
      if (isSleeping) {
        wakeUp(true);
      } else {
        lastActivityAt = performance.now();
        triggerBlink(true);
      }
    });
  }

  // Inicialização respeitando prefers-reduced-motion
  if (reducedMotionQuery.matches) {
    stop(true);
  } else {
    start();
  }
})();
