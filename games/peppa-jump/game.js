/**
 * 游戏 1：小佩奇跳跃（多角色版 · 致敬 Chrome 断网小恐龙的电视遥控器横版跑酷游戏）
 * 支持三个可选角色：小猪佩奇（默认）/ 拉布拉多 / 超级玛丽
 * 支持三种难度模式：简单（默认）/ 困难 / 噩梦（独立记录最高分）
 * 操作：
 * - 待机/结束界面：↑/↓ 切换「选角色 / 选难度」行，←/→ 切换选项，OK / 空格 开始游戏
 * - 游戏中：↑ / OK / 空格 跳跃，↓ 蹲下躲避飞鸟 / 空中快速落地
 * - 返回键 / Esc：返回 TvGameBox 游戏大厅
 */
(function (global) {
  'use strict';

  var GAME_ID = 'peppa-jump';

  var WORLD_W = 960;
  var WORLD_H = 440;
  var GROUND_Y = 342;

  // 三大可选角色（默认小猪佩奇）
  var CHARACTERS = [
    {
      id: 'peppa',
      label: '小猪佩奇',
      emoji: '🐷',
      color: '#ff5d9e',
      bgTint: 'rgba(255, 93, 158, 0.16)',
      particleColor: '#ff9ec4'
    },
    {
      id: 'labrador',
      label: '拉布拉多',
      emoji: '🐶',
      color: '#d97706',
      bgTint: 'rgba(245, 158, 11, 0.18)',
      particleColor: '#fcd34d'
    },
    {
      id: 'mario',
      label: '超级玛丽',
      emoji: '🍄',
      color: '#dc2626',
      bgTint: 'rgba(220, 38, 38, 0.16)',
      particleColor: '#ef4444'
    }
  ];

  // 三档难度配置（简单舒缓适合亲子，困难经典节奏，噩梦极速挑战）
  var DIFFICULTIES = [
    {
      id: 'easy',
      label: '简单',
      emoji: '🌱',
      desc: '轻松慢速',
      color: '#22c55e',
      bgTint: 'rgba(34, 197, 94, 0.16)',
      baseSpeed: 245,
      maxSpeed: 450,
      accel: 4.2,
      gravity: 2150,
      fastDropGravity: 5400,
      jumpVelocity: -840,
      minGapFactor: 1.05,
      extraGap: 260,
      birdUnlockScore: 260,
      birdChance: 0.18
    },
    {
      id: 'hard',
      label: '困难',
      emoji: '🔥',
      desc: '经典节奏',
      color: '#f59e0b',
      bgTint: 'rgba(245, 158, 11, 0.18)',
      baseSpeed: 360,
      maxSpeed: 680,
      accel: 8.5,
      gravity: 2400,
      fastDropGravity: 6000,
      jumpVelocity: -870,
      minGapFactor: 0.74,
      extraGap: 220,
      birdUnlockScore: 140,
      birdChance: 0.28
    },
    {
      id: 'nightmare',
      label: '噩梦',
      emoji: '💀',
      desc: '极速狂飙',
      color: '#ef4444',
      bgTint: 'rgba(239, 68, 68, 0.2)',
      baseSpeed: 495,
      maxSpeed: 960,
      accel: 14.5,
      gravity: 2680,
      fastDropGravity: 6800,
      jumpVelocity: -905,
      minGapFactor: 0.56,
      extraGap: 185,
      birdUnlockScore: 70,
      birdChance: 0.36
    }
  ];

  function padScore(num) {
    var s = String(Math.floor(num || 0));
    while (s.length < 5) s = '0' + s;
    return s;
  }

  function lerpColor(c1, c2, t) {
    var r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
    var g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
    var b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  /* ==================== 角色 1：小猪佩奇 ==================== */
  function drawPeppa(ctx, x, y, state, legPhase, nightBlend, charCfg) {
    ctx.save();
    ctx.translate(x, y);

    var isDucking = state === 'duck';
    var isDead = state === 'dead';
    var isJumping = state === 'jump';

    var pinkMain = (charCfg && charCfg.primaryColor) || '#ffa6cb';
    var pinkStroke = nightBlend > 0.5 ? '#ffd6e7' : '#d63f78';
    var dressRed = (charCfg && charCfg.accentColor) || '#f43f5e';
    var dressDark = '#be123c';
    var shoeColor = nightBlend > 0.5 ? '#f8fafc' : '#1e293b';

    if (isDucking) {
      ctx.translate(0, 6);
      ctx.strokeStyle = pinkStroke;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(4, 24, 5, 0.3, Math.PI * 1.7);
      ctx.stroke();

      ctx.fillStyle = dressRed;
      ctx.strokeStyle = dressDark;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(10, 14, 34, 20, 10);
      ctx.fill();
      ctx.stroke();

      var legSwing = Math.sin(legPhase) * 6;
      ctx.strokeStyle = pinkMain;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(20, 34);
      ctx.lineTo(18 + legSwing, 42);
      ctx.moveTo(32, 34);
      ctx.lineTo(34 - legSwing, 42);
      ctx.stroke();

      ctx.fillStyle = shoeColor;
      ctx.beginPath();
      ctx.ellipse(20 + legSwing, 43, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(36 - legSwing, 43, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pinkMain;
      ctx.strokeStyle = pinkStroke;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(52, 20, 14, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(68, 17, 10, 7, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pinkStroke;
      ctx.beginPath();
      ctx.arc(71, 16, 1.5, 0, Math.PI * 2);
      ctx.arc(75, 17, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pinkMain;
      ctx.strokeStyle = pinkStroke;
      ctx.beginPath();
      ctx.ellipse(42, 7, 4, 8, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(54, 15, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(55.5, 15, 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(244, 63, 94, 0.42)';
      ctx.beginPath();
      ctx.arc(48, 22, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return;
    }

    var bob = (state === 'run') ? Math.abs(Math.sin(legPhase)) * -3.5 : 0;
    ctx.translate(0, bob);

    ctx.strokeStyle = pinkStroke;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(6, 52, 5.5, 0.2, Math.PI * 1.65);
    ctx.stroke();

    var l1 = (state === 'run') ? Math.sin(legPhase) * 7 : (isJumping ? -5 : 0);
    var l2 = (state === 'run') ? -l1 : (isJumping ? 5 : 0);

    ctx.strokeStyle = pinkMain;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 56);
    ctx.lineTo(22 + l1, isJumping ? 67 : 70);
    ctx.moveTo(34, 56);
    ctx.lineTo(34 + l2, isJumping ? 67 : 70);
    ctx.stroke();

    ctx.fillStyle = shoeColor;
    ctx.beginPath();
    ctx.ellipse(25 + l1, isJumping ? 68 : 71, 5.5, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(37 + l2, isJumping ? 68 : 71, 5.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = pinkStroke;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, 42);
    ctx.lineTo(5, isJumping ? 32 : 47);
    ctx.moveTo(41, 42);
    ctx.lineTo(50, isJumping ? 32 : 46);
    ctx.stroke();

    ctx.fillStyle = dressRed;
    ctx.strokeStyle = dressDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(16, 33);
    ctx.lineTo(40, 33);
    ctx.lineTo(46, 58);
    ctx.lineTo(10, 58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pinkMain;
    ctx.strokeStyle = pinkStroke;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(20, 7, 4.5, 9, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(31, 6, 4.5, 9, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(28, 22, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(45, 19, 11, 7.5, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pinkStroke;
    ctx.beginPath();
    ctx.arc(48, 18, 1.6, 0, Math.PI * 2);
    ctx.arc(52.5, 19, 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.beginPath();
    ctx.arc(23, 25, 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (isDead) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(28, 15);
      ctx.lineTo(34, 21);
      ctx.moveTo(34, 15);
      ctx.lineTo(28, 21);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(31, 17, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(32.5, 17, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pinkStroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(31, 24, 5, 0.2, Math.PI * 0.85);
      ctx.stroke();
    }

    ctx.restore();
  }

  /* ==================== 角色 2：拉布拉多 ==================== */
  function drawLabrador(ctx, x, y, state, legPhase, nightBlend, charCfg) {
    ctx.save();
    ctx.translate(x, y);

    var isDucking = state === 'duck';
    var isDead = state === 'dead';
    var isJumping = state === 'jump';

    var furMain = (charCfg && charCfg.primaryColor) || '#f5c77e';
    var furDark = '#c98a3c';
    var furStroke = nightBlend > 0.5 ? '#fde68a' : '#8a5319';
    var collarRed = (charCfg && charCfg.accentColor) || '#ef4444';

    var yShift = isDucking ? 12 : 0;
    var bob = (state === 'run') ? Math.abs(Math.sin(legPhase)) * -3 : 0;
    ctx.translate(0, yShift + bob);

    var bodyY = isDucking ? 12 : 34;
    var headY = isDucking ? 14 : 22;
    var headX = isDucking ? 54 : 44;

    // 摇摆的尾巴
    var tailWag = Math.sin(legPhase * 1.4) * 5;
    ctx.strokeStyle = furMain;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(10, bodyY + 8);
    ctx.quadraticCurveTo(2, bodyY - 2 + tailWag, 0, bodyY - 8 + tailWag);
    ctx.stroke();
    ctx.strokeStyle = furStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 四条腿奔跑动画
    var swing = (state === 'run') ? Math.sin(legPhase) * 8 : (isJumping ? 9 : 0);
    var legBottom = isDucking ? 34 : (isJumping ? 65 : 70);

    ctx.strokeStyle = furMain;
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    // 后腿
    ctx.beginPath();
    ctx.moveTo(16, bodyY + 16);
    ctx.lineTo(14 - swing, legBottom);
    ctx.moveTo(22, bodyY + 16);
    ctx.lineTo(22 + swing * 0.6, legBottom);
    // 前腿
    ctx.moveTo(38, bodyY + 16);
    ctx.lineTo(40 + swing, legBottom);
    ctx.moveTo(44, bodyY + 16);
    ctx.lineTo(46 - swing * 0.6, legBottom);
    ctx.stroke();

    // 爪子描边点缀
    ctx.fillStyle = furStroke;
    ctx.beginPath();
    ctx.arc(14 - swing, legBottom, 2.5, 0, Math.PI * 2);
    ctx.arc(40 + swing, legBottom, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 身体
    ctx.fillStyle = furMain;
    ctx.strokeStyle = furStroke;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(8, bodyY, 42, isDucking ? 18 : 24, 11);
    ctx.fill();
    ctx.stroke();

    // 红色项圈与金色小名牌
    ctx.strokeStyle = collarRed;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(39, bodyY + 2);
    ctx.lineTo(46, bodyY + 12);
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(46, bodyY + 14, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // 头部
    ctx.fillStyle = furMain;
    ctx.strokeStyle = furStroke;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(headX, headY, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 狗狗嘴部
    ctx.beginPath();
    ctx.roundRect(headX + 6, headY - 2, 13, 10, 5);
    ctx.fill();
    ctx.stroke();

    // 黑色大鼻头
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(headX + 18, headY + 1, 3.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 可爱吐出的粉红小舌头（奔跑/跳跃时）
    if (!isDead) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(headX + 13, headY + 9, 3, 4.2, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 标志性垂耳朵
    ctx.fillStyle = furDark;
    ctx.strokeStyle = furStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(headX - 6, headY + 4, 5.5, 10, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 眼睛
    if (isDead) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(headX + 2, headY - 6);
      ctx.lineTo(headX + 8, headY);
      ctx.moveTo(headX + 8, headY - 6);
      ctx.lineTo(headX + 2, headY);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(headX + 5, headY - 4, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX + 6, headY - 5, 1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /* ==================== 角色 3：超级玛丽 ==================== */
  function drawMario(ctx, x, y, state, legPhase, nightBlend, charCfg) {
    ctx.save();
    ctx.translate(x, y);

    var isDucking = state === 'duck';
    var isDead = state === 'dead';
    var isJumping = state === 'jump';

    var capRed = (charCfg && charCfg.primaryColor) || '#ef4444';
    var overallBlue = (charCfg && charCfg.accentColor) || '#2563eb';
    var skin = '#fed7aa';
    var brown = '#78350f';
    var stroke = nightBlend > 0.5 ? '#f8fafc' : '#1e293b';

    var bob = (state === 'run') ? Math.abs(Math.sin(legPhase)) * -3.5 : 0;
    if (isDucking) {
      ctx.translate(6, 6);
    } else {
      ctx.translate(0, bob);
    }

    var headY = isDucking ? 14 : 21;
    var bodyY = isDucking ? 24 : 35;
    var legY = isDucking ? 36 : 56;

    // 腿部与棕色靴子
    var l1 = (state === 'run') ? Math.sin(legPhase) * 8 : (isJumping ? -7 : 0);
    var l2 = (state === 'run') ? -l1 : (isJumping ? 7 : 0);

    ctx.strokeStyle = overallBlue;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, legY);
    ctx.lineTo(22 + l1, isDucking ? 42 : (isJumping ? 66 : 69));
    ctx.moveTo(34, legY);
    ctx.lineTo(34 + l2, isDucking ? 42 : (isJumping ? 66 : 69));
    ctx.stroke();

    ctx.fillStyle = brown;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(25 + l1, isDucking ? 43 : (isJumping ? 67 : 70), 7, 3.8, 0, 0, Math.PI * 2);
    ctx.ellipse(37 + l2, isDucking ? 43 : (isJumping ? 67 : 70), 7, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 红色上衣 + 蓝色背带裤
    ctx.fillStyle = capRed;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(14, bodyY, 28, isDucking ? 14 : 22, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = overallBlue;
    ctx.beginPath();
    ctx.roundRect(15, bodyY + (isDucking ? 5 : 9), 26, isDucking ? 10 : 14, 5);
    ctx.fill();
    ctx.stroke();

    // 背带与黄色纽扣
    ctx.fillRect(19, bodyY + 1, 4, 10);
    ctx.fillRect(33, bodyY + 1, 4, 10);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(21, bodyY + 11, 2.3, 0, Math.PI * 2);
    ctx.arc(35, bodyY + 11, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // 手臂与白手套（跳跃时经典单手举拳！）
    ctx.strokeStyle = capRed;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isJumping) {
      ctx.moveTo(39, bodyY + 6);
      ctx.lineTo(48, bodyY - 12);
      ctx.moveTo(16, bodyY + 8);
      ctx.lineTo(7, bodyY + 16);
    } else {
      ctx.moveTo(39, bodyY + 6);
      ctx.lineTo(47, bodyY + 14);
      ctx.moveTo(16, bodyY + 6);
      ctx.lineTo(8, bodyY + 14);
    }
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    if (isJumping) {
      ctx.beginPath();
      ctx.arc(49, bodyY - 14, 4.8, 0, Math.PI * 2);
      ctx.arc(6, bodyY + 16, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(48, bodyY + 15, 4.2, 0, Math.PI * 2);
      ctx.arc(7, bodyY + 15, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 头部与耳朵
    ctx.fillStyle = skin;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(28, headY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 棕色鬓角
    ctx.fillStyle = brown;
    ctx.beginPath();
    ctx.roundRect(15, headY - 3, 5, 9, 2);
    ctx.fill();

    // 标志性圆鼻子
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(40, headY + 1, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 标志性大胡子
    ctx.fillStyle = '#3b1d0a';
    ctx.beginPath();
    ctx.ellipse(37, headY + 6, 7.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛
    if (isDead) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(31, headY - 6);
      ctx.lineTo(36, headY - 1);
      ctx.moveTo(36, headY - 6);
      ctx.lineTo(31, headY - 1);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(34, headY - 4, 2, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 经典红色鸭舌帽 + M 徽章
    ctx.fillStyle = capRed;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(27, headY - 6, 13.5, Math.PI, Math.PI * 2);
    ctx.lineTo(47, headY - 6);
    ctx.lineTo(47, headY - 10);
    ctx.lineTo(14, headY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 帽檐
    ctx.beginPath();
    ctx.roundRect(26, headY - 10, 21, 5, 2.5);
    ctx.fill();
    ctx.stroke();

    // 白色 M 圆徽章
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(31, headY - 13, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = capRed;
    ctx.font = '900 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('M', 31, headY - 10);

    ctx.restore();
  }

  function drawCharacter(ctx, charCfgOrId, x, y, state, legPhase, nightBlend) {
    var cfg = (typeof charCfgOrId === 'object' && charCfgOrId) ? charCfgOrId : { id: charCfgOrId, skin: charCfgOrId };
    var skin = cfg.skin || cfg.id;
    if (skin === 'labrador') {
      drawLabrador(ctx, x, y, state, legPhase, nightBlend, cfg);
    } else if (skin === 'mario') {
      drawMario(ctx, x, y, state, legPhase, nightBlend, cfg);
    } else {
      drawPeppa(ctx, x, y, state, legPhase, nightBlend, cfg);
    }
  }

  /**
   * 绘制障碍物（带小花的仙人掌 / 木栅栏 / 泥坑水洼 / 飞翔小鸟）
   */
  function drawObstacle(ctx, obs, timeSec, nightBlend) {
    ctx.save();
    ctx.translate(obs.x, obs.y);

    if (obs.kind === 'cactus' || obs.kind === 'cactus-double') {
      var fill = nightBlend > 0.5 ? '#4ade80' : '#4d8b55';
      var stroke = nightBlend > 0.5 ? '#166534' : '#2d5a34';
      var count = obs.kind === 'cactus-double' ? 2 : 1;
      for (var i = 0; i < count; i++) {
        var ox = i * 26;
        var scaleH = i === 1 ? 0.82 : 1;
        var ch = obs.h * scaleH;
        var cy = obs.h - ch;

        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.roundRect(ox + 9, cy, 12, ch, 6);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(ox + 1, cy + ch * 0.28, 9, 7, 3);
        ctx.roundRect(ox + 1, cy + ch * 0.14, 7, ch * 0.22, 3);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(ox + 19, cy + ch * 0.42, 9, 7, 3);
        ctx.roundRect(ox + 21, cy + ch * 0.24, 7, ch * 0.25, 3);
        ctx.fill();
        ctx.stroke();

        if (i === 0) {
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.arc(ox + 15, cy - 2, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(ox + 15, cy - 2, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (obs.kind === 'fence') {
      ctx.fillStyle = nightBlend > 0.5 ? '#d97706' : '#b45309';
      ctx.strokeStyle = '#5c3317';
      ctx.lineWidth = 2;

      ctx.fillRect(0, 12, obs.w, 7);
      ctx.strokeRect(0, 12, obs.w, 7);
      ctx.fillRect(0, obs.h - 16, obs.w, 7);
      ctx.strokeRect(0, obs.h - 16, obs.w, 7);

      var posts = 3;
      for (var p = 0; p < posts; p++) {
        var px = 4 + p * ((obs.w - 18) / (posts - 1));
        ctx.beginPath();
        ctx.moveTo(px, 6);
        ctx.lineTo(px + 5, 0);
        ctx.lineTo(px + 10, 6);
        ctx.lineTo(px + 10, obs.h);
        ctx.lineTo(px, obs.h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (obs.kind === 'puddle') {
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(obs.w / 2, obs.h - 8, obs.w / 2, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(obs.w / 2, obs.h - 8, obs.w * 0.28, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      var splash = Math.sin(timeSec * 7) * 3;
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(obs.w * 0.3, obs.h - 18 + splash, 3.8, 0, Math.PI * 2);
      ctx.arc(obs.w * 0.7, obs.h - 20 - splash, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.kind === 'bird') {
      var wingUp = Math.sin(timeSec * 14 + obs.phase) > 0;
      ctx.fillStyle = nightBlend > 0.5 ? '#38bdf8' : '#0284c7';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.ellipse(26, 20, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(10, 18);
      ctx.lineTo(0, 21);
      ctx.lineTo(10, 24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = nightBlend > 0.5 ? '#7dd3fc' : '#38bdf8';
      ctx.beginPath();
      if (wingUp) {
        ctx.moveTo(20, 14);
        ctx.lineTo(30, 0);
        ctx.lineTo(36, 14);
      } else {
        ctx.moveTo(20, 22);
        ctx.lineTo(30, 36);
        ctx.lineTo(36, 22);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(17, 17, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(16, 17, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawCloud(ctx, x, y, scale, nightBlend) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = nightBlend > 0.5 ? 'rgba(148, 163, 184, 0.22)' : 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = nightBlend > 0.5 ? 'rgba(203, 213, 225, 0.3)' : 'rgba(186, 230, 253, 0.9)';
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.moveTo(10, 26);
    ctx.lineTo(66, 26);
    ctx.arc(64, 19, 7, Math.PI * 0.5, Math.PI * 1.5, true);
    ctx.arc(50, 12, 11, 0, Math.PI, true);
    ctx.arc(32, 10, 13, 0, Math.PI, true);
    ctx.arc(16, 18, 8, Math.PI * 1.5, Math.PI * 0.5, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHills(ctx, offset, nightBlend) {
    ctx.save();
    ctx.fillStyle = lerpColor([187, 247, 208], [30, 41, 59], nightBlend);
    ctx.globalAlpha = nightBlend > 0.5 ? 0.55 : 0.72;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (var x = -200; x <= WORLD_W + 260; x += 220) {
      var hx = x - (offset % 220);
      ctx.quadraticCurveTo(hx + 110, GROUND_Y - 58, hx + 220, GROUND_Y);
    }
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * 创建游戏实例
   */
  function createPeppaJump(container, api) {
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

    // 合并后台 config.json 中的自定义角色与难度配置
    var cfg = (api && api.config) || {};
    if (Array.isArray(cfg.characters) && cfg.characters.length > 0) {
      CHARACTERS = cfg.characters.map(function (c, i) {
        return Object.assign({
          id: 'char_' + i,
          label: '角色 ' + (i + 1),
          emoji: '🐷',
          skin: 'peppa',
          color: '#ff5d9e',
          bgTint: 'rgba(255, 93, 158, 0.16)',
          particleColor: c.color || '#ff9ec4'
        }, c, {
          bgTint: c.bgTint || 'rgba(255, 93, 158, 0.16)'
        });
      });
    }
    if (Array.isArray(cfg.difficulties) && cfg.difficulties.length > 0) {
      DIFFICULTIES = cfg.difficulties.map(function (d, i) {
        return Object.assign({
          id: 'diff_' + i,
          label: '难度 ' + (i + 1),
          emoji: '🌱',
          desc: '',
          color: '#22c55e',
          bgTint: 'rgba(34, 197, 94, 0.16)',
          baseSpeed: 260,
          maxSpeed: 500,
          accel: 6,
          gravity: 2250,
          fastDropGravity: 5600,
          jumpVelocity: -850,
          minGapFactor: 0.9,
          extraGap: 240,
          birdUnlockScore: 200,
          birdChance: 0.22
        }, d, {
          bgTint: d.bgTint || 'rgba(34, 197, 94, 0.16)'
        });
      });
    }
    var dayNightStep = Number(cfg.dayNightScoreStep) > 0 ? Number(cfg.dayNightScoreStep) : 500;

    // 角色选择（默认 0）
    var savedCharId = api.storage.get('char', 'peppa');
    var charIndex = 0;
    for (var ci = 0; ci < CHARACTERS.length; ci++) {
      if (CHARACTERS[ci].id === savedCharId) {
        charIndex = ci;
        break;
      }
    }

    // 难度选择（默认 0 = 简单）
    var savedDiffId = api.storage.get('diff', 'easy');
    var diffIndex = 0;
    for (var di = 0; di < DIFFICULTIES.length; di++) {
      if (DIFFICULTIES[di].id === savedDiffId) {
        diffIndex = di;
        break;
      }
    }

    // 待机/结束界面当前聚焦行：0 = 选角色，1 = 选难度
    var menuRow = 0;

    function currentChar() {
      return CHARACTERS[charIndex];
    }

    function currentDiff() {
      return DIFFICULTIES[diffIndex];
    }

    function loadDiffHighScore(diff) {
      return api.storage.getHighScore(diff.id);
    }

    function saveDiffHighScore(diff, val) {
      api.storage.setHighScore(diff.id, val);
    }

    var status = 'ready'; // 'ready' | 'playing' | 'gameover'
    var speed = currentDiff().baseSpeed;
    var score = 0;
    var highScore = loadDiffHighScore(currentDiff());
    var lastMilestone = 0;
    var milestoneFlashTimer = 0;
    var gameOverLockUntil = 0;
    var isNewRecord = false;
    var elapsedSec = 0;
    var nightBlend = 0;
    var hillOffset = 0;

    // 点击命中区域
    var charButtonRects = [];
    var diffButtonRects = [];

    var player = {
      x: 108,
      y: GROUND_Y - 72,
      w: 58,
      h: 72,
      duckW: 72,
      duckH: 48,
      vy: 0,
      grounded: true,
      ducking: false,
      legPhase: 0
    };

    var obstacles = [];
    var particles = [];
    var clouds = [
      { x: 200, y: 82, scale: 1.0, speed: 22 },
      { x: 540, y: 58, scale: 0.85, speed: 18 },
      { x: 820, y: 110, scale: 1.05, speed: 26 }
    ];
    var groundDots = [];
    for (var i = 0; i < 42; i++) {
      groundDots.push({
        x: Math.random() * WORLD_W,
        y: GROUND_Y + 12 + Math.random() * 18,
        w: 3 + Math.random() * 7
      });
    }

    var nextSpawnDist = 380;
    var distSinceSpawn = 0;

    function selectCharacter(newIdx) {
      var next = (newIdx + CHARACTERS.length) % CHARACTERS.length;
      if (next === charIndex) return;
      charIndex = next;
      api.storage.set('char', currentChar().id);
      api.audio.playFocus();
    }

    function selectDifficulty(newIdx) {
      var next = (newIdx + DIFFICULTIES.length) % DIFFICULTIES.length;
      if (next === diffIndex) return;
      diffIndex = next;
      var diff = currentDiff();
      highScore = loadDiffHighScore(diff);
      speed = diff.baseSpeed;
      api.storage.set('diff', diff.id);
      api.audio.playFocus();
    }

    function resize() {
      var rect = container.getBoundingClientRect();
      var dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    }

    function spawnParticles(x, y, color, count) {
      for (var k = 0; k < count; k++) {
        particles.push({
          x: x,
          y: y,
          vx: -70 - Math.random() * 110,
          vy: -40 - Math.random() * 130,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.55,
          size: 3 + Math.random() * 3.5,
          color: color
        });
      }
    }

    function resetRun() {
      var diff = currentDiff();
      status = 'playing';
      speed = diff.baseSpeed;
      score = 0;
      highScore = loadDiffHighScore(diff);
      lastMilestone = 0;
      milestoneFlashTimer = 0;
      isNewRecord = false;
      nightBlend = 0;

      player.y = GROUND_Y - player.h;
      player.vy = 0;
      player.grounded = true;
      player.ducking = false;
      player.legPhase = 0;

      obstacles = [];
      particles = [];
      distSinceSpawn = 0;
      nextSpawnDist = 360;
    }

    function triggerJump() {
      if (player.grounded) {
        player.vy = currentDiff().jumpVelocity;
        player.grounded = false;
        player.ducking = false;
        api.audio.playJump();
        spawnParticles(player.x + 26, GROUND_Y, '#86efac', 6);
      }
    }

    function spawnObstacle() {
      var diff = currentDiff();
      var roll = Math.random();
      var obs;

      if (score >= diff.birdUnlockScore && roll < diff.birdChance) {
        var flyHigh = Math.random() < 0.65;
        obs = {
          kind: 'bird',
          x: WORLD_W + 40,
          y: flyHigh ? (GROUND_Y - 82) : (GROUND_Y - 46),
          w: 48,
          h: 36,
          phase: Math.random() * Math.PI * 2
        };
      } else if (roll < 0.52) {
        obs = {
          kind: 'cactus',
          x: WORLD_W + 40,
          y: GROUND_Y - 56,
          w: 30,
          h: 56
        };
      } else if (roll < 0.70) {
        obs = {
          kind: 'cactus-double',
          x: WORLD_W + 40,
          y: GROUND_Y - 54,
          w: 56,
          h: 54
        };
      } else if (roll < 0.86) {
        obs = {
          kind: 'fence',
          x: WORLD_W + 40,
          y: GROUND_Y - 44,
          w: 48,
          h: 44
        };
      } else {
        obs = {
          kind: 'puddle',
          x: WORLD_W + 40,
          y: GROUND_Y - 22,
          w: 62,
          h: 24
        };
      }

      obstacles.push(obs);

      var minGap = Math.max(280, speed * diff.minGapFactor);
      nextSpawnDist = minGap + Math.random() * diff.extraGap;
      distSinceSpawn = 0;
    }

    function checkCollision() {
      var pw = player.ducking ? player.duckW : player.w;
      var ph = player.ducking ? player.duckH : player.h;
      var py = player.ducking ? (GROUND_Y - player.duckH) : player.y;

      var px1 = player.x + 13;
      var py1 = py + 11;
      var px2 = player.x + pw - 13;
      var py2 = py + ph - 6;

      for (var i = 0; i < obstacles.length; i++) {
        var o = obstacles[i];
        var ox1 = o.x + 8;
        var oy1 = o.y + 7;
        var ox2 = o.x + o.w - 8;
        var oy2 = o.y + o.h - 4;

        if (px1 < ox2 && px2 > ox1 && py1 < oy2 && py2 > oy1) {
          return true;
        }
      }
      return false;
    }

    function update(dt) {
      elapsedSec += dt;

      for (var c = 0; c < clouds.length; c++) {
        clouds[c].x -= clouds[c].speed * dt * (status === 'playing' ? 1.3 : 0.6);
        if (clouds[c].x < -100) {
          clouds[c].x = WORLD_W + 40 + Math.random() * 120;
          clouds[c].y = 46 + Math.random() * 88;
        }
      }

      for (var p = particles.length - 1; p >= 0; p--) {
        var pt = particles[p];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 420 * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(p, 1);
      }

      if (status !== 'playing') return;

      var diff = currentDiff();
      speed = Math.min(diff.maxSpeed, speed + diff.accel * dt);
      var dx = speed * dt;
      hillOffset += dx * 0.14;
      score += dt * (speed / 34);

      var milestone = Math.floor(score / 100);
      if (milestone > lastMilestone && milestone > 0) {
        lastMilestone = milestone;
        milestoneFlashTimer = 0.9;
        api.audio.playMilestone();
      }
      if (milestoneFlashTimer > 0) {
        milestoneFlashTimer = Math.max(0, milestoneFlashTimer - dt);
      }

      var targetNight = (Math.floor(score / dayNightStep) % 2 === 1) ? 1 : 0;
      nightBlend += (targetNight - nightBlend) * Math.min(1, dt * 2.2);

      for (var g = 0; g < groundDots.length; g++) {
        groundDots[g].x -= dx;
        if (groundDots[g].x < -10) {
          groundDots[g].x = WORLD_W + Math.random() * 30;
        }
      }

      if (!player.grounded) {
        var grav = player.ducking ? diff.fastDropGravity : diff.gravity;
        player.vy += grav * dt;
        player.y += player.vy * dt;
        if (player.y >= GROUND_Y - player.h) {
          player.y = GROUND_Y - player.h;
          player.vy = 0;
          player.grounded = true;
          spawnParticles(player.x + 28, GROUND_Y, '#86efac', 5);
        }
      } else {
        player.legPhase += dt * (speed / 26);
      }

      distSinceSpawn += dx;
      if (distSinceSpawn >= nextSpawnDist) {
        spawnObstacle();
      }

      for (var i = obstacles.length - 1; i >= 0; i--) {
        var obs = obstacles[i];
        var extra = obs.kind === 'bird' ? 50 * dt : 0;
        obs.x -= (dx + extra);
        if (obs.x + obs.w < -40) {
          obstacles.splice(i, 1);
        }
      }

      if (checkCollision()) {
        status = 'gameover';
        gameOverLockUntil = performance.now() + 280;
        api.audio.playHit();
        spawnParticles(player.x + 36, player.y + 32, currentChar().particleColor, 12);
        if (Math.floor(score) > highScore) {
          highScore = Math.floor(score);
          isNewRecord = true;
          saveDiffHighScore(diff, highScore);
        }
      }
    }

    function drawSelectorRow(ctx, items, selectedIdx, rowFocused, rowLabel, centerX, topY, isDark, outRects) {
      outRects.length = 0;
      var btnW = 136;
      var btnH = 44;
      var gap = 14;
      var totalW = items.length * btnW + (items.length - 1) * gap;
      var startX = centerX - totalW / 2 + 44;

      // 左侧行标签
      ctx.textAlign = 'right';
      ctx.fillStyle = rowFocused ? '#ff5d9e' : (isDark ? '#94a3b8' : '#64748b');
      ctx.font = (rowFocused ? '800' : '600') + ' 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText((rowFocused ? '▸ ' : '') + rowLabel, startX - 16, topY + 27);

      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var bx = startX + i * (btnW + gap);
        var selected = (i === selectedIdx);

        outRects.push({ index: i, x: bx, y: topY, w: btnW, h: btnH });

        ctx.save();
        if (selected) {
          ctx.shadowColor = item.color;
          ctx.shadowBlur = rowFocused ? 14 : 6;
          ctx.fillStyle = item.bgTint;
          ctx.strokeStyle = item.color;
          ctx.lineWidth = rowFocused ? 3 : 2.2;
        } else {
          ctx.fillStyle = isDark ? 'rgba(30, 41, 59, 0.72)' : 'rgba(255, 255, 255, 0.84)';
          ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(148, 163, 184, 0.42)';
          ctx.lineWidth = 1.6;
        }

        ctx.beginPath();
        ctx.roundRect(bx, topY, btnW, btnH, 12);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.fillStyle = selected ? (isDark ? '#ffffff' : '#0f172a') : (isDark ? '#cbd5e1' : '#475569');
        ctx.font = (selected ? '800' : '600') + ' 16px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        if (item.desc) {
          ctx.fillText(item.emoji + ' ' + item.label, bx + btnW / 2, topY + 20);
          ctx.fillStyle = selected ? item.color : '#94a3b8';
          ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
          ctx.fillText(item.desc, bx + btnW / 2, topY + 36);
        } else {
          ctx.fillText(item.emoji + ' ' + item.label, bx + btnW / 2, topY + 28);
        }
      }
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

    function render() {
      var cw = canvas.width;
      var ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      var skyTop = lerpColor([219, 239, 254], [15, 23, 42], nightBlend);
      var skyBot = lerpColor([254, 250, 243], [30, 27, 75], nightBlend);
      var skyGrad = ctx.createLinearGradient(0, 0, 0, ch);
      skyGrad.addColorStop(0, skyTop);
      skyGrad.addColorStop(1, skyBot);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, cw, ch);

      var tf = getTransform();
      ctx.save();
      ctx.translate(tf.offsetX, tf.offsetY);
      ctx.scale(tf.scale, tf.scale);

      // 太阳 / 月亮与星星
      if (nightBlend > 0.15) {
        ctx.save();
        ctx.globalAlpha = nightBlend;
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(825, 74, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skyTop;
        ctx.beginPath();
        ctx.arc(833, 68, 17, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        var stars = [[140, 62], [310, 46], [490, 80], [670, 52], [740, 102], [230, 120]];
        for (var s = 0; s < stars.length; s++) {
          var twinkle = 1.5 + Math.sin(elapsedSec * 4 + s) * 0.9;
          ctx.beginPath();
          ctx.arc(stars[s][0], stars[s][1], twinkle, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = 1 - nightBlend;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
        ctx.beginPath();
        ctx.arc(845, 72, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(845, 72, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (var c = 0; c < clouds.length; c++) {
        drawCloud(ctx, clouds[c].x, clouds[c].y, clouds[c].scale, nightBlend);
      }
      drawHills(ctx, hillOffset, nightBlend);

      // 草地与地面
      ctx.fillStyle = lerpColor([134, 239, 172], [30, 64, 55], nightBlend);
      ctx.fillRect(0, GROUND_Y, WORLD_W, 8);

      ctx.fillStyle = lerpColor([245, 235, 220], [15, 23, 42], nightBlend);
      ctx.fillRect(0, GROUND_Y + 8, WORLD_W, WORLD_H - GROUND_Y - 8);

      ctx.strokeStyle = lerpColor([74, 155, 98], [71, 85, 105], nightBlend);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(WORLD_W, GROUND_Y);
      ctx.stroke();

      ctx.fillStyle = lerpColor([180, 160, 138], [100, 116, 139], nightBlend);
      for (var g = 0; g < groundDots.length; g++) {
        ctx.fillRect(groundDots[g].x, groundDots[g].y, groundDots[g].w, 2.2);
      }

      for (var i = 0; i < obstacles.length; i++) {
        drawObstacle(ctx, obstacles[i], elapsedSec, nightBlend);
      }

      // 当前选中角色
      var pState = 'idle';
      if (status === 'gameover') {
        pState = 'dead';
      } else if (!player.grounded) {
        pState = 'jump';
      } else if (player.ducking) {
        pState = 'duck';
      } else if (status === 'playing') {
        pState = 'run';
      }

      var drawY = (pState === 'duck') ? (GROUND_Y - player.duckH) : player.y;
      var chObj = currentChar();
      drawCharacter(ctx, chObj, player.x, drawY, pState, player.legPhase, nightBlend);

      // 粒子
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

      // 左上角当前角色 + 难度徽章
      var diff = currentDiff();
      ctx.save();
      ctx.fillStyle = nightBlend > 0.5 ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.86)';
      ctx.strokeStyle = diff.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(26, 20, 212, 34, 999);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = nightBlend > 0.5 ? '#f8fafc' : '#1e293b';
      ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText(chObj.emoji + ' ' + chObj.label + '  ·  ' + diff.emoji + ' ' + diff.label, 132, 42);
      ctx.restore();

      // 右上角经典分数 HUD
      var scoreTextColor = lerpColor([51, 65, 85], [226, 232, 240], nightBlend);
      ctx.font = 'bold 26px "Courier New", Courier, monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('HI ' + padScore(highScore), WORLD_W - 142, 45);

      var showCurrentScore = true;
      if (milestoneFlashTimer > 0 && Math.floor(milestoneFlashTimer * 10) % 2 === 0) {
        showCurrentScore = false;
      }
      if (showCurrentScore) {
        ctx.fillStyle = scoreTextColor;
        ctx.fillText(padScore(score), WORLD_W - 34, 45);
      }

      // 待机选角色 + 选难度卡片
      if (status === 'ready') {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.strokeStyle = 'rgba(255, 93, 158, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(WORLD_W / 2 - 285, 68, 570, 218, 20);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#1e293b';
        ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('选择角色与难度（↑↓ 换行 · ←→ 切换）', WORLD_W / 2, 102);

        drawSelectorRow(ctx, CHARACTERS, charIndex, menuRow === 0, '选角色', WORLD_W / 2, 120, false, charButtonRects);
        drawSelectorRow(ctx, DIFFICULTIES, diffIndex, menuRow === 1, '选难度', WORLD_W / 2, 178, false, diffButtonRects);

        ctx.fillStyle = '#e11d48';
        ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按【确认键 / Enter / 空格】即可开始游戏', WORLD_W / 2, 262);
        ctx.restore();
      }

      // 游戏结束弹窗（同样支持随时换角色/换难度再来一局）
      if (status === 'gameover') {
        var darkCard = nightBlend > 0.5;
        ctx.save();
        ctx.fillStyle = darkCard ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)';
        ctx.strokeStyle = '#ff5d9e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(WORLD_W / 2 - 285, 42, 570, 276, 20);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = darkCard ? '#f8fafc' : '#1e293b';
        ctx.font = '900 28px "Courier New", Courier, monospace';
        ctx.fillText('G A M E   O V E R', WORLD_W / 2, 82);

        ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillStyle = isNewRecord ? '#f59e0b' : (darkCard ? '#cbd5e1' : '#475569');
        var scoreLine = chObj.emoji + ' ' + chObj.label + ' · ' + diff.emoji + ' ' + diff.label + '得分：' + padScore(score) + (isNewRecord ? ' 🎉新纪录!' : '');
        ctx.fillText(scoreLine, WORLD_W / 2, 112);

        drawSelectorRow(ctx, CHARACTERS, charIndex, menuRow === 0, '换角色', WORLD_W / 2, 128, darkCard, charButtonRects);
        drawSelectorRow(ctx, DIFFICULTIES, diffIndex, menuRow === 1, '换难度', WORLD_W / 2, 184, darkCard, diffButtonRects);

        ctx.fillStyle = '#ff5d9e';
        ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('按【确认键 / Enter / 空格】再来一局', WORLD_W / 2, 266);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('↑↓ 换行 · ←→ 切换角色/难度 · 按【返回 / Esc】回大厅', WORLD_W / 2, 296);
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

    function onCanvasPointerDown(e) {
      if (status === 'ready' || status === 'gameover') {
        var rect = canvas.getBoundingClientRect();
        var dpr = canvas.width / Math.max(1, rect.width);
        var cx = (e.clientX - rect.left) * dpr;
        var cy = (e.clientY - rect.top) * dpr;
        var tf = getTransform();
        var wx = (cx - tf.offsetX) / tf.scale;
        var wy = (cy - tf.offsetY) / tf.scale;

        for (var ci = 0; ci < charButtonRects.length; ci++) {
          var cb = charButtonRects[ci];
          if (wx >= cb.x && wx <= cb.x + cb.w && wy >= cb.y && wy <= cb.y + cb.h) {
            menuRow = 0;
            selectCharacter(cb.index);
            return;
          }
        }
        for (var di = 0; di < diffButtonRects.length; di++) {
          var db = diffButtonRects[di];
          if (wx >= db.x && wx <= db.x + db.w && wy >= db.y && wy <= db.y + db.h) {
            menuRow = 1;
            selectDifficulty(db.index);
            return;
          }
        }
      }

      if (status === 'ready') {
        resetRun();
        triggerJump();
      } else if (status === 'playing') {
        triggerJump();
      } else if (status === 'gameover' && performance.now() >= gameOverLockUntil) {
        resetRun();
        triggerJump();
      }
    }
    canvas.addEventListener('pointerdown', onCanvasPointerDown);

    return {
      start: function () {
        resize();
        lastTime = 0;
        rafId = global.requestAnimationFrame(loop);
      },

      stop: function () {
        destroyed = true;
        if (rafId) global.cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      },

      resize: resize,

      onKeyDown: function (action, meta) {
        // 待机 / 游戏结束时：↑↓ 切换选角色/选难度行，←→ 切换选项，OK 开始
        if (status === 'ready' || status === 'gameover') {
          if (action === 'UP' || action === 'DOWN') {
            if (meta && meta.repeat) return true;
            menuRow = (menuRow === 0) ? 1 : 0;
            api.audio.playFocus();
            return true;
          }
          if (action === 'LEFT' || action === 'RIGHT') {
            if (meta && meta.repeat) return true;
            var delta = action === 'RIGHT' ? 1 : -1;
            if (menuRow === 0) {
              selectCharacter(charIndex + delta);
            } else {
              selectDifficulty(diffIndex + delta);
            }
            return true;
          }
          if (action === 'OK') {
            if (meta && meta.repeat) return true;
            if (status === 'gameover' && performance.now() < gameOverLockUntil) return true;
            resetRun();
            triggerJump();
            return true;
          }
          return false;
        }

        // 游戏进行中
        if (action === 'UP' || action === 'OK') {
          if (meta && meta.repeat) return true;
          triggerJump();
          return true;
        }

        if (action === 'DOWN') {
          player.ducking = true;
          return true;
        }

        return false;
      },

      onKeyUp: function (action) {
        if (action === 'DOWN') {
          player.ducking = false;
          return true;
        }
        return false;
      }
    };
  }

  /**
   * 大厅右侧的实时田园动画预览（轮播展示三大角色跳跃）
   */
  function renderLobbyPreview(ctx, w, h, t) {
    var skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#dbeffe');
    skyGrad.addColorStop(1, '#fefaf3');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
    ctx.beginPath();
    ctx.arc(w - 86, 54, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(w - 86, 54, 19, 0, Math.PI * 2);
    ctx.fill();

    drawCloud(ctx, ((w - (t * 24) % (w + 140)) + 40), 38, 0.85, 0);
    drawCloud(ctx, ((w - ((t * 18) + 360) % (w + 140)) + 40), 72, 0.7, 0);

    var gy = h - 46;

    ctx.fillStyle = 'rgba(187, 247, 208, 0.78)';
    ctx.beginPath();
    ctx.moveTo(0, gy);
    for (var x = -120; x <= w + 200; x += 190) {
      var hx = x - ((t * 14) % 190);
      ctx.quadraticCurveTo(hx + 95, gy - 44, hx + 190, gy);
    }
    ctx.lineTo(w, gy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#86efac';
    ctx.fillRect(0, gy, w, 7);
    ctx.fillStyle = '#f5ebdc';
    ctx.fillRect(0, gy + 7, w, h - gy - 7);
    ctx.strokeStyle = '#4a9b62';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();

    var cycle = 3.8;
    var progress = (t % cycle) / cycle;
    var cactusX = w + 30 - progress * (w + 120);
    drawObstacle(ctx, { kind: 'cactus', x: cactusX, y: gy - 54, w: 30, h: 54 }, t, 0);

    // 预览展示当前选中的角色（默认小猪佩奇）
    var previewChar = global.TvStorage ? global.TvStorage.get('game_' + GAME_ID + '_char', 'peppa') : 'peppa';
    var charX = 128;
    var dist = cactusX - charX;
    var jumpY = 0;
    var pState = 'run';
    if (dist > -45 && dist < 115) {
      var u = (dist + 45) / 160;
      jumpY = -Math.sin(u * Math.PI) * 90;
      pState = 'jump';
    }
    drawCharacter(ctx, previewChar, charX, gy - 72 + jumpY, pState, t * 12, 0);

    ctx.font = 'bold 20px "Courier New", Courier, monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('HI 01828', w - 110, 34);
    ctx.fillStyle = '#475569';
    ctx.fillText(padScore((t * 12) % 99999), w - 24, 34);
  }

  // 通过标准 TvGameSDK 向平台注册本独立游戏包
  if (global.TvGameSDK) {
    global.TvGameSDK.register(GAME_ID, {
      create: createPeppaJump,
      renderPreview: renderLobbyPreview
    });
  }
})(window);
