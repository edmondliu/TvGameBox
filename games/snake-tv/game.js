/**
 * 独立游戏包：贪吃蛇大作战（Snake Arena TV）
 * 仅依赖平台注入的 sdk（audio / storage），通过 TvGameSDK.register('snake-tv', ...) 注册
 *
 * 操作：
 * - 待机 / 结束界面：← / → 选择模式（休闲可穿墙 / 经典 / 竞技带障碍），OK / Enter / 空格 开始游戏
 * - 游戏中：↑ ↓ ← → 控制方向（2 步转向缓冲防误触），OK / Enter / 空格 暂停/继续
 * - 返回 / Esc：返回 TvGameBox 大厅
 */
(function (global) {
  'use strict';

  var GAME_ID = 'snake-tv';

  var WORLD_W = 960;
  var WORLD_H = 540;

  var COLS = 28;
  var ROWS = 19;
  var CELL = 24;
  var BOARD_W = COLS * CELL; // 672
  var BOARD_H = ROWS * CELL; // 456
  var BOARD_X = 256;
  var BOARD_Y = Math.floor((WORLD_H - BOARD_H) / 2); // 42

  // 三档模式配置
  var MODES = [
    {
      id: 'casual',
      label: '休闲',
      emoji: '🌱',
      desc: '可穿墙 · 轻松玩',
      color: '#4ade80',
      bgTint: 'rgba(74, 222, 128, 0.18)',
      wrapWall: true,
      obstacles: false,
      baseStepMs: 165,
      minStepMs: 105
    },
    {
      id: 'classic',
      label: '经典',
      emoji: '🔥',
      desc: '撞墙结束 · 加速',
      color: '#f59e0b',
      bgTint: 'rgba(245, 158, 11, 0.18)',
      wrapWall: false,
      obstacles: false,
      baseStepMs: 125,
      minStepMs: 72
    },
    {
      id: 'arena',
      label: '竞技',
      emoji: '💀',
      desc: '障碍墙 · 极速挑战',
      color: '#ef4444',
      bgTint: 'rgba(239, 68, 68, 0.2)',
      wrapWall: false,
      obstacles: true,
      baseStepMs: 95,
      minStepMs: 58
    }
  ];

  var DIRS = {
    UP:    { x: 0,  y: -1 },
    DOWN:  { x: 0,  y: 1  },
    LEFT:  { x: -1, y: 0  },
    RIGHT: { x: 1,  y: 0  }
  };

  function padScore(num) {
    var s = String(Math.floor(num || 0));
    while (s.length < 5) s = '0' + s;
    return s;
  }

  function isOpposite(a, b) {
    return a && b && (a.x + b.x === 0) && (a.y + b.y === 0);
  }

  /**
   * 绘制单个障碍水晶块（竞技模式）
   */
  function drawWallBlock(ctx, x, y, size) {
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, size - 4, size - 4, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x + 5, y + 5, size - 10, 4);
    ctx.restore();
  }

  /**
   * 绘制食物（红苹果 / 草莓 / 限时金星）
   */
  function drawFood(ctx, food, t) {
    var cx = BOARD_X + food.x * CELL + CELL / 2;
    var cy = BOARD_Y + food.y * CELL + CELL / 2;
    var pulse = 1 + Math.sin(t * 7) * 0.08;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    if (food.kind === 'star') {
      // 限时金星带倒计时光环
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 16;
      var ratio = Math.max(0, food.ttl / food.maxTtl);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, CELL * 0.56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();

      ctx.font = '19px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⭐', 0, 1);
    } else if (food.kind === 'berry') {
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 12;
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🍓', 0, 1);
    } else {
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 12;
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🍎', 0, 1);
    }

    ctx.restore();
  }

  /**
   * 绘制炫彩翠绿小蛇（渐变圆润身体 + 朝向眼睛 + 吐舌头）
   */
  function drawSnake(ctx, snake, dir, t, originX, originY, cellSize) {
    if (!snake || snake.length === 0) return;

    for (var i = snake.length - 1; i >= 0; i--) {
      var seg = snake[i];
      var ratio = i / Math.max(1, snake.length - 1);
      var cx = originX + seg.x * cellSize + cellSize / 2;
      var cy = originY + seg.y * cellSize + cellSize / 2;

      // 尾部略微收细
      var radius = (cellSize * 0.45) * (1 - ratio * 0.24);
      var hue = 142 + ratio * 38; // 翠绿渐变到青蓝
      var light = 52 - ratio * 12;

      ctx.save();
      ctx.fillStyle = 'hsl(' + hue + ', 82%, ' + light + '%)';
      ctx.strokeStyle = 'hsl(' + hue + ', 88%, 26%)';
      ctx.lineWidth = 1.6;

      if (i === 0) {
        ctx.shadowColor = 'rgba(74, 222, 128, 0.55)';
        ctx.shadowBlur = 12;
      }

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 身体高光小点
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(cx - radius * 0.28, cy - radius * 0.28, radius * 0.28, 0, Math.PI * 2);
      ctx.fill();

      // 蛇头眼睛与吐舌
      if (i === 0 && dir) {
        var angle = Math.atan2(dir.y, dir.x);
        ctx.translate(cx, cy);
        ctx.rotate(angle);

        // 俏皮小红舌头
        if (Math.sin(t * 9) > -0.2) {
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(radius - 1, 0);
          ctx.lineTo(radius + 6, 0);
          ctx.lineTo(radius + 9, -2.5);
          ctx.moveTo(radius + 6, 0);
          ctx.lineTo(radius + 9, 2.5);
          ctx.stroke();
        }

        // 两只眼睛
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(radius * 0.32, -radius * 0.42, 3.6, 0, Math.PI * 2);
        ctx.arc(radius * 0.32, radius * 0.42, 3.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(radius * 0.46, -radius * 0.42, 1.8, 0, Math.PI * 2);
        ctx.arc(radius * 0.46, radius * 0.42, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  /**
   * 创建贪吃蛇游戏实例
   */
  function createSnakeGame(container, sdk) {
    var canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    var ctx = canvas.getContext('2d');
    var rafId = null;
    var lastTime = 0;
    var destroyed = false;

    // 应用后台 config.json 配置
    var cfg = (sdk && sdk.config) || {};
    if (Array.isArray(cfg.modes) && cfg.modes.length > 0) {
      MODES = cfg.modes.map(function (m, i) {
        return Object.assign({
          id: 'mode_' + i, label: '模式' + (i + 1), emoji: '🐍', desc: '',
          color: '#4ade80', bgTint: 'rgba(74, 222, 128, 0.18)',
          wrapWall: false, obstacles: false, baseStepMs: 140, minStepMs: 80
        }, m, { bgTint: m.bgTint || 'rgba(74, 222, 128, 0.18)' });
      });
    }
    var scoreCfg = Object.assign({ applePoints: 10, berryPoints: 20, starPoints: 50, starDurationSec: 6.5 }, cfg.scoring || {});

    var savedMode = sdk.storage.get('mode', 'casual');
    var modeIndex = 0;
    for (var mi = 0; mi < MODES.length; mi++) {
      if (MODES[mi].id === savedMode) {
        modeIndex = mi;
        break;
      }
    }

    function currentMode() {
      return MODES[modeIndex];
    }

    var status = 'ready'; // 'ready' | 'playing' | 'paused' | 'gameover'
    var snake = [];
    var dir = DIRS.RIGHT;
    var dirQueue = [];
    var obstacles = [];
    var food = null;
    var bonusStar = null;
    var score = 0;
    var highScore = sdk.storage.getHighScore(currentMode().id);
    var eatenCount = 0;
    var isNewRecord = false;
    var gameOverLockUntil = 0;
    var stepTimer = 0;
    var elapsedSec = 0;

    var particles = [];
    var floatingTexts = [];
    var modeButtonRects = [];

    function selectMode(idx) {
      var next = (idx + MODES.length) % MODES.length;
      if (next === modeIndex) return;
      modeIndex = next;
      highScore = sdk.storage.getHighScore(currentMode().id);
      sdk.storage.set('mode', currentMode().id);
      sdk.audio.playFocus();
    }

    function isOccupied(x, y) {
      for (var i = 0; i < snake.length; i++) {
        if (snake[i].x === x && snake[i].y === y) return true;
      }
      for (var o = 0; o < obstacles.length; o++) {
        if (obstacles[o].x === x && obstacles[o].y === y) return true;
      }
      if (food && food.x === x && food.y === y) return true;
      if (bonusStar && bonusStar.x === x && bonusStar.y === y) return true;
      return false;
    }

    function findFreeCell() {
      for (var tries = 0; tries < 200; tries++) {
        var rx = Math.floor(Math.random() * COLS);
        var ry = Math.floor(Math.random() * ROWS);
        if (!isOccupied(rx, ry)) return { x: rx, y: ry };
      }
      return { x: 0, y: 0 };
    }

    function buildObstacles() {
      obstacles = [];
      if (!currentMode().obstacles) return;
      // 竞技模式：对称 4 组经典短墙（避开出生点中线）
      var blocks = [
        [6, 4], [7, 4], [6, 5],
        [21, 4], [20, 4], [21, 5],
        [6, 14], [7, 14], [6, 13],
        [21, 14], [20, 14], [21, 13]
      ];
      for (var i = 0; i < blocks.length; i++) {
        obstacles.push({ x: blocks[i][0], y: blocks[i][1] });
      }
    }

    function spawnFood() {
      var pos = findFreeCell();
      var isBerry = Math.random() < 0.25;
      food = {
        x: pos.x,
        y: pos.y,
        kind: isBerry ? 'berry' : 'apple',
        points: isBerry ? scoreCfg.berryPoints : scoreCfg.applePoints
      };
    }

    function maybeSpawnBonusStar() {
      if (bonusStar) return;
      if (eatenCount > 0 && eatenCount % 5 === 0) {
        var pos = findFreeCell();
        bonusStar = {
          x: pos.x,
          y: pos.y,
          kind: 'star',
          points: scoreCfg.starPoints,
          ttl: scoreCfg.starDurationSec,
          maxTtl: scoreCfg.starDurationSec
        };
      }
    }

    function spawnBurst(gx, gy, color, count) {
      var cx = BOARD_X + gx * CELL + CELL / 2;
      var cy = BOARD_Y + gy * CELL + CELL / 2;
      for (var k = 0; k < count; k++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 65 + Math.random() * 160;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.4 + Math.random() * 0.3,
          maxLife: 0.7,
          size: 3 + Math.random() * 3.5,
          color: color
        });
      }
    }

    function addFloatingText(text, gx, gy, color) {
      floatingTexts.push({
        text: text,
        x: BOARD_X + gx * CELL + CELL / 2,
        y: BOARD_Y + gy * CELL,
        vy: -48,
        life: 0.9,
        maxLife: 0.9,
        color: color || '#fde047'
      });
    }

    function startNewGame() {
      var m = currentMode();
      var midX = Math.floor(COLS / 2);
      var midY = Math.floor(ROWS / 2);
      snake = [
        { x: midX,     y: midY },
        { x: midX - 1, y: midY },
        { x: midX - 2, y: midY },
        { x: midX - 3, y: midY }
      ];
      dir = DIRS.RIGHT;
      dirQueue = [];
      buildObstacles();
      food = null;
      bonusStar = null;
      score = 0;
      eatenCount = 0;
      highScore = sdk.storage.getHighScore(m.id);
      isNewRecord = false;
      stepTimer = 0;
      particles = [];
      floatingTexts = [];
      spawnFood();
      status = 'playing';
      sdk.audio.playConfirm();
    }

    function getStepIntervalMs() {
      var m = currentMode();
      return Math.max(m.minStepMs, m.baseStepMs - eatenCount * 2.2);
    }

    function triggerGameOver() {
      status = 'gameover';
      gameOverLockUntil = performance.now() + 300;
      sdk.audio.playHit();
      if (snake[0]) {
        spawnBurst(snake[0].x, snake[0].y, '#ff5d9e', 16);
      }
      if (score > highScore) {
        highScore = score;
        isNewRecord = true;
        sdk.storage.setHighScore(currentMode().id, highScore);
      }
    }

    function stepSnake() {
      if (dirQueue.length > 0) {
        dir = dirQueue.shift();
      }

      var head = snake[0];
      var nx = head.x + dir.x;
      var ny = head.y + dir.y;
      var m = currentMode();

      if (m.wrapWall) {
        nx = (nx + COLS) % COLS;
        ny = (ny + ROWS) % ROWS;
      } else {
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
          triggerGameOver();
          return;
        }
      }

      // 撞障碍墙检测
      for (var o = 0; o < obstacles.length; o++) {
        if (obstacles[o].x === nx && obstacles[o].y === ny) {
          triggerGameOver();
          return;
        }
      }

      // 判断是否吃到食物
      var ateNormal = food && food.x === nx && food.y === ny;
      var ateStar = bonusStar && bonusStar.x === nx && bonusStar.y === ny;

      // 自身碰撞检测（若未吃食物，最后一节尾巴会移走，允许追尾）
      var checkLen = (ateNormal || ateStar) ? snake.length : (snake.length - 1);
      for (var i = 0; i < checkLen; i++) {
        if (snake[i].x === nx && snake[i].y === ny) {
          triggerGameOver();
          return;
        }
      }

      snake.unshift({ x: nx, y: ny });

      if (ateNormal) {
        score += food.points;
        eatenCount += 1;
        sdk.audio.playJump();
        spawnBurst(nx, ny, food.kind === 'berry' ? '#fb7185' : '#4ade80', 10);
        addFloatingText('+' + food.points, nx, ny, food.kind === 'berry' ? '#fda4af' : '#86efac');
        spawnFood();
        maybeSpawnBonusStar();
      } else if (ateStar) {
        score += bonusStar.points;
        eatenCount += 1;
        sdk.audio.playMilestone();
        spawnBurst(nx, ny, '#fde047', 16);
        addFloatingText('⭐ +' + bonusStar.points, nx, ny, '#fde047');
        bonusStar = null;
      } else {
        snake.pop();
      }

      if (score > highScore) {
        highScore = score;
        isNewRecord = true;
        sdk.storage.setHighScore(m.id, highScore);
      }
    }

    function queueDirection(newDir) {
      var lastPlanned = dirQueue.length > 0 ? dirQueue[dirQueue.length - 1] : dir;
      if (newDir === lastPlanned || isOpposite(newDir, lastPlanned)) return;
      if (dirQueue.length < 2) {
        dirQueue.push(newDir);
      }
    }

    function resize() {
      var rect = container.getBoundingClientRect();
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    }

    function getTransform() {
      var cw = canvas.width;
      var ch = canvas.height;
      var scale = Math.min(cw / WORLD_W, ch / WORLD_H);
      return {
        scale: scale,
        offsetX: (cw - WORLD_W * scale) / 2,
        offsetY: (ch - WORLD_H * scale) / 2
      };
    }

    function update(dt) {
      elapsedSec += dt;

      for (var p = particles.length - 1; p >= 0; p--) {
        var pt = particles[p];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(p, 1);
      }

      for (var f = floatingTexts.length - 1; f >= 0; f--) {
        var ft = floatingTexts[f];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) floatingTexts.splice(f, 1);
      }

      if (status !== 'playing') return;

      if (bonusStar) {
        bonusStar.ttl -= dt;
        if (bonusStar.ttl <= 0) bonusStar = null;
      }

      stepTimer += dt * 1000;
      var interval = getStepIntervalMs();
      if (stepTimer >= interval) {
        stepTimer -= interval;
        stepSnake();
      }
    }

    function drawSideCard(ctx, x, y, w, h, title) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 16);
      ctx.fill();
      ctx.stroke();

      if (title) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(title, x + 16, y + 24);
      }
      ctx.restore();
    }

    function drawModeButtons(ctx, centerX, topY) {
      modeButtonRects = [];
      var btnW = 144;
      var btnH = 54;
      var gap = 14;
      var totalW = MODES.length * btnW + (MODES.length - 1) * gap;
      var startX = centerX - totalW / 2;

      for (var i = 0; i < MODES.length; i++) {
        var m = MODES[i];
        var bx = startX + i * (btnW + gap);
        var selected = (i === modeIndex);
        modeButtonRects.push({ index: i, x: bx, y: topY, w: btnW, h: btnH });

        ctx.save();
        if (selected) {
          ctx.shadowColor = m.color;
          ctx.shadowBlur = 14;
          ctx.fillStyle = m.bgTint;
          ctx.strokeStyle = m.color;
          ctx.lineWidth = 2.8;
        } else {
          ctx.fillStyle = 'rgba(30, 41, 59, 0.8)';
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
          ctx.lineWidth = 1.6;
        }
        ctx.beginPath();
        ctx.roundRect(bx, topY, btnW, btnH, 12);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.fillStyle = selected ? '#ffffff' : '#cbd5e1';
        ctx.font = (selected ? '800' : '600') + ' 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(m.emoji + ' ' + m.label, bx + btnW / 2, topY + 24);

        ctx.fillStyle = selected ? m.color : '#94a3b8';
        ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(m.desc, bx + btnW / 2, topY + 44);
      }
    }

    function render() {
      var cw = canvas.width;
      var ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      var bgGrad = ctx.createRadialGradient(cw * 0.6, ch * 0.35, 30, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.78);
      bgGrad.addColorStop(0, '#0f2922');
      bgGrad.addColorStop(0.55, '#0b1726');
      bgGrad.addColorStop(1, '#060a14');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      var tf = getTransform();
      ctx.save();
      ctx.translate(tf.offsetX, tf.offsetY);
      ctx.scale(tf.scale, tf.scale);

      var m = currentMode();

      // ==================== 左侧信息栏 ====================
      var leftX = 28;
      var panelW = 204;

      drawSideCard(ctx, leftX, 42, panelW, 84, '当前模式');
      ctx.textAlign = 'left';
      ctx.fillStyle = m.color;
      ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText(m.emoji + ' ' + m.label + '模式', leftX + 16, 102);

      drawSideCard(ctx, leftX, 140, panelW, 106, '当前得分');
      ctx.font = '800 28px "Courier New", Courier, monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(padScore(score), leftX + 16, 198);
      ctx.font = '12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('🏆 最高分: ' + padScore(highScore), leftX + 16, 228);

      drawSideCard(ctx, leftX, 260, panelW, 108, '小蛇状态');
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText('长度：' + snake.length + ' 节', leftX + 16, 310);
      ctx.fillText('规则：' + (m.wrapWall ? '边界可穿墙' : '撞墙结束'), leftX + 16, 342);

      drawSideCard(ctx, leftX, 382, panelW, 116, '果实分值');
      ctx.font = '13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('🍎 苹果：+10 分', leftX + 16, 426);
      ctx.fillText('🍓 草莓：+20 分', leftX + 16, 452);
      ctx.fillStyle = '#fde047';
      ctx.fillText('⭐ 限时金星：+50 分', leftX + 16, 478);

      // ==================== 右侧竞技场棋盘 ====================
      ctx.save();
      ctx.shadowColor = m.color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(7, 16, 24, 0.92)';
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(BOARD_X - 4, BOARD_Y - 4, BOARD_W + 8, BOARD_H + 8, 12);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 棋盘浅网格
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.06)';
      ctx.lineWidth = 1;
      for (var c = 1; c < COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(BOARD_X + c * CELL, BOARD_Y);
        ctx.lineTo(BOARD_X + c * CELL, BOARD_Y + BOARD_H);
        ctx.stroke();
      }
      for (var r = 1; r < ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(BOARD_X, BOARD_Y + r * CELL);
        ctx.lineTo(BOARD_X + BOARD_W, BOARD_Y + r * CELL);
        ctx.stroke();
      }

      // 障碍墙
      for (var o = 0; o < obstacles.length; o++) {
        drawWallBlock(ctx, BOARD_X + obstacles[o].x * CELL, BOARD_Y + obstacles[o].y * CELL, CELL);
      }

      // 食物与金星
      if (food) drawFood(ctx, food, elapsedSec);
      if (bonusStar) drawFood(ctx, bonusStar, elapsedSec);

      // 小蛇
      drawSnake(ctx, snake, dir, elapsedSec, BOARD_X, BOARD_Y, CELL);

      // 粒子与飘字
      for (var p = 0; p < particles.length; p++) {
        var pt = particles[p];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (var f = 0; f < floatingTexts.length; f++) {
        var ft = floatingTexts[f];
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life / ft.maxLife * 1.4);
        ctx.textAlign = 'center';
        ctx.font = '900 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillStyle = ft.color;
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 6;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      var modalCX = BOARD_X + BOARD_W / 2;

      // ==================== 待机选模式弹窗 ====================
      if (status === 'ready') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(modalCX - 265, 146, 530, 236, 22);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('🐍 贪吃蛇大作战', modalCX, 196);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按 ← / → 选择游戏模式', modalCX, 226);

        drawModeButtons(ctx, modalCX, 246);

        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按【确认键 / Enter / 空格】开始游戏', modalCX, 348);
        ctx.restore();
      }

      // ==================== 暂停弹窗 ====================
      if (status === 'paused') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(modalCX - 180, 200, 360, 128, 18);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('⏸ 游戏已暂停', modalCX, 250);

        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按【确认键 / 空格】继续 · 【返回】回大厅', modalCX, 294);
        ctx.restore();
      }

      // ==================== 结束弹窗 ====================
      if (status === 'gameover') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.strokeStyle = '#ff5d9e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(modalCX - 265, 118, 530, 292, 22);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 30px "Courier New", Courier, monospace';
        ctx.fillText('G A M E   O V E R', modalCX, 166);

        ctx.fillStyle = isNewRecord ? '#fbbf24' : '#cbd5e1';
        ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(
          m.emoji + ' ' + m.label + '得分：' + padScore(score) + ' · 蛇身 ' + snake.length + ' 节' + (isNewRecord ? ' 🎉新纪录!' : ''),
          modalCX,
          202
        );

        drawModeButtons(ctx, modalCX, 224);

        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按【确认键 / Enter / 空格】再来一局', modalCX, 326);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('← / → 切换模式 · 按【返回键 / Esc】回到大厅', modalCX, 366);
        ctx.restore();
      }

      ctx.restore();
    }

    function loop(now) {
      if (destroyed) return;
      if (!lastTime) lastTime = now;
      var dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      update(dt);
      render();
      rafId = global.requestAnimationFrame(loop);
    }

    function onPointerDown(e) {
      if (status === 'ready' || status === 'gameover') {
        var rect = canvas.getBoundingClientRect();
        var dpr = canvas.width / Math.max(1, rect.width);
        var cx = (e.clientX - rect.left) * dpr;
        var cy = (e.clientY - rect.top) * dpr;
        var tf = getTransform();
        var wx = (cx - tf.offsetX) / tf.scale;
        var wy = (cy - tf.offsetY) / tf.scale;

        for (var i = 0; i < modeButtonRects.length; i++) {
          var b = modeButtonRects[i];
          if (wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h) {
            selectMode(b.index);
            return;
          }
        }
        if (status === 'ready' || performance.now() >= gameOverLockUntil) {
          startNewGame();
        }
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);

    // 初始待机展示一条小蛇
    snake = [
      { x: 14, y: 9 },
      { x: 13, y: 9 },
      { x: 12, y: 9 },
      { x: 11, y: 9 }
    ];

    return {
      start: function () {
        resize();
        lastTime = 0;
        rafId = global.requestAnimationFrame(loop);
      },

      stop: function () {
        destroyed = true;
        if (rafId) global.cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onPointerDown);
      },

      resize: resize,

      onKeyDown: function (action, meta) {
        if (status === 'ready' || status === 'gameover') {
          if (action === 'LEFT' || action === 'RIGHT') {
            if (meta && meta.repeat) return true;
            selectMode(modeIndex + (action === 'RIGHT' ? 1 : -1));
            return true;
          }
          if (action === 'OK') {
            if (meta && meta.repeat) return true;
            if (status === 'gameover' && performance.now() < gameOverLockUntil) return true;
            startNewGame();
            return true;
          }
          return false;
        }

        if (status === 'paused') {
          if (action === 'OK') {
            if (meta && meta.repeat) return true;
            status = 'playing';
            sdk.audio.playFocus();
            return true;
          }
          return false;
        }

        // 游戏进行中
        if (action === 'OK') {
          if (meta && meta.repeat) return true;
          status = 'paused';
          sdk.audio.playFocus();
          return true;
        }
        if (DIRS[action]) {
          queueDirection(DIRS[action]);
          return true;
        }

        return false;
      },

      onKeyUp: function () {
        return false;
      }
    };
  }

  /**
   * 大厅右侧实时贪吃蛇环绕追果动画预览
   */
  function renderLobbyPreview(ctx, w, h, t) {
    var grad = ctx.createRadialGradient(w * 0.5, h * 0.4, 20, w * 0.5, h * 0.5, w * 0.7);
    grad.addColorStop(0, '#0f2922');
    grad.addColorStop(1, '#090e1c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    var cell = 24;
    var cols = 18;
    var rows = 8;
    var bw = cols * cell;
    var bh = rows * cell;
    var bx = Math.floor((w - bw) / 2);
    var by = Math.floor((h - bh) / 2) + 8;

    ctx.fillStyle = 'rgba(7, 16, 24, 0.88)';
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - 6, by - 6, bw + 12, bh + 12, 12);
    ctx.fill();
    ctx.stroke();

    // 沿着矩形闭环路径平滑游动的小蛇
    var path = [];
    for (var x = 2; x <= 15; x++) path.push({ x: x, y: 2 });
    for (var y = 3; y <= 5; y++) path.push({ x: 15, y: y });
    for (var x2 = 14; x2 >= 2; x2--) path.push({ x: x2, y: 5 });
    for (var y2 = 4; y2 >= 3; y2--) path.push({ x: 2, y: y2 });

    var headStep = Math.floor(t * 7) % path.length;
    var demoSnake = [];
    for (var i = 0; i < 8; i++) {
      demoSnake.push(path[(headStep - i + path.length) % path.length]);
    }
    var pHead = demoSnake[0];
    var pNext = path[(headStep + 1) % path.length];
    var demoDir = { x: pNext.x - pHead.x, y: pNext.y - pHead.y };

    // 前方的闪光苹果
    var applePt = path[(headStep + 4) % path.length];
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🍎', bx + applePt.x * cell + cell / 2, by + applePt.y * cell + cell / 2 + 1);
    ctx.fillText('⭐', bx + 9 * cell + cell / 2, by + 3.5 * cell + cell / 2);

    drawSnake(ctx, demoSnake, demoDir, t, bx, by, cell);
  }

  if (global.TvGameSDK) {
    global.TvGameSDK.register(GAME_ID, {
      create: createSnakeGame,
      renderPreview: renderLobbyPreview
    });
  }
})(window);
