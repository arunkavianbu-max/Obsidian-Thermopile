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
    player: {
      width: 32,
      height: 48,
      moveSpeed: 280,
      accel: 2600,
      decel: 3000,
      jumpVelocity: -560,
      gravity: 1380,
      maxFallSpeed: 900,
      coyoteTime: 0.1,
      jumpBufferTime: 0.1,
      landDuration: 0.14,
    },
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
    gameOver: false,
    input: {
      left: false,
      right: false,
      jump: false,
    },
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1, // 1 = right, -1 = left
      onGround: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      animState: "idle", // idle | walk | jump | fall | land
      animTime: 0,
      landTimer: 0,
      initialized: false,
    },
    platforms: [],
    effects: {
      dust: [],
    },
    hazards: {
      spikes: [],
      lavaPools: [],
      fallingRocks: [],
      movingHazards: [],
      rockSpawnTimer: 1.5,
    },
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

    buildPlatforms(width, height);

    if (!state.background.initialized) {
      initBackgroundParticles();
      state.background.initialized = true;
    }

    if (!state.player.initialized) {
      const startPlat = state.platforms[0];
      state.player.x = startPlat.x + startPlat.w * 0.5;
      state.player.y = startPlat.y - CONFIG.player.height;
      state.player.onGround = true;
      state.player.initialized = true;
    }
  }

  /**
   * Build obsidian platforms (large, small, floating, elevated, with gaps).
   * @param {number} width
   * @param {number} height
   */
  function buildPlatforms(width, height) {
    const baseY = height * (1 - CONFIG.lavaHeightRatio) - 20;

    state.platforms = [
      // Large starting platform (left)
      { x: width * 0.03, y: baseY, w: width * 0.22, h: 24, type: "large" },
      // Small stepping-stone platform over gap
      { x: width * 0.30, y: baseY - 35, w: Math.max(76, width * 0.08), h: 20, type: "small" },
      // Floating mid-air platform
      { x: width * 0.43, y: baseY - 105, w: Math.max(100, width * 0.11), h: 20, type: "floating" },
      // Large central obsidian bridge
      { x: width * 0.58, y: baseY - 45, w: width * 0.20, h: 24, type: "large" },
      // Elevated upper platform
      { x: width * 0.72, y: baseY - 155, w: Math.max(110, width * 0.13), h: 20, type: "elevated" },
      // Small high-right platform
      { x: width * 0.87, y: baseY - 95, w: Math.max(80, width * 0.09), h: 20, type: "small" },
    ];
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
   * Update player physics, platform collision, and animation state.
   * @param {number} dt
   */
  function updatePlayer(dt) {
    const p = state.player;
    const cfg = CONFIG.player;
    const halfW = cfg.width * 0.5;
    const lavaY = state.height * (1 - CONFIG.lavaHeightRatio);

    // Horizontal movement with smooth acceleration & deceleration
    let moveDir = 0;
    if (state.input.left) moveDir -= 1;
    if (state.input.right) moveDir += 1;

    const targetVx = moveDir * cfg.moveSpeed;
    if (moveDir !== 0) {
      p.facing = moveDir;
      const step = cfg.accel * dt;
      if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + step);
      else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - step);
    } else {
      const step = cfg.decel * dt;
      if (p.vx > 0) p.vx = Math.max(0, p.vx - step);
      else if (p.vx < 0) p.vx = Math.min(0, p.vx + step);
    }

    // Coyote time & jump buffering
    if (p.onGround) {
      p.coyoteTimer = cfg.coyoteTime;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (p.jumpBufferTimer > 0) {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    // Execute jump if buffered and within coyote time
    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = cfg.jumpVelocity;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.landTimer = 0;
    }

    // Gravity with terminal velocity clamp
    p.vy = Math.min(cfg.maxFallSpeed, p.vy + cfg.gravity * dt);

    // 1. Horizontal integration & solid platform collision
    p.x += p.vx * dt;
    if (p.x < halfW) {
      p.x = halfW;
      p.vx = 0;
    } else if (p.x > state.width - halfW) {
      p.x = state.width - halfW;
      p.vx = 0;
    }

    for (let i = 0; i < state.platforms.length; i++) {
      const plat = state.platforms[i];
      if (
        p.x + halfW > plat.x &&
        p.x - halfW < plat.x + plat.w &&
        p.y + cfg.height > plat.y &&
        p.y < plat.y + plat.h
      ) {
        if (p.vx > 0) {
          p.x = plat.x - halfW;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = plat.x + plat.w + halfW;
          p.vx = 0;
        }
      }
    }

    // 2. Vertical integration & solid platform collision
    const wasOnGround = p.onGround;
    p.onGround = false;
    p.y += p.vy * dt;

    if (p.y < 0) {
      p.y = 0;
      if (p.vy < 0) p.vy = 0;
    }

    for (let i = 0; i < state.platforms.length; i++) {
      const plat = state.platforms[i];
      if (
        p.x + halfW > plat.x &&
        p.x - halfW < plat.x + plat.w &&
        p.y + cfg.height > plat.y &&
        p.y < plat.y + plat.h
      ) {
        if (p.vy >= 0) {
          p.y = plat.y - cfg.height;
          if (!wasOnGround && p.vy > 120) {
            p.landTimer = cfg.landDuration;
            spawnLandingDust(p.x, p.y + cfg.height);
          }
          p.vy = 0;
          p.onGround = true;
        } else if (p.vy < 0) {
          p.y = plat.y + plat.h;
          p.vy = 0;
        }
      }
    }

    // Respawn on starting platform if player falls into lava
    if (p.y > lavaY + 24) {
      const startPlat = state.platforms[0];
      p.x = startPlat.x + startPlat.w * 0.5;
      p.y = startPlat.y - cfg.height;
      p.vx = 0;
      p.vy = 0;
      p.onGround = true;
      p.landTimer = 0;
    }

    // Animation state machine
    if (p.landTimer > 0) {
      p.landTimer = Math.max(0, p.landTimer - dt);
      p.animState = "land";
    } else if (!p.onGround) {
      p.animState = p.vy < 0 ? "jump" : "fall";
    } else if (Math.abs(p.vx) > 12) {
      p.animState = "walk";
    } else {
      p.animState = "idle";
    }

    p.animTime += dt;
  }

  /**
   * Spawn small dust particles when the player lands on a platform.
   * @param {number} x
   * @param {number} y
   */
  function spawnLandingDust(x, y) {
    const count = 7;
    for (let i = 0; i < count; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      state.effects.dust.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - 2,
        vx: dir * (28 + Math.random() * 55),
        vy: -(18 + Math.random() * 35),
        radius: 2.2 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.14,
      });
    }
    // Cap dust array to keep performance constant
    if (state.effects.dust.length > 40) {
      state.effects.dust.splice(0, state.effects.dust.length - 40);
    }
  }

  /**
   * Update transient visual effects (landing dust).
   * @param {number} dt
   */
  function updateEffects(dt) {
    const dust = state.effects.dust;
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        dust.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.92;
      d.vy += 45 * dt;
    }
  }

  /**
   * Update game simulation by delta time (seconds).
   * @param {number} dt
   */
  function update(dt) {
    state.elapsed += dt;
    updateBackground(dt);
    updatePlayer(dt);
    updateEffects(dt);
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
   * Render all obsidian platforms with crystalline bevels and warm rim highlights.
   */
  function renderPlatforms() {
    for (let i = 0; i < state.platforms.length; i++) {
      const plat = state.platforms[i];

      // Subtle under-glow for floating/elevated platforms
      if (plat.type === "floating" || plat.type === "elevated") {
        ctx.fillStyle = "rgba(255, 110, 30, 0.14)";
        ctx.fillRect(plat.x + 4, plat.y + plat.h, plat.w - 8, 6);
      }

      // Main obsidian body
      ctx.fillStyle = "#161321";
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

      // Faceted inner bevel
      ctx.fillStyle = "#241f35";
      ctx.fillRect(plat.x + 3, plat.y + 3, plat.w - 6, plat.h - 7);

      // Top rim highlight for clear platform readability
      ctx.fillStyle = plat.type === "floating" ? "#48e0e8" : "rgba(255, 140, 55, 0.65)";
      ctx.fillRect(plat.x, plat.y, plat.w, 2.5);
    }
  }

  /**
   * Render the adventurer character with state-driven animations.
   * Consistent appearance across all five levels.
   */
  function renderPlayer() {
    const p = state.player;
    const cfg = CONFIG.player;
    const t = p.animTime;

    const centerX = p.x;
    const bottomY = p.y + cfg.height;

    // Animation transforms
    let scaleX = 1;
    let scaleY = 1;
    let bobY = 0;
    let lean = 0;
    let legSwing = 0;
    let armSwing = 0;
    let cloakLift = 0;

    switch (p.animState) {
      case "idle":
        bobY = Math.sin(t * 3.2) * 1.5;
        cloakLift = Math.sin(t * 2.4) * 1.5;
        break;
      case "walk": {
        const speedRatio = Math.min(1, Math.abs(p.vx) / CONFIG.player.moveSpeed);
        bobY = Math.abs(Math.sin(t * 11)) * -3 * speedRatio;
        lean = 0.09 * speedRatio;
        legSwing = Math.sin(t * 11) * 7.5 * speedRatio;
        armSwing = -Math.sin(t * 11) * 6.5 * speedRatio;
        cloakLift = (3 + Math.sin(t * 11) * 2) * speedRatio;
        break;
      }
      case "jump": {
        const lift = Math.min(1, Math.abs(p.vy) / 560);
        scaleX = 1 - 0.08 * lift;
        scaleY = 1 + 0.09 * lift;
        legSwing = 4 * lift;
        armSwing = -7 * lift;
        cloakLift = 7 * lift;
        break;
      }
      case "fall": {
        const drop = Math.min(1, Math.abs(p.vy) / 700);
        scaleX = 1 - 0.05 * drop;
        scaleY = 1 + 0.05 * drop;
        legSwing = -3 * drop;
        armSwing = -9;
        cloakLift = -6 - 3 * drop;
        break;
      }
      case "land": {
        const landRatio = p.landTimer / cfg.landDuration;
        scaleX = 1 + 0.16 * landRatio;
        scaleY = 1 - 0.16 * landRatio;
        cloakLift = 4 * landRatio;
        break;
      }
    }

    ctx.save();
    ctx.translate(centerX, bottomY);
    ctx.scale(p.facing * scaleX, scaleY);
    ctx.rotate(lean);

    // Subtle cyan-amber aura so the character is always readable against dark obsidian
    const aura = ctx.createRadialGradient(0, -24, 4, 0, -24, 34);
    aura.addColorStop(0, "rgba(72, 224, 232, 0.22)");
    aura.addColorStop(1, "rgba(72, 224, 232, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -24, 34, 0, Math.PI * 2);
    ctx.fill();

    // Warm orange glow when near the lava surface
    const lavaY = state.height * (1 - CONFIG.lavaHeightRatio);
    const distToLava = Math.max(0, lavaY - bottomY);
    if (distToLava < 140) {
      const heat = 1 - distToLava / 140;
      const lavaGlow = ctx.createRadialGradient(0, -10, 2, 0, -10, 38);
      lavaGlow.addColorStop(0, `rgba(255, 115, 30, ${0.38 * heat})`);
      lavaGlow.addColorStop(1, "rgba(255, 80, 10, 0)");
      ctx.fillStyle = lavaGlow;
      ctx.beginPath();
      ctx.arc(0, -10, 38, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flowing explorer cloak (back)
    ctx.fillStyle = "#b8292f";
    ctx.beginPath();
    ctx.moveTo(-4, -34 + bobY);
    ctx.lineTo(-15 - cloakLift * 0.6, -12 + bobY - cloakLift * 0.3);
    ctx.lineTo(-6, -10 + bobY);
    ctx.closePath();
    ctx.fill();

    // Back leg
    ctx.fillStyle = "#262335";
    ctx.fillRect(-5 - legSwing * 0.5, -14, 6, 14);
    // Back boot
    ctx.fillStyle = "#d99b43";
    ctx.fillRect(-5 - legSwing * 0.5, -4, 7, 4);

    // Front leg
    ctx.fillStyle = "#343047";
    ctx.fillRect(-1 + legSwing * 0.5, -14, 6, 14);
    // Front boot
    ctx.fillStyle = "#f2b857";
    ctx.fillRect(-1 + legSwing * 0.5, -4, 7, 4);

    // Thermopile core pack on back (glowing cyan)
    ctx.fillStyle = "#1b2636";
    ctx.fillRect(-10, -32 + bobY, 6, 14);
    ctx.fillStyle = "#48e0e8";
    ctx.fillRect(-9, -29 + bobY, 3, 8);

    // Torso / adventurer tunic
    ctx.fillStyle = "#d9383a";
    ctx.fillRect(-7, -34 + bobY, 14, 20);
    // Gold belt
    ctx.fillStyle = "#f2b857";
    ctx.fillRect(-7, -18 + bobY, 14, 3);

    // Head & helmet/hood
    ctx.fillStyle = "#e8dfd5";
    ctx.beginPath();
    ctx.arc(0, -40 + bobY, 8, 0, Math.PI * 2);
    ctx.fill();

    // Explorer hood/brim
    ctx.fillStyle = "#b8292f";
    ctx.beginPath();
    ctx.arc(-1, -41 + bobY, 8.5, Math.PI * 0.85, Math.PI * 2.05);
    ctx.fill();

    // Glowing cyan visor/eye
    ctx.fillStyle = "#48e0e8";
    ctx.fillRect(2, -42 + bobY, 5, 3);

    // Front arm
    ctx.fillStyle = "#e8dfd5";
    ctx.save();
    ctx.translate(1, -31 + bobY);
    ctx.rotate((armSwing * Math.PI) / 180 * 4);
    ctx.fillRect(-2, 0, 5, 13);
    ctx.restore();

    ctx.restore();
  }

  /**
   * Render transient visual effects (landing dust particles).
   */
  function renderEffects() {
    const dust = state.effects.dust;
    for (let i = 0; i < dust.length; i++) {
      const d = dust[i];
      const alpha = (1 - d.life / d.maxLife) * 0.65;
      ctx.fillStyle = `rgba(210, 195, 185, ${alpha})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius * (1 + d.life * 1.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Render the current frame to the 2D canvas.
   */
  function render() {
    if (!ctx) return;

    renderBackground();
    renderPlatforms();
    renderEffects();
    renderPlayer();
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
   * Handle keyboard input for player movement and jumping.
   * @param {KeyboardEvent} e
   * @param {boolean} isDown
   */
  function handleKey(e, isDown) {
    switch (e.code) {
      case "ArrowLeft":
      case "KeyA":
        state.input.left = isDown;
        break;
      case "ArrowRight":
      case "KeyD":
        state.input.right = isDown;
        break;
      case "ArrowUp":
      case "KeyW":
      case "Space":
        if (isDown && !state.input.jump) {
          state.player.jumpBufferTimer = CONFIG.player.jumpBufferTime;
        }
        state.input.jump = isDown;
        if (isDown) e.preventDefault();
        break;
    }
  }

  /**
   * Clear all active input flags (e.g., when window loses focus).
   */
  function resetInput() {
    state.input.left = false;
    state.input.right = false;
    state.input.jump = false;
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
    window.addEventListener("keydown", (e) => handleKey(e, true));
    window.addEventListener("keyup", (e) => handleKey(e, false));
    window.addEventListener("blur", resetInput);

    state.isRunning = true;
    window.requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
