(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const WIDTH = 960;
  const HEIGHT = 540;
  const GRAVITY = 1180;
  const keys = new Set();
  const platforms = [
    { x: 0, y: 468, w: 230, h: 72 },
    { x: 276, y: 407, w: 166, h: 133 },
    { x: 487, y: 346, w: 176, h: 194 },
    { x: 708, y: 397, w: 145, h: 143 },
    { x: 878, y: 452, w: 82, h: 88 }
  ];
  const collectibles = [
    { x: 145, y: 420, found: false },
    { x: 332, y: 360, found: false },
    { x: 417, y: 360, found: false },
    { x: 542, y: 299, found: false },
    { x: 628, y: 299, found: false },
    { x: 757, y: 350, found: false }
  ];
  const hazards = [
    { x: 354, y: 386, range: 48, phase: 0.3 },
    { x: 572, y: 325, range: 55, phase: 2.2 },
    { x: 772, y: 376, range: 38, phase: 4.1 }
  ];
  const player = {
    x: 48, y: 416, w: 25, h: 43, vx: 0, vy: 0,
    speed: 235, acceleration: 1450, friction: 1750, jump: 510,
    onGround: false, facing: 1, invulnerable: 0, walkTime: 0, idleTime: 0
  };
  const game = { lives: 3, collected: 0, state: "playing", time: 0, lastTime: 0 };
  const lanterns = [58, 244, 458, 680, 865, 934];

  function resizeCanvas() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(WIDTH * ratio);
    canvas.height = Math.round(HEIGHT * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function resetGame() {
    game.lives = 3;
    game.collected = 0;
    game.state = "playing";
    game.time = 0;
    for (const gem of collectibles) gem.found = false;
    placePlayerAtStart();
  }

  function placePlayerAtStart() {
    player.x = 48;
    player.y = 416;
    player.vx = 0;
    player.vy = 0;
    player.onGround = false;
    player.walkTime = 0;
    player.idleTime = 0;
    player.invulnerable = 1.2;
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", " ", "a", "d", "w", "r"].includes(key)) {
      event.preventDefault();
    }
    keys.add(key);
    if (key === "r") resetGame();
    if ((key === " " || key === "arrowup" || key === "w") && game.state === "playing" && player.onGround) {
      player.vy = -player.jump;
      player.onGround = false;
    }
    if (game.state !== "playing" && (key === " " || key === "enter")) resetGame();
  }

  function handleKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function bindTouchControls() {
    document.querySelectorAll(".touch-controls button").forEach((button) => {
      const key = button.dataset.key.toLowerCase();
      const press = (event) => {
        event.preventDefault();
        keys.add(key);
        if (key === "space" && game.state === "playing" && player.onGround) {
          player.vy = -player.jump;
          player.onGround = false;
        }
      };
      const release = () => keys.delete(key);
      button.addEventListener("pointerdown", press);
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("pointerleave", release);
    });
  }

  function update(delta) {
    if (game.state !== "playing") return;
    game.time += delta;
    player.invulnerable = Math.max(0, player.invulnerable - delta);

    const left = keys.has("arrowleft") || keys.has("a");
    const right = keys.has("arrowright") || keys.has("d");
    const direction = (right ? 1 : 0) - (left ? 1 : 0);
    if (direction !== 0) {
      player.vx += direction * player.acceleration * delta;
      player.vx = Math.max(-player.speed, Math.min(player.speed, player.vx));
      player.facing = direction;
    } else if (player.vx > 0) {
      player.vx = Math.max(0, player.vx - player.friction * delta);
    } else if (player.vx < 0) {
      player.vx = Math.min(0, player.vx + player.friction * delta);
    }

    const previousX = player.x;
    player.x += player.vx * delta;
    for (const platform of platforms) {
      const verticalOverlap = player.y + player.h > platform.y && player.y < platform.y + platform.h;
      if (!verticalOverlap || player.x + player.w <= platform.x || player.x >= platform.x + platform.w) continue;
      if (player.vx > 0 && previousX + player.w <= platform.x) {
        player.x = platform.x - player.w;
        player.vx = 0;
      } else if (player.vx < 0 && previousX >= platform.x + platform.w) {
        player.x = platform.x + platform.w;
        player.vx = 0;
      }
    }
    if (player.x < 0) {
      player.x = 0;
      player.vx = 0;
    } else if (player.x > WIDTH - player.w) {
      player.x = WIDTH - player.w;
      player.vx = 0;
    }

    const previousBottom = player.y + player.h;
    const previousTop = player.y;
    player.vy += GRAVITY * delta;
    player.y += player.vy * delta;
    player.onGround = false;

    for (const platform of platforms) {
      const overlapsPlatform = player.x + player.w > platform.x && player.x < platform.x + platform.w;
      if (!overlapsPlatform) continue;
      const bottom = player.y + player.h;
      if (player.vy >= 0 && previousBottom <= platform.y && bottom >= platform.y) {
        player.y = platform.y - player.h;
        player.vy = 0;
        player.onGround = true;
        break;
      }
      if (player.vy < 0 && previousTop >= platform.y + platform.h && player.y <= platform.y + platform.h) {
        player.y = platform.y + platform.h;
        player.vy = 0;
        break;
      }
    }

    if (player.onGround && Math.abs(player.vx) > 8) {
      player.walkTime += delta * Math.min(Math.abs(player.vx) / player.speed, 1);
      player.idleTime = 0;
    } else {
      player.idleTime += delta;
    }

    for (const gem of collectibles) {
      if (!gem.found && Math.hypot(player.x + player.w / 2 - gem.x, player.y + player.h / 2 - gem.y) < 33) {
        gem.found = true;
        game.collected += 1;
      }
    }

    for (const hazard of hazards) {
      const hazardX = hazard.x + Math.sin(game.time * 1.55 + hazard.phase) * hazard.range;
      if (player.invulnerable <= 0 && Math.abs(player.x + player.w / 2 - hazardX) < 20 &&
          Math.abs(player.y + player.h / 2 - (hazard.y - 5)) < 29) {
        game.lives -= 1;
        if (game.lives <= 0) game.state = "lost";
        else placePlayerAtStart();
        break;
      }
    }

    if (player.y > HEIGHT + 50) {
      game.lives -= 1;
      if (game.lives <= 0) game.state = "lost";
      else placePlayerAtStart();
    }

    if (game.collected === collectibles.length && player.x + player.w > 900 && player.y + player.h <= 452) {
      game.state = "won";
    }
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#263e48");
    sky.addColorStop(0.52, "#50665d");
    sky.addColorStop(1, "#b18a59");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const glow = ctx.createRadialGradient(727, 142, 5, 727, 142, 270);
    glow.addColorStop(0, "rgba(255, 215, 142, .48)");
    glow.addColorStop(1, "rgba(255, 215, 142, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(400, 0, 540, 420);
    drawMountains();
    drawPalace();
    drawPines();
    drawClouds();
  }

  function drawMountains() {
    ctx.fillStyle = "#455c57";
    ctx.beginPath();
    ctx.moveTo(0, 332);
    ctx.lineTo(0, 248);
    ctx.lineTo(108, 132);
    ctx.lineTo(186, 233);
    ctx.lineTo(270, 165);
    ctx.lineTo(405, 304);
    ctx.lineTo(520, 195);
    ctx.lineTo(653, 310);
    ctx.lineTo(773, 174);
    ctx.lineTo(960, 311);
    ctx.lineTo(960, 373);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#63776a";
    ctx.beginPath();
    ctx.moveTo(60, 189); ctx.lineTo(108, 132); ctx.lineTo(144, 180); ctx.lineTo(117, 168); ctx.lineTo(102, 188); ctx.lineTo(87, 169); ctx.closePath();
    ctx.moveTo(222, 203); ctx.lineTo(270, 165); ctx.lineTo(320, 217); ctx.lineTo(284, 196); ctx.lineTo(265, 211); ctx.closePath();
    ctx.moveTo(716, 237); ctx.lineTo(773, 174); ctx.lineTo(823, 230); ctx.lineTo(782, 205); ctx.lineTo(765, 223); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(218, 203, 160, .18)";
    ctx.fillRect(0, 326, WIDTH, 56);
  }

  function drawPalace() {
    ctx.fillStyle = "#354b47";
    ctx.fillRect(315, 231, 329, 125);
    ctx.fillRect(282, 250, 395, 16);
    ctx.fillRect(351, 197, 257, 42);
    ctx.fillRect(331, 215, 297, 9);
    ctx.fillRect(376, 174, 207, 27);
    ctx.fillRect(401, 155, 157, 21);
    ctx.fillRect(432, 138, 95, 18);

    ctx.fillStyle = "#839078";
    ctx.fillRect(282, 250, 395, 4);
    ctx.fillRect(351, 197, 257, 4);
    ctx.fillRect(376, 174, 207, 3);
    ctx.fillRect(432, 138, 95, 3);

    for (let x = 340; x <= 611; x += 54) {
      ctx.fillStyle = "#a58b5d";
      ctx.fillRect(x, 273, 12, 72);
      ctx.fillRect(x - 5, 269, 22, 7);
      ctx.fillStyle = "#273b38";
      ctx.fillRect(x + 3, 281, 6, 62);
    }
    ctx.fillStyle = "#243936";
    ctx.fillRect(453, 295, 53, 61);
    ctx.beginPath();
    ctx.arc(479.5, 295, 26.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#d2ae66";
    ctx.fillRect(475, 145, 8, 19);
    ctx.beginPath();
    ctx.arc(479, 142, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPines() {
    const trees = [
      [49, 325, 1.08], [217, 337, .8], [687, 328, 1.1],
      [846, 323, .85], [926, 325, 1.12], [288, 349, .65]
    ];
    for (const [x, y, scale] of trees) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = "#3e5544";
      for (let i = 0; i < 4; i += 1) {
        const top = i * 19;
        ctx.beginPath();
        ctx.moveTo(0, top);
        ctx.lineTo(-22 + i * 2, top + 32);
        ctx.lineTo(22 - i * 2, top + 32);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#776246";
      ctx.fillRect(-3, 57, 6, 16);
      ctx.restore();
    }
  }

  function drawClouds() {
    ctx.fillStyle = "rgba(232, 220, 184, .14)";
    for (const [x, y, scale] of [[160, 94, 1], [570, 82, .7], [833, 113, .9]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, 44 * scale, 8 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 26 * scale, y - 4 * scale, 28 * scale, 9 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTerrain() {
    ctx.fillStyle = "#263a36";
    ctx.fillRect(0, 484, WIDTH, 56);
    ctx.fillStyle = "#4e6250";
    ctx.fillRect(0, 484, WIDTH, 56);
    ctx.fillStyle = "#7e8d68";
    ctx.fillRect(0, 484, WIDTH, 4);
    for (let x = 0; x < WIDTH; x += 27) {
      ctx.fillStyle = x % 2 ? "rgba(215, 183, 107, .11)" : "rgba(10, 31, 28, .18)";
      ctx.fillRect(x, 496, 13, 3);
      ctx.fillRect(x + 8, 512, 16, 2);
    }
  }

  function drawPlatforms() {
    for (const platform of platforms) {
      ctx.fillStyle = "#526957";
      ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
      ctx.fillStyle = "#9c9b73";
      ctx.fillRect(platform.x, platform.y, platform.w, 7);
      ctx.fillStyle = "#75866a";
      ctx.fillRect(platform.x, platform.y + 7, platform.w, 4);
      ctx.fillStyle = "rgba(22, 43, 38, .44)";
      for (let x = platform.x + 14; x < platform.x + platform.w; x += 38) {
        ctx.fillRect(x, platform.y + 24, 2, Math.max(0, platform.h - 30));
      }
      ctx.fillStyle = "rgba(221, 193, 128, .22)";
      ctx.fillRect(platform.x + 4, platform.y + 14, Math.max(0, platform.w - 8), 2);
    }

    for (const x of lanterns) drawLantern(x, 459);
    drawShrine();
  }

  function drawLantern(x, y) {
    ctx.fillStyle = "#88744f";
    ctx.fillRect(x - 2, y - 23, 4, 21);
    ctx.fillStyle = "#d6b66f";
    ctx.fillRect(x - 7, y - 30, 14, 12);
    ctx.fillRect(x - 9, y - 32, 18, 3);
    ctx.fillRect(x - 9, y - 17, 18, 3);
    ctx.fillStyle = "rgba(255, 210, 117, .35)";
    ctx.beginPath();
    ctx.arc(x, y - 24, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe6a3";
    ctx.fillRect(x - 2, y - 28, 4, 8);
  }

  function drawShrine() {
    ctx.fillStyle = "#796e54";
    ctx.fillRect(898, 422, 55, 30);
    ctx.fillStyle = "#c0a76e";
    ctx.fillRect(891, 416, 69, 8);
    ctx.fillRect(903, 410, 45, 6);
    ctx.fillStyle = "#6b795f";
    ctx.fillRect(914, 378, 23, 32);
    ctx.beginPath();
    ctx.arc(925.5, 378, 11.5, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "#d5b568";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(925.5, 377, 19, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.fillStyle = "#f3d37e";
    ctx.shadowColor = "#f3d37e";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(925.5, 378, 5 + Math.sin(game.time * 3) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function drawCollectibles() {
    for (const gem of collectibles) {
      if (gem.found) continue;
      const bob = Math.sin(game.time * 3 + gem.x) * 5;
      ctx.save();
      ctx.translate(gem.x, gem.y + bob);
      ctx.shadowColor = "#8fffc2";
      ctx.shadowBlur = 17;
      ctx.fillStyle = "#a7ffd0";
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(9, -2);
      ctx.lineTo(0, 11);
      ctx.lineTo(-9, -2);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#59bd8a";
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4, -2);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4, -2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHazards() {
    for (const hazard of hazards) {
      const x = hazard.x + Math.sin(game.time * 1.55 + hazard.phase) * hazard.range;
      const flicker = Math.sin(game.time * 11 + hazard.phase) * 2;
      ctx.save();
      ctx.shadowColor = "#ffad63";
      ctx.shadowBlur = 15;
      ctx.fillStyle = "#f29b55";
      ctx.beginPath();
      ctx.moveTo(x, hazard.y + 11);
      ctx.quadraticCurveTo(x - 13, hazard.y + 3, x - 5, hazard.y - 9 - flicker);
      ctx.quadraticCurveTo(x - 2, hazard.y - 4, x, hazard.y - 18 - flicker);
      ctx.quadraticCurveTo(x + 4, hazard.y - 9, x + 7, hazard.y - 14);
      ctx.quadraticCurveTo(x + 16, hazard.y + 2, x, hazard.y + 11);
      ctx.fill();
      ctx.fillStyle = "#ffe4a0";
      ctx.beginPath();
      ctx.ellipse(x, hazard.y + 3, 4, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer() {
    if (player.invulnerable > 0 && Math.floor(game.time * 12) % 2 === 0) return;
    const x = player.x;
    const y = player.y;
    const walking = player.onGround && Math.abs(player.vx) > 8;
    const phase = player.walkTime * 13;
    const stride = walking ? Math.sin(phase) : 0;
    const idleBob = walking ? 0 : Math.sin(player.idleTime * 3) * 0.7;
    const bodyBounce = walking ? Math.abs(Math.sin(phase * 2)) * 1.2 : idleBob;
    ctx.save();
    ctx.translate(x + player.w / 2, y + bodyBounce);
    ctx.scale(player.facing, 1);
    ctx.fillStyle = "rgba(13, 24, 24, .28)";
    ctx.beginPath();
    ctx.ellipse(0, player.h + 2 - bodyBounce, 15 - Math.abs(stride), 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(-7, 23);
    ctx.rotate(walking ? -stride * 0.42 : Math.sin(player.idleTime * 2) * 0.035);
    ctx.fillStyle = "#bd7655";
    ctx.fillRect(-2, -2, 5, 13);
    ctx.restore();
    ctx.save();
    ctx.translate(7, 23);
    ctx.rotate(walking ? stride * 0.42 : -Math.sin(player.idleTime * 2) * 0.035);
    ctx.fillStyle = "#bd7655";
    ctx.fillRect(-2, -2, 5, 13);
    ctx.restore();

    ctx.save();
    ctx.translate(-5, 35);
    ctx.rotate(walking ? stride * 0.48 : 0);
    ctx.fillStyle = "#283c38";
    ctx.fillRect(-3, 0, 7, 7);
    ctx.fillStyle = "#d5b66f";
    ctx.fillRect(-4, 5, 9, 3);
    ctx.restore();
    ctx.save();
    ctx.translate(5, 35);
    ctx.rotate(walking ? -stride * 0.48 : 0);
    ctx.fillStyle = "#283c38";
    ctx.fillRect(-3, 0, 7, 7);
    ctx.fillStyle = "#d5b66f";
    ctx.fillRect(-4, 5, 9, 3);
    ctx.restore();

    ctx.fillStyle = "#b94f3f";
    ctx.fillRect(-10, 17, 20, 19);
    ctx.fillStyle = "#d9b66f";
    ctx.fillRect(-10, 19, 20, 3);
    ctx.fillRect(-8, 27, 16, 2);
    ctx.fillStyle = "#d9ad7e";
    ctx.beginPath();
    ctx.arc(0, 10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#252e2b";
    ctx.fillRect(-10, 2, 20, 6);
    ctx.fillRect(-7, -1, 14, 4);
    ctx.fillStyle = "#e8d3a6";
    ctx.fillRect(3, 10, 2, 2);
    ctx.restore();
  }

  function drawHud() {
    ctx.fillStyle = "rgba(20, 34, 36, .8)";
    ctx.fillRect(18, 17, 203, 48);
    ctx.strokeStyle = "rgba(218, 194, 132, .48)";
    ctx.strokeRect(18.5, 17.5, 202, 47);
    ctx.fillStyle = "#e6dec6";
    ctx.font = "12px Georgia, serif";
    ctx.fillText("JADE FLAMES", 31, 37);
    ctx.fillStyle = "#8fffc2";
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillText(`${game.collected} / ${collectibles.length}`, 131, 38);
    ctx.fillStyle = "#d3b970";
    ctx.font = "10px Georgia, serif";
    ctx.fillText("VITALITY", 31, 54);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < game.lives ? "#dc8060" : "#59615a";
      ctx.fillText("♥", 91 + i * 17, 55);
    }

    if (game.state !== "playing") drawEndCard();
  }

  function drawEndCard() {
    ctx.fillStyle = "rgba(14, 27, 29, .78)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#d8bc78";
    ctx.textAlign = "center";
    ctx.font = "12px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(game.state === "won" ? "THE EASTERN COURT IS RESTORED" : "THE GARDEN FALLS QUIET", WIDTH / 2, 220);
    ctx.fillStyle = "#f0e8d1";
    ctx.font = "42px Georgia, serif";
    ctx.fillText(game.state === "won" ? "A flame reborn" : "A moment to rest", WIDTH / 2, 274);
    ctx.fillStyle = "#b8c5b6";
    ctx.font = "15px Georgia, serif";
    ctx.fillText(game.state === "won" ? "The Jade Pyrometer shines once more." : "The terrace will remember your courage.", WIDTH / 2, 307);
    ctx.fillStyle = "#d8bc78";
    ctx.font = "12px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PRESS SPACE OR ENTER TO PLAY AGAIN", WIDTH / 2, 355);
    ctx.textAlign = "left";
  }

  function render() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    drawTerrain();
    drawPalaceFront();
    drawPlatforms();
    drawCollectibles();
    drawHazards();
    drawPlayer();
    drawHud();
  }

  function drawPalaceFront() {
    ctx.fillStyle = "rgba(43, 59, 49, .6)";
    ctx.fillRect(0, 357, WIDTH, 28);
    ctx.fillStyle = "rgba(188, 165, 111, .36)";
    for (let x = 12; x < WIDTH; x += 72) {
      ctx.fillRect(x, 361, 37, 2);
      ctx.fillRect(x + 4, 369, 29, 2);
    }
  }

  function frame(timestamp) {
    const delta = Math.min((timestamp - game.lastTime) / 1000 || 0, 0.033);
    game.lastTime = timestamp;
    update(delta);
    render();
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", () => keys.clear());
  bindTouchControls();
  resizeCanvas();
  requestAnimationFrame(frame);
})();