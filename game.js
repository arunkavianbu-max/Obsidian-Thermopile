(() => {
  "use strict";

  /**
   * Core configuration for Obsidian Thermopile.
   */
  const CONFIG = {
    backgroundColor: "#08070c",
    maxDeltaTime: 0.05, // Clamp dt to 50ms to prevent large jumps on tab switch
    lavaHeightRatio: 0.14,
    emberCount: 55,
    sparkCount: 28,
    smokeCount: 22,
  };

  /**
   * Central mutable game state, structured for future phases.
   */
  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    lastTimestamp: 0,
    elapsed: 0,
    isRunning: false,
    background: {
      embers: [],
      sparks: [],
      smoke: [],
      initialized: false,
    },
  };

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas ? canvas.getContext("2d") : null;

  /**
   * Resize the canvas to match the viewport and devicePixelRatio.
   */
  function resizeCanvas() {
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    state.dpr = dpr;
    state.width = width;
    state.height = height;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!state.background.initialized) {
      initBackgroundParticles();
      state.background.initialized = true;
    }
  }

  /**
   * Initialize volcanic particle pools (embers, sparks, smoke).
   */
  function initBackgroundParticles() {
    const { width, height } = state;
    const bg = state.background;
    bg.embers = [];
    bg.sparks = [];
    bg.smoke = [];

    for (let i = 0; i < CONFIG.emberCount; i++) {
      bg.embers.push(createEmber(width, height, true));
    }
    for (let i = 0; i < CONFIG.sparkCount; i++) {
      bg.sparks.push(createSpark(width, height, true));
    }
    for (let i = 0; i < CONFIG.smokeCount; i++) {
      bg.smoke.push(createSmoke(width, height, true));
    }
  }

  function createEmber(width, height, randomY = false) {
    const lavaY = height * (1 - CONFIG.lavaHeightRatio);
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : lavaY + Math.random() * 20,
      vx: (Math.random() - 0.5) * 18,
      vy: -(25 + Math.random() * 45),
      size: 1.2 + Math.random() * 2.6,
      alpha: 0.4 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      swaySpeed: 1.5 + Math.random() * 2.5,
      hue: 15 + Math.random() * 28, // Red-orange to amber
    };
  }

  function createSpark(width, height, randomY = false) {
    const lavaY = height * (1 - CONFIG.lavaHeightRatio);
    return {
      x: Math.random() * width,
      y: randomY ? lavaY - Math.random() * (height * 0.35) : lavaY + 4,
      vx: (Math.random() - 0.5) * 70,
      vy: -(90 + Math.random() * 140),
      life: randomY ? Math.random() : 0,
      maxLife: 0.6 + Math.random() * 0.9,
      size: 1 + Math.random() * 1.8,
    };
  }

  function createSmoke(width, height, randomY = false) {
    const lavaY = height * (1 - CONFIG.lavaHeightRatio);
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * lavaY : lavaY - 10,
      vx: (Math.random() - 0.5) * 12,
      vy: -(14 + Math.random() * 20),
      radius: 24 + Math.random() * 42,
      alpha: 0.04 + Math.random() * 0.07,
      growth: 6 + Math.random() * 8,
    };
  }

  /**
   * Update volcanic background particles.
   * @param {number} dt
   */
  function updateBackground(dt) {
    const { width, height, elapsed } = state;
    const bg = state.background;

    for (let i = 0; i < bg.embers.length; i++) {
      const e = bg.embers[i];
      e.x += (e.vx + Math.sin(elapsed * e.swaySpeed + e.phase) * 14) * dt;
      e.y += e.vy * dt;
      if (e.y < -10 || e.x < -20 || e.x > width + 20) {
        bg.embers[i] = createEmber(width, height, false);
      }
    }

    for (let i = 0; i < bg.sparks.length; i++) {
      const s = bg.sparks[i];
      s.life += dt;
      s.vy += 120 * dt; // Slight gravity
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life >= s.maxLife || s.y > height) {
        bg.sparks[i] = createSpark(width, height, false);
      }
    }

    for (let i = 0; i < bg.smoke.length; i++) {
      const sm = bg.smoke[i];
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.radius += sm.growth * dt;
      if (sm.y < -sm.radius * 2) {
        bg.smoke[i] = createSmoke(width, height, false);
      }
    }
  }

  /**
   * Update game simulation by delta time (seconds).
   * @param {number} dt
   */
  function update(dt) {
    state.elapsed += dt;
    updateBackground(dt);
  }

  /**
   * Render the volcanic quarry background.
   */
  function renderBackground() {
    const { width, height, elapsed } = state;
    const lavaY = height * (1 - CONFIG.lavaHeightRatio);

    // 1. Atmospheric volcanic sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, "#08070c");
    skyGrad.addColorStop(0.55, "#170b0f");
    skyGrad.addColorStop(0.85, "#3a130c");
    skyGrad.addColorStop(1, "#5c1b09");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Pulsing atmospheric orange horizon glow
    const glowPulse = 0.85 + 0.15 * Math.sin(elapsed * 1.4);
    const horizonGlow = ctx.createRadialGradient(
      width * 0.5,
      lavaY,
      width * 0.05,
      width * 0.5,
      lavaY,
      width * 0.75
    );
    horizonGlow.addColorStop(0, `rgba(255, 110, 30, ${0.28 * glowPulse})`);
    horizonGlow.addColorStop(0.5, `rgba(210, 50, 15, ${0.14 * glowPulse})`);
    horizonGlow.addColorStop(1, "rgba(8, 7, 12, 0)");
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, width, height);

    // 3. Far dark rocky mountains
    drawMountainLayer(width, height, lavaY, 0.42, "#120c14", [
      [0, 0.65],
      [0.12, 0.36],
      [0.24, 0.48],
      [0.38, 0.25],
      [0.52, 0.44],
      [0.67, 0.22],
      [0.81, 0.4],
      [0.93, 0.28],
      [1, 0.55],
    ]);

    // 4. Mid-ground volcanic quarry ridges
    drawMountainLayer(width, height, lavaY, 0.58, "#19121c", [
      [0, 0.72],
      [0.09, 0.52],
      [0.21, 0.63],
      [0.33, 0.44],
      [0.47, 0.58],
      [0.6, 0.39],
      [0.74, 0.55],
      [0.88, 0.42],
      [1, 0.64],
    ]);

    // 5. Smoke plumes rising behind foreground cliffs
    const bg = state.background;
    for (let i = 0; i < bg.smoke.length; i++) {
      const sm = bg.smoke[i];
      const grad = ctx.createRadialGradient(sm.x, sm.y, 0, sm.x, sm.y, sm.radius);
      grad.addColorStop(0, `rgba(42, 32, 34, ${sm.alpha})`);
      grad.addColorStop(0.6, `rgba(26, 20, 24, ${sm.alpha * 0.5})`);
      grad.addColorStop(1, "rgba(18, 14, 18, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Obsidian rocks and framing quarry cliffs
    drawObsidianCliffs(width, height, lavaY);

    // 7. Glowing red and orange lava
    drawLava(width, height, lavaY, elapsed);

    // 8. Floating embers
    for (let i = 0; i < bg.embers.length; i++) {
      const e = bg.embers[i];
      const flicker = 0.65 + 0.35 * Math.sin(elapsed * 6 + e.phase);
      ctx.fillStyle = `hsla(${e.hue}, 100%, 60%, ${e.alpha * flicker})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 9. Bright sparks
    for (let i = 0; i < bg.sparks.length; i++) {
      const s = bg.sparks[i];
      const lifeRatio = 1 - s.life / s.maxLife;
      ctx.fillStyle = `rgba(255, 220, 120, ${lifeRatio})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * lifeRatio, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMountainLayer(width, height, lavaY, baseScale, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, lavaY + 10);
    for (let i = 0; i < points.length; i++) {
      const px = points[i][0] * width;
      const py = height * points[i][1] * baseScale + height * (1 - baseScale) * 0.35;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(width, lavaY + 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawObsidianCliffs(width, height, lavaY) {
    // Left obsidian cliff
    ctx.fillStyle = "#100e17";
    ctx.beginPath();
    ctx.moveTo(0, lavaY + 12);
    ctx.lineTo(0, height * 0.28);
    ctx.lineTo(width * 0.08, height * 0.34);
    ctx.lineTo(width * 0.13, height * 0.52);
    ctx.lineTo(width * 0.19, height * 0.64);
    ctx.lineTo(width * 0.22, lavaY + 12);
    ctx.closePath();
    ctx.fill();

    // Left cliff obsidian facet highlight
    ctx.fillStyle = "#221d30";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.28);
    ctx.lineTo(width * 0.08, height * 0.34);
    ctx.lineTo(width * 0.05, height * 0.56);
    ctx.lineTo(0, height * 0.5);
    ctx.closePath();
    ctx.fill();

    // Right obsidian cliff
    ctx.fillStyle = "#100e17";
    ctx.beginPath();
    ctx.moveTo(width, lavaY + 12);
    ctx.lineTo(width, height * 0.24);
    ctx.lineTo(width * 0.91, height * 0.32);
    ctx.lineTo(width * 0.86, height * 0.5);
    ctx.lineTo(width * 0.79, height * 0.65);
    ctx.lineTo(width * 0.76, lavaY + 12);
    ctx.closePath();
    ctx.fill();

    // Right cliff obsidian facet highlight
    ctx.fillStyle = "#221d30";
    ctx.beginPath();
    ctx.moveTo(width, height * 0.24);
    ctx.lineTo(width * 0.91, height * 0.32);
    ctx.lineTo(width * 0.94, height * 0.55);
    ctx.lineTo(width, height * 0.48);
    ctx.closePath();
    ctx.fill();

    // Foreground obsidian rock outcrops near lava
    ctx.fillStyle = "#14111c";
    drawRockOutcrop(width * 0.28, lavaY + 8, 65, 38);
    drawRockOutcrop(width * 0.64, lavaY + 8, 82, 46);
  }

  function drawRockOutcrop(cx, baseY, w, h) {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.5, baseY);
    ctx.lineTo(cx - w * 0.25, baseY - h * 0.8);
    ctx.lineTo(cx + w * 0.05, baseY - h);
    ctx.lineTo(cx + w * 0.35, baseY - h * 0.55);
    ctx.lineTo(cx + w * 0.5, baseY);
    ctx.closePath();
    ctx.fill();
  }

  function drawLava(width, height, lavaY, elapsed) {
    const lavaGrad = ctx.createLinearGradient(0, lavaY, 0, height);
    lavaGrad.addColorStop(0, "#ffae2b");
    lavaGrad.addColorStop(0.22, "#ff5511");
    lavaGrad.addColorStop(0.65, "#b81d08");
    lavaGrad.addColorStop(1, "#520904");

    ctx.fillStyle = lavaGrad;
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, lavaY);

    const step = 24;
    for (let x = 0; x <= width + step; x += step) {
      const wave =
        Math.sin(x * 0.015 + elapsed * 2.2) * 3.5 +
        Math.cos(x * 0.032 - elapsed * 1.6) * 2;
      ctx.lineTo(x, lavaY + wave);
    }

    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Bright molten surface highlight
    ctx.strokeStyle = "rgba(255, 225, 130, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= width + step; x += step) {
      const wave =
        Math.sin(x * 0.015 + elapsed * 2.2) * 3.5 +
        Math.cos(x * 0.032 - elapsed * 1.6) * 2;
      if (x === 0) ctx.moveTo(x, lavaY + wave);
      else ctx.lineTo(x, lavaY + wave);
    }
    ctx.stroke();
  }

  /**
   * Render the current frame to the 2D canvas.
   */
  function render() {
    if (!ctx) return;

    renderBackground();
  }

  /**
   * Main requestAnimationFrame loop.
   * @param {number} timestamp
   */
  function loop(timestamp) {
    if (!state.isRunning) return;

    if (state.lastTimestamp === 0) {
      state.lastTimestamp = timestamp;
    }

    const rawDt = (timestamp - state.lastTimestamp) / 1000;
    const dt = Math.min(rawDt, CONFIG.maxDeltaTime);
    state.lastTimestamp = timestamp;

    update(dt);
    render();

    window.requestAnimationFrame(loop);
  }

  /**
   * Initialize canvas, event listeners, and start the game loop.
   */
  function init() {
    if (!canvas || !ctx) {
      console.error("Obsidian Thermopile: #gameCanvas or 2D context unavailable.");
      return;
    }

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    state.isRunning = true;
    window.requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
