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
  }

  /**
   * Update game simulation by delta time (seconds).
   * @param {number} dt
   */
  function update(dt) {
    state.elapsed += dt;
  }

  /**
   * Render the current frame to the 2D canvas.
   */
  function render() {
    if (!ctx) return;

    const { width, height, elapsed } = state;

    // Clear background
    ctx.fillStyle = CONFIG.backgroundColor;
    ctx.fillRect(0, 0, width, height);

    // Subtle thermal grid
    ctx.strokeStyle = CONFIG.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += CONFIG.gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += CONFIG.gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Central thermopile core pulse (Phase 1 initialization visual)
    const cx = width / 2;
    const cy = height / 2;
    const pulse = 0.85 + 0.15 * Math.sin(elapsed * 2.2);
    const radius = Math.min(width, height) * 0.08 * pulse;

    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 2.2);
    gradient.addColorStop(0, "rgba(255, 140, 50, 0.85)");
    gradient.addColorStop(0.45, "rgba(210, 60, 20, 0.35)");
    gradient.addColorStop(1, "rgba(11, 11, 16, 0)");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Title & status overlay
    ctx.fillStyle = "rgba(230, 225, 220, 0.85)";
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("OBSIDIAN THERMOPILE", cx, cy + radius * 2.6 + 24);

    ctx.fillStyle = "rgba(230, 225, 220, 0.45)";
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    ctx.fillText("Phase 1 — Canvas & Loop Initialized", cx, cy + radius * 2.6 + 44);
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
