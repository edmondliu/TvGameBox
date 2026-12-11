/**
 * 独立游戏包：记忆翻牌屋（Memory Flip House）
 * 仅依赖平台注入的 sdk（audio / storage），通过 TvGameSDK.register('memory-flip', ...) 注册
 *
 * 操作：
 * - 待机 / 胜利界面：← / → 切换棋盘难度（轻松 3×4 / 经典 4×4 / 大师 4×6），OK / Enter / 空格 开始游戏
 * - 游戏中：↑ ↓ ← → 移动发光选框（循环边界），OK / Enter / 空格 翻开当前卡片
 * - 返回 / Esc：返回 TvGameBox 大厅
 */
(function (global) {
  'use strict';

  var GAME_ID = 'memory-flip';

  var WORLD_W = 960;
  var WORLD_H = 540;

  // 三档棋盘难度
  var MODES = [
    { id: 'easy',   label: '轻松', emoji: '🌱', desc: '3×4 · 6 对',  rows: 3, cols: 4, color: '#22c55e', bgTint: 'rgba(34, 197, 94, 0.18)',  parMoves: 10 },
    { id: 'normal', label: '经典', emoji: '⭐', desc: '4×4 · 8 对',  rows: 4, cols: 4, color: '#38bdf8', bgTint: 'rgba(56, 189, 248, 0.18)', parMoves: 15 },
    { id: 'master', label: '大师', emoji: '🔥', desc: '4×6 · 12 对', rows: 4, cols: 6, color: '#f97316', bgTint: 'rgba(249, 115, 22, 0.2)',  parMoves: 24 }
  ];

  // 12 组可爱动物卡片图案
  var CARD_THEMES = [
    { id: 'pig',       emoji: '🐷', name: '小猪',   tint: '#fce7f3', border: '#f472b6' },
    { id: 'dog',       emoji: '🐶', name: '狗狗',   tint: '#fef3c7', border: '#f59e0b' },
    { id: 'cat',       emoji: '🐱', name: '猫咪',   tint: '#ffedd5', border: '#fb923c' },
    { id: 'rabbit',    emoji: '🐰', name: '兔子',   tint: '#f3e8ff', border: '#c084fc' },
    { id: 'panda',     emoji: '🐼', name: '熊猫',   tint: '#e2e8f0', border: '#64748b' },
    { id: 'fox',       emoji: '🦊', name: '狐狸',   tint: '#fee2e2', border: '#f87171' },
    { id: 'lion',      emoji: '🦁', name: '狮子',   tint: '#fef9c3', border: '#eab308' },
    { id: 'frog',      emoji: '🐸', name: '青蛙',   tint: '#dcfce7', border: '#22c55e' },
    { id: 'unicorn',   emoji: '🦄', name: '独角兽', tint: '#ede9fe', border: '#a78bfa' },
    { id: 'octopus',   emoji: '🐙', name: '章鱼',   tint: '#ffe4e6', border: '#fb7185' },
    { id: 'butterfly', emoji: '🦋', name: '蝴蝶',   tint: '#e0f2fe', border: '#38bdf8' },
    { id: 'bee',       emoji: '🐝', name: '蜜蜂',   tint: '#fef08a', border: '#ca8a04' }
  ];

  function padScore(num) {
    var s = String(Math.floor(num || 0));
    while (s.length < 5) s = '0' + s;
    return s;
  }

  function formatTime(sec) {
    var total = Math.max(0, Math.floor(sec));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function shuffle(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * 绘制单张卡片（支持 3D 水平翻转动画、背面星纹、正面动物与名字、配对对勾、焦点发光框）
   */
  function drawCard(ctx, x, y, w, h, card, isFocused, t) {
    ctx.save();

    // 配对失败时的轻微抖动
    var shakeX = 0;
    if (card.shakeTimer > 0) {
      shakeX = Math.sin(card.shakeTimer * 45) * 6;
    }

    var cx = x + w / 2 + shakeX;
    var cy = y + h / 2;

    // 3D 翻转角度：flip 0 = 背面, 1 = 正面
    var flip = card.flip;
    var scaleX = Math.cos(flip * Math.PI);
    var showFront = flip >= 0.5;
    var absScaleX = Math.max(0.04, Math.abs(scaleX));

    // 焦点放大微效
    var focusScale = isFocused ? (1.05 + Math.sin(t * 6) * 0.012) : 1.0;

    ctx.translate(cx, cy);
    ctx.scale(focusScale, focusScale);

    // 焦点外发光框
    if (isFocused) {
      ctx.save();
      ctx.shadowColor = '#ff5d9e';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#ff5d9e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 16);
      ctx.stroke();
      ctx.restore();
    }

    ctx.scale(absScaleX, 1);

    var rx = -w / 2;
    var ry = -h / 2;

    if (!showFront) {
      // 卡片背面：温暖星空紫蓝卡背
      var backGrad = ctx.createLinearGradient(rx, ry, rx + w, ry + h);
      backGrad.addColorStop(0, '#312e81');
      backGrad.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = backGrad;
      ctx.strokeStyle = isFocused ? '#f9a8d4' : 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(rx, ry, w, h, 13);
      ctx.fill();
      ctx.stroke();

      // 内金色装饰框
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(rx + 7, ry + 7, w - 14, h - 14, 9);
      ctx.stroke();

      // 中心菱形星芒
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 18);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold ' + Math.round(Math.min(w, h) * 0.32) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦', 0, 1);
    } else {
      // 卡片正面：柔和奶油底 + 动物大图标 + 中文名
      var theme = card.theme;
      ctx.fillStyle = card.matched ? '#f0fdf4' : '#fffdf7';
      ctx.strokeStyle = card.matched ? '#22c55e' : theme.border;
      ctx.lineWidth = card.matched ? 2.8 : 2.4;
      ctx.beginPath();
      ctx.roundRect(rx, ry, w, h, 13);
      ctx.fill();
      ctx.stroke();

      // 彩色柔光圆形底盘
      var circleR = Math.min(w, h) * 0.3;
      ctx.fillStyle = theme.tint;
      ctx.beginPath();
      ctx.arc(0, -h * 0.08, circleR, 0, Math.PI * 2);
      ctx.fill();

      // 动物表情
      ctx.font = Math.round(Math.min(w, h) * 0.42) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(theme.emoji, 0, -h * 0.06);

      // 动物名称
      ctx.fillStyle = '#334155';
      ctx.font = 'bold ' + Math.max(12, Math.round(h * 0.14)) + 'px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText(theme.name, 0, h * 0.32);

      // 已配对绿色角标
      if (card.matched) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(w / 2 - 13, -h / 2 + 13, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText('✓', w / 2 - 13, -h / 2 + 14);
      }
    }

    ctx.restore();
  }

  /**
   * 创建记忆翻牌屋游戏实例
   */
  function createMemoryFlip(container, sdk) {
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
          id: 'mode_' + i, label: '棋盘' + (i + 1), emoji: '🃏', desc: '',
          rows: 3, cols: 4, color: '#38bdf8', bgTint: 'rgba(56, 189, 248, 0.18)', parMoves: 12
        }, m, { bgTint: m.bgTint || 'rgba(56, 189, 248, 0.18)' });
      });
    }
    var scoreCfg = Object.assign({ matchBasePoints: 100, comboBonusStep: 50, mismatchDelaySec: 0.72 }, cfg.scoring || {});

    var savedMode = sdk.storage.get('mode', 'easy');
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

    var status = 'ready'; // 'ready' | 'playing' | 'won'
    var cards = [];
    var cursorR = 0;
    var cursorC = 0;
    var firstIdx = -1;
    var secondIdx = -1;
    var mismatchTimer = 0;
    var score = 0;
    var highScore = sdk.storage.getHighScore(currentMode().id);
    var moves = 0;
    var matchedPairs = 0;
    var totalPairs = 6;
    var combo = 0;
    var maxCombo = 0;
    var playTime = 0;
    var isNewRecord = false;
    var winLockUntil = 0;
    var elapsedSec = 0;

    var particles = [];
    var floatingTexts = [];
    var modeButtonRects = [];
    var cardRects = [];

    function selectMode(idx) {
      var next = (idx + MODES.length) % MODES.length;
      if (next === modeIndex) return;
      modeIndex = next;
      highScore = sdk.storage.getHighScore(currentMode().id);
      sdk.storage.set('mode', currentMode().id);
      sdk.audio.playFocus();
    }

    function startNewGame() {
      var m = currentMode();
      totalPairs = (m.rows * m.cols) / 2;
      var chosen = shuffle(CARD_THEMES).slice(0, totalPairs);
      var deck = shuffle(chosen.concat(chosen));

      cards = deck.map(function (theme, idx) {
        return {
          index: idx,
          theme: theme,
          flipped: false,
          matched: false,
          flip: 0,       // 动画进度 0..1
          shakeTimer: 0
        };
      });

      cursorR = 0;
      cursorC = 0;
      firstIdx = -1;
      secondIdx = -1;
      mismatchTimer = 0;
      score = 0;
      moves = 0;
      matchedPairs = 0;
      combo = 0;
      maxCombo = 0;
      playTime = 0;
      isNewRecord = false;
      highScore = sdk.storage.getHighScore(m.id);
      particles = [];
      floatingTexts = [];
      status = 'playing';
      sdk.audio.playConfirm();
    }

    function getBoardLayout() {
      var m = currentMode();
      var areaX = 250;
      var areaY = 34;
      var areaW = WORLD_W - areaX - 34; // 676
      var areaH = WORLD_H - 68;         // 472
      var gap = m.cols >= 6 ? 12 : 16;

      var maxCardW = (areaW - gap * (m.cols - 1)) / m.cols;
      var maxCardH = (areaH - gap * (m.rows - 1)) / m.rows;
      // 保持优雅卡片比例（宽高比约 0.85）
      var cardH = Math.min(maxCardH, maxCardW / 0.82);
      var cardW = Math.min(maxCardW, cardH * 0.86);

      var totalW = m.cols * cardW + (m.cols - 1) * gap;
      var totalH = m.rows * cardH + (m.rows - 1) * gap;
      var startX = areaX + (areaW - totalW) / 2;
      var startY = areaY + (areaH - totalH) / 2;

      return {
        rows: m.rows,
        cols: m.cols,
        cardW: cardW,
        cardH: cardH,
        gap: gap,
        startX: startX,
        startY: startY
      };
    }

    function spawnBurst(cx, cy, color, count) {
      for (var k = 0; k < count; k++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 70 + Math.random() * 170;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          size: 3.5 + Math.random() * 3.5,
          color: color
        });
      }
    }

    function addFloatingText(text, x, y, color) {
      floatingTexts.push({
        text: text,
        x: x,
        y: y,
        vy: -52,
        life: 1.0,
        maxLife: 1.0,
        color: color || '#fde047'
      });
    }

    function flipCardAt(idx) {
      if (status !== 'playing' || mismatchTimer > 0) return;
      var card = cards[idx];
      if (!card || card.flipped || card.matched) return;

      card.flipped = true;
      sdk.audio.playJump();

      if (firstIdx < 0) {
        firstIdx = idx;
        return;
      }

      // 翻开第二张卡
      secondIdx = idx;
      moves += 1;

      var c1 = cards[firstIdx];
      var c2 = cards[secondIdx];

      if (c1.theme.id === c2.theme.id) {
        // 配对成功！
        c1.matched = true;
        c2.matched = true;
        matchedPairs += 1;
        combo += 1;
        if (combo > maxCombo) maxCombo = combo;

        var gained = scoreCfg.matchBasePoints + (combo - 1) * scoreCfg.comboBonusStep;
        score += gained;
        sdk.audio.playMilestone();

        var layout = getBoardLayout();
        [firstIdx, secondIdx].forEach(function (ci) {
          var rr = Math.floor(ci / layout.cols);
          var cc = ci % layout.cols;
          var cx = layout.startX + cc * (layout.cardW + layout.gap) + layout.cardW / 2;
          var cy = layout.startY + rr * (layout.cardH + layout.gap) + layout.cardH / 2;
          spawnBurst(cx, cy, c1.theme.border, 10);
          spawnBurst(cx, cy, '#fde047', 6);
        });

        var msg = combo > 1 ? ('🔥 连击 x' + combo + '  +' + gained) : ('✨ 配对成功 +' + gained);
        addFloatingText(msg, 250 + (WORLD_W - 284) / 2, WORLD_H * 0.44, combo > 1 ? '#fde047' : '#4ade80');

        firstIdx = -1;
        secondIdx = -1;

        // 全部配对完成！
        if (matchedPairs >= totalPairs) {
          var m = currentMode();
          var efficiencyBonus = Math.max(0, (m.parMoves * 2 - moves) * 20);
          var timeBonus = Math.max(0, Math.floor((120 - playTime) * 3));
          score += efficiencyBonus + timeBonus;

          if (score > highScore) {
            highScore = score;
            isNewRecord = true;
            sdk.storage.setHighScore(m.id, highScore);
          }

          status = 'won';
          winLockUntil = performance.now() + 350;
          spawnBurst(WORLD_W / 2, WORLD_H / 2, '#fde047', 24);
          spawnBurst(WORLD_W / 2, WORLD_H / 2, '#ff5d9e', 18);
        }
      } else {
        // 配对失败：短暂停留 0.72 秒供记忆后翻回
        combo = 0;
        c1.shakeTimer = 0.28;
        c2.shakeTimer = 0.28;
        mismatchTimer = scoreCfg.mismatchDelaySec;
        sdk.audio.playBack();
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
        pt.vy += 380 * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(p, 1);
      }

      for (var f = floatingTexts.length - 1; f >= 0; f--) {
        var ft = floatingTexts[f];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) floatingTexts.splice(f, 1);
      }

      if (status === 'playing') {
        playTime += dt;
      }

      // 翻牌动画平滑插值
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        var target = (c.flipped || c.matched) ? 1 : 0;
        var diff = target - c.flip;
        if (Math.abs(diff) > 0.01) {
          c.flip += diff * Math.min(1, dt * 13);
        } else {
          c.flip = target;
        }
        if (c.shakeTimer > 0) {
          c.shakeTimer = Math.max(0, c.shakeTimer - dt);
        }
      }

      if (mismatchTimer > 0) {
        mismatchTimer -= dt;
        if (mismatchTimer <= 0) {
          if (firstIdx >= 0 && cards[firstIdx]) cards[firstIdx].flipped = false;
          if (secondIdx >= 0 && cards[secondIdx]) cards[secondIdx].flipped = false;
          firstIdx = -1;
          secondIdx = -1;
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
        ctx.font = '12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(m.desc, bx + btnW / 2, topY + 44);
      }
    }

    function getStarRating() {
      var m = currentMode();
      if (moves <= m.parMoves + 3) return '⭐⭐⭐';
      if (moves <= m.parMoves + 9) return '⭐⭐';
      return '⭐';
    }

    function render() {
      var cw = canvas.width;
      var ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      // 温馨星光书房渐变背景
      var bgGrad = ctx.createRadialGradient(cw * 0.6, ch * 0.3, 30, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.78);
      bgGrad.addColorStop(0, '#1e293b');
      bgGrad.addColorStop(0.55, '#131b30');
      bgGrad.addColorStop(1, '#090e1c');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      var tf = getTransform();
      ctx.save();
      ctx.translate(tf.offsetX, tf.offsetY);
      ctx.scale(tf.scale, tf.scale);

      var m = currentMode();

      // ==================== 左侧信息栏 ====================
      var leftX = 28;
      var panelW = 200;

      drawSideCard(ctx, leftX, 34, panelW, 84, '当前棋盘');
      ctx.textAlign = 'left';
      ctx.fillStyle = m.color;
      ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText(m.emoji + ' ' + m.label + ' (' + m.rows + '×' + m.cols + ')', leftX + 16, 94);

      drawSideCard(ctx, leftX, 132, panelW, 106, '当前得分');
      ctx.font = '800 28px "Courier New", Courier, monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(padScore(score), leftX + 16, 190);
      ctx.font = '12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('🏆 最高分: ' + padScore(highScore), leftX + 16, 220);

      drawSideCard(ctx, leftX, 252, panelW, 134, '对局统计');
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText('配对：' + matchedPairs + ' / ' + totalPairs, leftX + 16, 300);
      ctx.fillText('翻牌：' + moves + ' 次', leftX + 16, 330);
      ctx.fillText('用时：' + formatTime(playTime), leftX + 16, 360);

      drawSideCard(ctx, leftX, 400, panelW, 104, '遥控器提示');
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText('↑↓←→ 移动选框', leftX + 16, 444);
      ctx.fillText('OK / 空格 翻开卡片', leftX + 16, 468);
      ctx.fillText('连击配对得分更高!', leftX + 16, 492);

      // ==================== 右侧主棋盘 ====================
      cardRects = [];
      if (status !== 'ready') {
        var layout = getBoardLayout();
        for (var i = 0; i < cards.length; i++) {
          var r = Math.floor(i / layout.cols);
          var c = i % layout.cols;
          var cx = layout.startX + c * (layout.cardW + layout.gap);
          var cy = layout.startY + r * (layout.cardH + layout.gap);
          var focused = (status === 'playing' && r === cursorR && c === cursorC);
          cardRects.push({ index: i, r: r, c: c, x: cx, y: cy, w: layout.cardW, h: layout.cardH });
          drawCard(ctx, cx, cy, layout.cardW, layout.cardH, cards[i], focused, elapsedSec);
        }
      } else {
        // 待机背景装饰卡阵（半透明展示）
        var demoLayout = getBoardLayout();
        ctx.save();
        ctx.globalAlpha = 0.25;
        for (var dr = 0; dr < demoLayout.rows; dr++) {
          for (var dc = 0; dc < demoLayout.cols; dc++) {
            var dx = demoLayout.startX + dc * (demoLayout.cardW + demoLayout.gap);
            var dy = demoLayout.startY + dr * (demoLayout.cardH + demoLayout.gap);
            drawCard(ctx, dx, dy, demoLayout.cardW, demoLayout.cardH, { flip: 0, shakeTimer: 0, matched: false, theme: CARD_THEMES[0] }, false, elapsedSec);
          }
        }
        ctx.restore();
      }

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
        ctx.font = '900 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillStyle = ft.color;
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 8;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // ==================== 待机选难度弹窗 ====================
      if (status === 'ready') {
        var modalCX = 250 + (WORLD_W - 284) / 2;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(modalCX - 265, 146, 530, 236, 22);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('🃏 记忆翻牌屋', modalCX, 196);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按 ← / → 选择棋盘大小', modalCX, 226);

        drawModeButtons(ctx, modalCX, 246);

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按【确认键 / Enter / 空格】开始翻牌', modalCX, 348);
        ctx.restore();
      }

      // ==================== 胜利结算弹窗 ====================
      if (status === 'won') {
        var winCX = 250 + (WORLD_W - 284) / 2;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(winCX - 265, 96, 530, 336, 22);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.font = '900 30px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('🎉 全部配对成功! ' + getStarRating(), winCX, 148);

        ctx.fillStyle = isNewRecord ? '#fbbf24' : '#f8fafc';
        ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('总得分：' + padScore(score) + (isNewRecord ? '  🏆 新纪录!' : ''), winCX, 186);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('翻牌 ' + moves + ' 次 · 用时 ' + formatTime(playTime) + ' · 最高连击 x' + maxCombo, winCX, 218);

        drawModeButtons(ctx, winCX, 240);

        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按【确认键 / Enter / 空格】再来一局', winCX, 342);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('← / → 切换难度 · 按【返回键 / Esc】回到大厅', winCX, 382);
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
      var rect = canvas.getBoundingClientRect();
      var dpr = canvas.width / Math.max(1, rect.width);
      var cx = (e.clientX - rect.left) * dpr;
      var cy = (e.clientY - rect.top) * dpr;
      var tf = getTransform();
      var wx = (cx - tf.offsetX) / tf.scale;
      var wy = (cy - tf.offsetY) / tf.scale;

      if (status === 'ready' || status === 'won') {
        for (var i = 0; i < modeButtonRects.length; i++) {
          var b = modeButtonRects[i];
          if (wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h) {
            selectMode(b.index);
            return;
          }
        }
        if (status === 'ready' || performance.now() >= winLockUntil) {
          startNewGame();
        }
        return;
      }

      if (status === 'playing') {
        for (var ci = 0; ci < cardRects.length; ci++) {
          var cr = cardRects[ci];
          if (wx >= cr.x && wx <= cr.x + cr.w && wy >= cr.y && wy <= cr.y + cr.h) {
            cursorR = cr.r;
            cursorC = cr.c;
            flipCardAt(cr.index);
            return;
          }
        }
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);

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
        if (status === 'ready' || status === 'won') {
          if (action === 'LEFT' || action === 'RIGHT') {
            if (meta && meta.repeat) return true;
            selectMode(modeIndex + (action === 'RIGHT' ? 1 : -1));
            return true;
          }
          if (action === 'OK') {
            if (meta && meta.repeat) return true;
            if (status === 'won' && performance.now() < winLockUntil) return true;
            startNewGame();
            return true;
          }
          return false;
        }

        // 游戏进行中：四方向移动选框，确认键翻牌
        var m = currentMode();
        if (action === 'UP') {
          cursorR = (cursorR - 1 + m.rows) % m.rows;
          sdk.audio.playFocus();
          return true;
        }
        if (action === 'DOWN') {
          cursorR = (cursorR + 1) % m.rows;
          sdk.audio.playFocus();
          return true;
        }
        if (action === 'LEFT') {
          cursorC = (cursorC - 1 + m.cols) % m.cols;
          sdk.audio.playFocus();
          return true;
        }
        if (action === 'RIGHT') {
          cursorC = (cursorC + 1) % m.cols;
          sdk.audio.playFocus();
          return true;
        }
        if (action === 'OK') {
          if (meta && meta.repeat) return true;
          var idx = cursorR * m.cols + cursorC;
          flipCardAt(idx);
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
   * 大厅右侧实时翻牌预览动画
   */
  function renderLobbyPreview(ctx, w, h, t) {
    var grad = ctx.createRadialGradient(w * 0.5, h * 0.4, 20, w * 0.5, h * 0.5, w * 0.7);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(1, '#0b1120');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    var cols = 4;
    var rows = 2;
    var cw = 82;
    var ch = 96;
    var gap = 16;
    var totalW = cols * cw + (cols - 1) * gap;
    var totalH = rows * ch + (rows - 1) * gap;
    var sx = (w - totalW) / 2;
    var sy = (h - totalH) / 2 + 6;

    var demoThemes = [
      CARD_THEMES[0], CARD_THEMES[1], CARD_THEMES[2], CARD_THEMES[7],
      CARD_THEMES[2], CARD_THEMES[0], CARD_THEMES[7], CARD_THEMES[1]
    ];

    // 循环演示翻开一对匹配卡片（索引 0 和 5 为一对小猪）
    var phase = t % 4.0;
    for (var i = 0; i < 8; i++) {
      var r = Math.floor(i / cols);
      var c = i % cols;
      var x = sx + c * (cw + gap);
      var y = sy + r * (ch + gap);

      var flip = 0;
      var matched = false;
      if (i === 0 || i === 5) {
        if (phase > 0.5 && phase < 3.2) {
          flip = Math.min(1, (phase - 0.5) * 3.5);
          matched = phase > 1.3;
        } else if (phase >= 3.2) {
          flip = Math.max(0, 1 - (phase - 3.2) * 3.5);
        }
      } else if (i === 2 || i === 4) {
        flip = 1;
        matched = true;
      }

      var focused = (i === 5 && phase > 0.3 && phase < 1.5);
      drawCard(ctx, x, y, cw, ch, {
        theme: demoThemes[i],
        flip: flip,
        matched: matched,
        shakeTimer: 0
      }, focused, t);
    }
  }

  if (global.TvGameSDK) {
    global.TvGameSDK.register(GAME_ID, {
      create: createMemoryFlip,
      renderPreview: renderLobbyPreview
    });
  }
})(window);
