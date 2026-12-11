/**
 * 独立游戏包：宝石俄罗斯方块（Gem Tetris）
 * 仅依赖平台注入的 sdk（audio / storage），通过 TvGameSDK.register('gem-tetris', ...) 注册
 *
 * 操作：
 * - 待机 / 结束界面：← / → 选择起步速度（休闲 / 标准 / 极速），OK / Enter / 空格 开始游戏
 * - 游戏中：← / → 左右移动，↑ 旋转（支持墙踢），↓ 加速软降，OK / Enter / 空格 一键硬降
 * - 返回 / Esc：返回 TvGameBox 大厅
 */
(function (global) {
  'use strict';

  var GAME_ID = 'gem-tetris';

  var WORLD_W = 960;
  var WORLD_H = 540;

  var COLS = 10;
  var ROWS = 20;
  var CELL = 23;
  var BOARD_W = COLS * CELL; // 230
  var BOARD_H = ROWS * CELL; // 460
  var BOARD_X = Math.floor((WORLD_W - BOARD_W) / 2); // 365
  var BOARD_Y = Math.floor((WORLD_H - BOARD_H) / 2); // 40

  // 3 档起步速度模式
  var SPEED_MODES = [
    { id: 'casual', label: '休闲', emoji: '🌱', desc: '慢速上手', color: '#22c55e', bgTint: 'rgba(34, 197, 94, 0.18)', startLevel: 1, baseDropMs: 820 },
    { id: 'normal', label: '标准', emoji: '💎', desc: '经典节奏', color: '#38bdf8', bgTint: 'rgba(56, 189, 248, 0.18)', startLevel: 3, baseDropMs: 560 },
    { id: 'fast',   label: '极速', emoji: '🔥', desc: '高手狂飙', color: '#f97316', bgTint: 'rgba(249, 115, 22, 0.2)',  startLevel: 6, baseDropMs: 320 }
  ];

  // 七种宝石方块配色（高光 / 亮面 / 主体 / 暗面 / 深边 / 辉光）
  var GEMS = {
    I: { name: '蓝宝石', top: '#a5f3fc', left: '#22d3ee', core: '#06b6d4', right: '#0891b2', bottom: '#155e75', glow: 'rgba(34, 211, 238, 0.55)' },
    O: { name: '黄水晶', top: '#fef9c3', left: '#fde047', core: '#eab308', right: '#ca8a04', bottom: '#854d0e', glow: 'rgba(250, 204, 21, 0.55)' },
    T: { name: '紫水晶', top: '#f3e8ff', left: '#c084fc', core: '#a855f7', right: '#7e22ce', bottom: '#581c87', glow: 'rgba(192, 132, 252, 0.55)' },
    S: { name: '祖母绿', top: '#dcfce7', left: '#4ade80', core: '#22c55e', right: '#16a34a', bottom: '#14532d', glow: 'rgba(74, 222, 128, 0.55)' },
    Z: { name: '红宝石', top: '#fee2e2', left: '#f87171', core: '#ef4444', right: '#dc2626', bottom: '#7f1d1d', glow: 'rgba(248, 113, 113, 0.55)' },
    J: { name: '钴蓝宝', top: '#dbeafe', left: '#60a5fa', core: '#3b82f6', right: '#2563eb', bottom: '#1e3a8a', glow: 'rgba(96, 165, 250, 0.55)' },
    L: { name: '琥珀石', top: '#ffedd5', left: '#fb923c', core: '#f97316', right: '#ea580c', bottom: '#7c2d12', glow: 'rgba(251, 146, 60, 0.55)' }
  };

  var SHAPES = {
    I: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0]
    ],
    O: [
      [1, 1],
      [1, 1]
    ],
    T: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0]
    ],
    S: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0]
    ],
    Z: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0]
    ],
    J: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0]
    ],
    L: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0]
    ]
  };

  var PIECE_KEYS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

  function padScore(num) {
    var s = String(Math.floor(num || 0));
    while (s.length < 5) s = '0' + s;
    return s;
  }

  function cloneMatrix(m) {
    return m.map(function (row) { return row.slice(); });
  }

  function rotateCW(matrix) {
    var n = matrix.length;
    var res = [];
    for (var r = 0; r < n; r++) {
      res[r] = [];
      for (var c = 0; c < n; c++) {
        res[r][c] = matrix[n - 1 - c][r];
      }
    }
    return res;
  }

  /**
   * 绘制单个切割面宝石方块（带斜面高光、内台面反光与星芒闪点）
   */
  function drawGemCell(ctx, x, y, size, type, alpha, sparkle) {
    var gem = GEMS[type];
    if (!gem) return;

    var pad = 1;
    var gx = x + pad;
    var gy = y + pad;
    var gs = size - pad * 2;
    var bevel = Math.max(3, Math.floor(gs * 0.22));

    ctx.save();
    if (alpha !== undefined && alpha < 1) {
      ctx.globalAlpha = alpha;
    }

    // 柔和外底色
    ctx.fillStyle = gem.bottom;
    ctx.beginPath();
    ctx.roundRect(gx, gy, gs, gs, 4);
    ctx.fill();

    // 上斜面（最亮）
    ctx.fillStyle = gem.top;
    ctx.beginPath();
    ctx.moveTo(gx + 1, gy + 1);
    ctx.lineTo(gx + gs - 1, gy + 1);
    ctx.lineTo(gx + gs - bevel, gy + bevel);
    ctx.lineTo(gx + bevel, gy + bevel);
    ctx.closePath();
    ctx.fill();

    // 左斜面（次亮）
    ctx.fillStyle = gem.left;
    ctx.beginPath();
    ctx.moveTo(gx + 1, gy + 1);
    ctx.lineTo(gx + bevel, gy + bevel);
    ctx.lineTo(gx + bevel, gy + gs - bevel);
    ctx.lineTo(gx + 1, gy + gs - 1);
    ctx.closePath();
    ctx.fill();

    // 右斜面（中暗）
    ctx.fillStyle = gem.right;
    ctx.beginPath();
    ctx.moveTo(gx + gs - 1, gy + 1);
    ctx.lineTo(gx + gs - 1, gy + gs - 1);
    ctx.lineTo(gx + gs - bevel, gy + gs - bevel);
    ctx.lineTo(gx + gs - bevel, gy + bevel);
    ctx.closePath();
    ctx.fill();

    // 下斜面（最深）
    ctx.fillStyle = gem.bottom;
    ctx.beginPath();
    ctx.moveTo(gx + 1, gy + gs - 1);
    ctx.lineTo(gx + bevel, gy + gs - bevel);
    ctx.lineTo(gx + gs - bevel, gy + gs - bevel);
    ctx.lineTo(gx + gs - 1, gy + gs - 1);
    ctx.closePath();
    ctx.fill();

    // 中心宝石台面（渐变晶莹感）
    var ix = gx + bevel;
    var iy = gy + bevel;
    var is = gs - bevel * 2;
    var grad = ctx.createLinearGradient(ix, iy, ix + is, iy + is);
    grad.addColorStop(0, gem.top);
    grad.addColorStop(0.35, gem.core);
    grad.addColorStop(1, gem.right);
    ctx.fillStyle = grad;
    ctx.fillRect(ix, iy, is, is);

    // 内部斜向反光带
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ix + is * 0.72, iy);
    ctx.lineTo(ix, iy + is * 0.72);
    ctx.closePath();
    ctx.fill();

    // 晶面细描边
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(ix + 0.5, iy + 0.5, is - 1, is - 1);

    // 左上角高光小星芒
    var glintAlpha = sparkle ? (0.65 + 0.35 * Math.sin(sparkle)) : 0.75;
    ctx.fillStyle = 'rgba(255, 255, 255, ' + glintAlpha.toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(gx + bevel * 0.9, gy + bevel * 0.9, Math.max(1.2, gs * 0.08), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * 绘制落点虚影（半透明宝石轮廓）
   */
  function drawGhostCell(ctx, x, y, size, type) {
    var gem = GEMS[type];
    if (!gem) return;
    ctx.save();
    ctx.strokeStyle = gem.left;
    ctx.fillStyle = gem.glow;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, size - 4, size - 4, 4);
    ctx.fill();
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 创建宝石俄罗斯方块游戏实例
   */
  function createGemTetris(container, sdk) {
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
      SPEED_MODES = cfg.modes.map(function (m, i) {
        return Object.assign({
          id: 'mode_' + i, label: '模式' + (i + 1), emoji: '💎', desc: '',
          color: '#38bdf8', bgTint: 'rgba(56, 189, 248, 0.18)', startLevel: 1, baseDropMs: 700
        }, m, { bgTint: m.bgTint || 'rgba(56, 189, 248, 0.18)' });
      });
    }
    var showGhost = cfg.showGhost !== false;
    var lineScoreTable = Array.isArray(cfg.lineScores) && cfg.lineScores.length >= 5
      ? cfg.lineScores
      : [0, 100, 300, 500, 800];

    // 速度模式记忆（默认 0 = 休闲）
    var savedMode = sdk.storage.get('mode', 'casual');
    var modeIndex = 0;
    for (var mi = 0; mi < SPEED_MODES.length; mi++) {
      if (SPEED_MODES[mi].id === savedMode) {
        modeIndex = mi;
        break;
      }
    }

    function currentMode() {
      return SPEED_MODES[modeIndex];
    }

    var status = 'ready'; // 'ready' | 'playing' | 'gameover'
    var board = [];
    var bag = [];
    var queue = [];
    var active = null;
    var score = 0;
    var highScore = sdk.storage.getHighScore(currentMode().id);
    var lines = 0;
    var level = currentMode().startLevel;
    var isNewRecord = false;
    var gameOverLockUntil = 0;
    var elapsedSec = 0;
    var dropTimer = 0;
    var flashRows = [];
    var flashTimer = 0;
    var particles = [];
    var floatingTexts = [];
    var modeButtonRects = [];

    function initEmptyBoard() {
      board = [];
      for (var r = 0; r < ROWS; r++) {
        var row = [];
        for (var c = 0; c < COLS; c++) row.push(null);
        board.push(row);
      }
    }

    function refillBag() {
      var arr = PIECE_KEYS.slice();
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      bag = bag.concat(arr);
    }

    function popNextType() {
      if (bag.length < 3) refillBag();
      return bag.shift();
    }

    function fillQueue() {
      while (queue.length < 3) {
        queue.push(popNextType());
      }
    }

    function getDropIntervalMs() {
      var mode = currentMode();
      var lvlDelta = Math.max(0, level - mode.startLevel);
      return Math.max(85, mode.baseDropMs - lvlDelta * 52);
    }

    function collides(matrix, px, py) {
      for (var r = 0; r < matrix.length; r++) {
        for (var c = 0; c < matrix[r].length; c++) {
          if (!matrix[r][c]) continue;
          var nx = px + c;
          var ny = py + r;
          if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
          if (ny >= 0 && board[ny][nx]) return true;
        }
      }
      return false;
    }

    function spawnPiece() {
      fillQueue();
      var type = queue.shift();
      fillQueue();
      var matrix = cloneMatrix(SHAPES[type]);
      var startX = Math.floor((COLS - matrix[0].length) / 2);
      var startY = type === 'I' ? -1 : 0;

      if (collides(matrix, startX, startY)) {
        // 顶格碰撞：游戏结束
        status = 'gameover';
        gameOverLockUntil = performance.now() + 300;
        sdk.audio.playHit();
        if (score > highScore) {
          highScore = score;
          isNewRecord = true;
          sdk.storage.setHighScore(currentMode().id, highScore);
        }
        active = null;
        return;
      }

      active = {
        type: type,
        matrix: matrix,
        x: startX,
        y: startY
      };
      dropTimer = 0;
    }

    function spawnGemBurst(cellX, cellY, type, count) {
      var gem = GEMS[type] || GEMS.I;
      var cx = BOARD_X + cellX * CELL + CELL / 2;
      var cy = BOARD_Y + cellY * CELL + CELL / 2;
      for (var k = 0; k < count; k++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 70 + Math.random() * 190;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          size: 3 + Math.random() * 4,
          color: k % 2 === 0 ? gem.top : gem.core,
          rot: Math.random() * Math.PI
        });
      }
    }

    function addFloatingText(text, color) {
      floatingTexts.push({
        text: text,
        x: BOARD_X + BOARD_W / 2,
        y: BOARD_Y + BOARD_H * 0.42,
        vy: -55,
        life: 1.05,
        maxLife: 1.05,
        color: color || '#fde047'
      });
    }

    function lockActivePiece() {
      if (!active) return;
      var m = active.matrix;
      for (var r = 0; r < m.length; r++) {
        for (var c = 0; c < m[r].length; c++) {
          if (!m[r][c]) continue;
          var by = active.y + r;
          var bx = active.x + c;
          if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) {
            board[by][bx] = active.type;
          }
        }
      }

      // 检测满行
      var full = [];
      for (var row = 0; row < ROWS; row++) {
        var isFull = true;
        for (var col = 0; col < COLS; col++) {
          if (!board[row][col]) {
            isFull = false;
            break;
          }
        }
        if (isFull) full.push(row);
      }

      if (full.length > 0) {
        flashRows = full;
        flashTimer = 0.22;
        active = null;
        for (var fi = 0; fi < full.length; fi++) {
          var fr = full[fi];
          for (var fc = 0; fc < COLS; fc++) {
            spawnGemBurst(fc, fr, board[fr][fc], 4);
          }
        }
        sdk.audio.playMilestone();
      } else {
        sdk.audio.playFocus();
        spawnPiece();
      }
    }

    function commitLineClear() {
      var count = flashRows.length;
      if (count === 0) return;

      // 从下往上删行并在顶部补空行
      var rowSet = {};
      for (var i = 0; i < count; i++) rowSet[flashRows[i]] = true;
      var nextBoard = [];
      for (var r = 0; r < ROWS; r++) {
        if (!rowSet[r]) nextBoard.push(board[r]);
      }
      while (nextBoard.length < ROWS) {
        var empty = [];
        for (var c = 0; c < COLS; c++) empty.push(null);
        nextBoard.unshift(empty);
      }
      board = nextBoard;

      var basePts = lineScoreTable[count] || (count * 250);
      var gained = basePts * level;
      score += gained;
      lines += count;
      level = currentMode().startLevel + Math.floor(lines / 10);

      var labels = ['', '消除 +', '双连消 +', '三连消 +', '💎 四连满贯 +'];
      var colors = ['', '#7dd3fc', '#4ade80', '#c084fc', '#fde047'];
      addFloatingText((labels[count] || '消除 +') + gained, colors[count] || '#fde047');

      if (score > highScore) {
        highScore = score;
        isNewRecord = true;
        sdk.storage.setHighScore(currentMode().id, highScore);
      }

      flashRows = [];
      spawnPiece();
    }

    function moveHorizontal(dx) {
      if (!active) return false;
      if (!collides(active.matrix, active.x + dx, active.y)) {
        active.x += dx;
        return true;
      }
      return false;
    }

    function rotateActive() {
      if (!active || active.type === 'O') return;
      var rotated = rotateCW(active.matrix);
      // 简易墙踢偏移表
      var kicks = [0, -1, 1, -2, 2];
      for (var i = 0; i < kicks.length; i++) {
        if (!collides(rotated, active.x + kicks[i], active.y)) {
          active.matrix = rotated;
          active.x += kicks[i];
          sdk.audio.playFocus();
          return;
        }
      }
    }

    function softDrop() {
      if (!active) return;
      if (!collides(active.matrix, active.x, active.y + 1)) {
        active.y += 1;
        score += 1;
        dropTimer = 0;
      } else {
        lockActivePiece();
      }
    }

    function hardDrop() {
      if (!active) return;
      var dropped = 0;
      while (!collides(active.matrix, active.x, active.y + 1)) {
        active.y += 1;
        dropped += 1;
      }
      score += dropped * 2;
      // 落底小碎钻特效
      var m = active.matrix;
      for (var r = 0; r < m.length; r++) {
        for (var c = 0; c < m[r].length; c++) {
          if (m[r][c]) {
            spawnGemBurst(active.x + c, active.y + r, active.type, 2);
          }
        }
      }
      sdk.audio.playJump();
      lockActivePiece();
    }

    function getGhostY() {
      if (!active) return 0;
      var gy = active.y;
      while (!collides(active.matrix, active.x, gy + 1)) {
        gy += 1;
      }
      return gy;
    }

    function selectMode(idx) {
      var next = (idx + SPEED_MODES.length) % SPEED_MODES.length;
      if (next === modeIndex) return;
      modeIndex = next;
      highScore = sdk.storage.getHighScore(currentMode().id);
      level = currentMode().startLevel;
      sdk.storage.set('mode', currentMode().id);
      sdk.audio.playFocus();
    }

    function startNewGame() {
      initEmptyBoard();
      bag = [];
      queue = [];
      particles = [];
      floatingTexts = [];
      flashRows = [];
      flashTimer = 0;

      var mode = currentMode();
      score = 0;
      lines = 0;
      level = mode.startLevel;
      highScore = sdk.storage.getHighScore(mode.id);
      isNewRecord = false;
      status = 'playing';

      spawnPiece();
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

      // 粒子更新
      for (var p = particles.length - 1; p >= 0; p--) {
        var pt = particles[p];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 420 * dt;
        pt.rot += 5 * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(p, 1);
      }

      // 浮动文字更新
      for (var f = floatingTexts.length - 1; f >= 0; f--) {
        var ft = floatingTexts[f];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) floatingTexts.splice(f, 1);
      }

      if (status !== 'playing') return;

      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) {
          commitLineClear();
        }
        return;
      }

      dropTimer += dt * 1000;
      var interval = getDropIntervalMs();
      if (dropTimer >= interval) {
        dropTimer -= interval;
        if (active) {
          if (!collides(active.matrix, active.x, active.y + 1)) {
            active.y += 1;
          } else {
            lockActivePiece();
          }
        }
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

    function drawMiniPiece(ctx, type, centerX, centerY, cellSize) {
      var m = SHAPES[type];
      if (!m) return;
      var minR = 99, maxR = -1, minC = 99, maxC = -1;
      for (var r = 0; r < m.length; r++) {
        for (var c = 0; c < m[r].length; c++) {
          if (m[r][c]) {
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
            if (c < minC) minC = c;
            if (c > maxC) maxC = c;
          }
        }
      }
      var pw = (maxC - minC + 1) * cellSize;
      var ph = (maxR - minR + 1) * cellSize;
      var sx = centerX - pw / 2;
      var sy = centerY - ph / 2;

      for (var rr = minR; rr <= maxR; rr++) {
        for (var cc = minC; cc <= maxC; cc++) {
          if (m[rr][cc]) {
            drawGemCell(ctx, sx + (cc - minC) * cellSize, sy + (rr - minR) * cellSize, cellSize, type, 1, elapsedSec * 3);
          }
        }
      }
    }

    function drawModeButtons(ctx, centerX, topY) {
      modeButtonRects = [];
      var btnW = 132;
      var btnH = 50;
      var gap = 14;
      var totalW = SPEED_MODES.length * btnW + (SPEED_MODES.length - 1) * gap;
      var startX = centerX - totalW / 2;

      for (var i = 0; i < SPEED_MODES.length; i++) {
        var m = SPEED_MODES[i];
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
        ctx.fillText(m.emoji + ' ' + m.label, bx + btnW / 2, topY + 23);

        ctx.fillStyle = selected ? m.color : '#94a3b8';
        ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(m.desc, bx + btnW / 2, topY + 41);
      }
    }

    function render() {
      var cw = canvas.width;
      var ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      // 深邃宝石夜空背景
      var bgGrad = ctx.createRadialGradient(cw * 0.5, ch * 0.35, 30, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.72);
      bgGrad.addColorStop(0, '#1e1b4b');
      bgGrad.addColorStop(0.55, '#0f172a');
      bgGrad.addColorStop(1, '#060a14');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      var tf = getTransform();
      ctx.save();
      ctx.translate(tf.offsetX, tf.offsetY);
      ctx.scale(tf.scale, tf.scale);

      // ==================== 左侧信息栏 ====================
      var leftX = 110;
      var panelW = 220;
      var mode = currentMode();

      drawSideCard(ctx, leftX, 40, panelW, 82, '当前模式');
      ctx.textAlign = 'left';
      ctx.fillStyle = mode.color;
      ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText(mode.emoji + ' ' + mode.label + '模式', leftX + 16, 98);

      drawSideCard(ctx, leftX, 138, panelW, 102, '当前得分');
      ctx.font = '800 30px "Courier New", Courier, monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(padScore(score), leftX + 16, 198);
      ctx.font = '12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('🏆 最高分: ' + padScore(highScore), leftX + 16, 224);

      drawSideCard(ctx, leftX, 256, panelW, 114, '关卡进度');
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText('等级 Lv.' + level, leftX + 16, 306);
      ctx.fillText('已消除 ' + lines + ' 行', leftX + 16, 338);

      drawSideCard(ctx, leftX, 386, panelW, 114, '计分规则');
      ctx.fillStyle = '#94a3b8';
      ctx.font = '12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText('1 行: +100 × 等级', leftX + 16, 428);
      ctx.fillText('2 行: +300 × 等级', leftX + 16, 449);
      ctx.fillText('3 行: +500 × 等级', leftX + 16, 470);
      ctx.fillStyle = '#fde047';
      ctx.fillText('4 行满贯: +800 × 等级', leftX + 16, 491);

      // ==================== 中央宝石棋盘 ====================
      ctx.save();
      ctx.shadowColor = 'rgba(56, 189, 248, 0.32)';
      ctx.shadowBlur = 24;
      ctx.fillStyle = 'rgba(9, 14, 28, 0.92)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(BOARD_X - 6, BOARD_Y - 6, BOARD_W + 12, BOARD_H + 12, 14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 细腻棋盘网格
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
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

      // 已固定的宝石方块
      for (var br = 0; br < ROWS; br++) {
        var isFlashing = flashRows.indexOf(br) >= 0;
        for (var bc = 0; bc < COLS; bc++) {
          var cellType = board[br][bc];
          if (!cellType) continue;
          if (isFlashing) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(BOARD_X + bc * CELL + 1, BOARD_Y + br * CELL + 1, CELL - 2, CELL - 2);
          } else {
            drawGemCell(ctx, BOARD_X + bc * CELL, BOARD_Y + br * CELL, CELL, cellType, 1, elapsedSec * 2 + br + bc);
          }
        }
      }

      // 落点虚影 & 当前下落宝石方块
      if (active && status === 'playing') {
        var am = active.matrix;
        if (showGhost) {
          var ghostY = getGhostY();
          for (var gr = 0; gr < am.length; gr++) {
            for (var gc = 0; gc < am[gr].length; gc++) {
              if (!am[gr][gc]) continue;
              var ggy = ghostY + gr;
              if (ggy >= 0) {
                drawGhostCell(ctx, BOARD_X + (active.x + gc) * CELL, BOARD_Y + ggy * CELL, CELL, active.type);
              }
            }
          }
        }

        for (var ar = 0; ar < am.length; ar++) {
          for (var ac = 0; ac < am[ar].length; ac++) {
            if (!am[ar][ac]) continue;
            var ay = active.y + ar;
            if (ay >= 0) {
              drawGemCell(ctx, BOARD_X + (active.x + ac) * CELL, BOARD_Y + ay * CELL, CELL, active.type, 1, elapsedSec * 5);
            }
          }
        }
      }

      // ==================== 右侧预览与按键提示栏 ====================
      var rightX = BOARD_X + BOARD_W + 35;
      drawSideCard(ctx, rightX, 40, panelW, 138, '下一个宝石 (NEXT)');
      if (queue[0]) {
        drawMiniPiece(ctx, queue[0], rightX + panelW / 2, 118, 22);
      }

      drawSideCard(ctx, rightX, 194, panelW, 112, '再下一个');
      if (queue[1]) {
        drawMiniPiece(ctx, queue[1], rightX + panelW / 2, 258, 18);
      }

      drawSideCard(ctx, rightX, 322, panelW, 178, '遥控器操作');
      ctx.textAlign = 'left';
      ctx.font = '13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      var hints = [
        ['← / →', '左右移动'],
        ['↑', '旋转宝石'],
        ['↓', '加速下落'],
        ['OK / 空格', '一键落底'],
        ['返回 / Esc', '回到大厅']
      ];
      for (var hi = 0; hi < hints.length; hi++) {
        var hy = 366 + hi * 28;
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(hints[hi][0], rightX + 16, hy);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(hints[hi][1], rightX + 106, hy);
      }

      // 碎钻粒子特效
      for (var p = 0; p < particles.length; p++) {
        var pt = particles[p];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.75, 0);
        ctx.lineTo(0, pt.size);
        ctx.lineTo(-pt.size * 0.75, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 连消飘字
      for (var f = 0; f < floatingTexts.length; f++) {
        var ft = floatingTexts[f];
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life / ft.maxLife * 1.4);
        ctx.textAlign = 'center';
        ctx.font = '900 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillStyle = ft.color;
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 8;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // ==================== 待机选速度弹窗 ====================
      if (status === 'ready') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(WORLD_W / 2 - 250, 152, 500, 220, 22);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('💎 宝石俄罗斯方块', WORLD_W / 2, 198);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按 ← / → 选择起步速度', WORLD_W / 2, 226);

        drawModeButtons(ctx, WORLD_W / 2, 244);

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按【确认键 / Enter / 空格】开始游戏', WORLD_W / 2, 342);
        ctx.restore();
      }

      // ==================== 游戏结束弹窗 ====================
      if (status === 'gameover') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.strokeStyle = '#ff5d9e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(WORLD_W / 2 - 250, 118, 500, 282, 22);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 30px "Courier New", Courier, monospace';
        ctx.fillText('G A M E   O V E R', WORLD_W / 2, 166);

        ctx.fillStyle = isNewRecord ? '#fbbf24' : '#cbd5e1';
        ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(
          mode.emoji + ' ' + mode.label + '得分：' + padScore(score) + ' · 消除 ' + lines + ' 行' + (isNewRecord ? ' 🎉新纪录!' : ''),
          WORLD_W / 2,
          202
        );

        drawModeButtons(ctx, WORLD_W / 2, 224);

        ctx.fillStyle = '#ff5d9e';
        ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按【确认键 / Enter / 空格】再来一局', WORLD_W / 2, 322);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('← / → 切换速度 · 按【返回键 / Esc】回到大厅', WORLD_W / 2, 360);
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

    initEmptyBoard();
    fillQueue();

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

        // 游戏进行中
        if (flashTimer > 0) return true;

        if (action === 'LEFT') {
          moveHorizontal(-1);
          return true;
        }
        if (action === 'RIGHT') {
          moveHorizontal(1);
          return true;
        }
        if (action === 'UP') {
          if (meta && meta.repeat) return true;
          rotateActive();
          return true;
        }
        if (action === 'DOWN') {
          softDrop();
          return true;
        }
        if (action === 'OK') {
          if (meta && meta.repeat) return true;
          hardDrop();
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
   * 大厅右侧实时宝石方块动画预览
   */
  function renderLobbyPreview(ctx, w, h, t) {
    var grad = ctx.createRadialGradient(w * 0.5, h * 0.4, 20, w * 0.5, h * 0.5, w * 0.65);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(1, '#090e1c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 迷你宝石棋盘背景
    var cell = 24;
    var cols = 10;
    var rows = 8;
    var bw = cols * cell;
    var bh = rows * cell;
    var bx = Math.floor((w - bw) / 2);
    var by = Math.floor((h - bh) / 2) + 8;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - 6, by - 6, bw + 12, bh + 12, 12);
    ctx.fill();
    ctx.stroke();

    // 底部已堆叠的彩色宝石
    var demoStack = [
      [7, 0, 'J'], [7, 1, 'J'], [7, 2, 'J'], [7, 3, 'O'], [7, 4, 'O'], [7, 6, 'S'], [7, 7, 'S'], [7, 8, 'L'], [7, 9, 'L'],
      [6, 0, 'J'], [6, 1, 'T'], [6, 2, 'T'], [6, 3, 'O'], [6, 4, 'O'], [6, 7, 'S'], [6, 8, 'Z'], [6, 9, 'L'],
      [5, 1, 'T'], [5, 8, 'Z'], [5, 9, 'Z']
    ];
    for (var i = 0; i < demoStack.length; i++) {
      var d = demoStack[i];
      drawGemCell(ctx, bx + d[1] * cell, by + d[0] * cell, cell, d[2], 1, t * 3 + i);
    }

    // 正在缓慢下落的蓝宝石 I 字块（落入空槽！）
    var fallProgress = (t % 2.8) / 2.8;
    var fallY = by + fallProgress * (4 * cell);
    for (var k = 0; k < 4; k++) {
      drawGemCell(ctx, bx + 5 * cell, fallY + k * cell - cell, cell, 'I', 1, t * 5 + k);
    }

    // 两侧装饰漂浮宝石
    var floatA = Math.sin(t * 2.2) * 8;
    var floatB = Math.cos(t * 2.0) * 8;
    drawGemCell(ctx, bx - 90, by + 36 + floatA, 32, 'T', 0.9, t * 4);
    drawGemCell(ctx, bx - 54, by + 110 - floatB, 26, 'Z', 0.85, t * 3);
    drawGemCell(ctx, bx + bw + 56, by + 42 + floatB, 32, 'S', 0.9, t * 4);
    drawGemCell(ctx, bx + bw + 28, by + 116 - floatA, 26, 'O', 0.85, t * 3);
  }

  if (global.TvGameSDK) {
    global.TvGameSDK.register(GAME_ID, {
      create: createGemTetris,
      renderPreview: renderLobbyPreview
    });
  }
})(window);
