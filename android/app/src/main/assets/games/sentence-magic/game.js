/**
 * 独立游戏包：造句大冒险（双层故事书架构：选故事 → 8 关逐关解锁连贯绘本）
 * 第一套完整故事：《小狗的一天》（8 关：早起出门 → 勇敢过小河 → 寻找好朋友 → 花园浇鲜花 → 草地一起玩 → 野餐吃苹果 → 点亮温暖灯 → 晚安烟花会）
 */
(function (global) {
  'use strict';

  var GAME_ID = 'sentence-magic';
  var WORLD_W = 960;
  var WORLD_H = 540;

  /* ==================== 有情感的中文语音引擎（离线 MP3 优先 + TTS 兜底） ==================== */
  var AUDIO_BASE_URL = '../games/sentence-magic/audio/';
  var SZDT_ASSET_URL = '../games/sentence-magic/assets/szdt/';
  var voiceTimer = null;
  var voiceRunId = 0;
  var voiceAudio = null;
  var wordAudio = null;
  var voiceMap = null;
  var voiceMapPromise = null;

  var szdtImgs = {};
  (function preloadSzdtImages() {
    var files = {
      field_stump: 'field_stump.jpg',
      field_weeds: 'field_weeds.jpg',
      field_harvest: 'field_harvest.jpg',
      farmer_idle: 'farmer_idle.png',
      farmer_happy: 'farmer_happy.png',
      farmer_wait: 'farmer_wait.png',
      farmer_sad: 'farmer_sad.png',
      rabbit_run: 'rabbit_run.png',
      rabbit_dizzy: 'rabbit_dizzy.png',
      dog_idle: 'dog_idle.png'
    };
    Object.keys(files).forEach(function (k) {
      var img = new global.Image();
      img.src = SZDT_ASSET_URL + files[k];
      szdtImgs[k] = img;
    });
  })();

  function loadVoiceMap() {
    if (voiceMap) return Promise.resolve(voiceMap);
    if (voiceMapPromise) return voiceMapPromise;
    if (typeof global.fetch !== 'function') {
      voiceMap = {};
      return Promise.resolve(voiceMap);
    }
    voiceMapPromise = global.fetch(AUDIO_BASE_URL + 'voice-map.json')
      .then(function (res) { return res.ok ? res.json() : {}; })
      .then(function (data) {
        voiceMap = data || {};
        return voiceMap;
      })
      .catch(function () {
        voiceMap = {};
        return voiceMap;
      });
    return voiceMapPromise;
  }

  // 提前预加载语音索引表
  loadVoiceMap();

  function pickBestZhVoice() {
    try {
      if (!global.speechSynthesis) return null;
      var voices = global.speechSynthesis.getVoices() || [];
      var zhVoices = voices.filter(function (v) {
        return v.lang && v.lang.toLowerCase().indexOf('zh') === 0;
      });
      if (zhVoices.length === 0) return null;
      var preferred = ['tingting', 'meijia', 'xiaoxiao', 'natural', 'enhanced', 'sinji', 'zh-cn'];
      for (var p = 0; p < preferred.length; p++) {
        for (var i = 0; i < zhVoices.length; i++) {
          var nameL = (zhVoices[i].name + ' ' + zhVoices[i].lang).toLowerCase();
          if (nameL.indexOf(preferred[p]) >= 0) return zhVoices[i];
        }
      }
      return zhVoices[0];
    } catch (e) {
      return null;
    }
  }

  function stopVoice() {
    voiceRunId += 1;
    if (voiceTimer) { clearTimeout(voiceTimer); voiceTimer = null; }
    if (voiceAudio) {
      try {
        voiceAudio.onended = null;
        voiceAudio.onerror = null;
        voiceAudio.pause();
        voiceAudio.currentTime = 0;
      } catch (e) {}
    }
    if (wordAudio) {
      try {
        wordAudio.pause();
        wordAudio.currentTime = 0;
      } catch (e) {}
    }
    try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
  }

  function speakCardWord(wordText, enabled) {
    if (!enabled || !wordText) return;
    var isMuted = global.TvAudio && typeof global.TvAudio.isMuted === 'function' && global.TvAudio.isMuted();
    if (isMuted) return;
    var clean = String(wordText).trim();
    if (!clean) return;
    loadVoiceMap().then(function (map) {
      var fname = map && map[clean] ? map[clean] : null;
      if (fname && typeof global.Audio === 'function') {
        try {
          if (voiceAudio && !voiceAudio.paused) voiceAudio.pause();
          if (!wordAudio) wordAudio = new global.Audio();
          wordAudio.pause();
          wordAudio.currentTime = 0;
          wordAudio.src = AUDIO_BASE_URL + fname;
          wordAudio.load();
          var p = wordAudio.play();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        } catch (e) {}
      } else if (global.speechSynthesis && typeof global.SpeechSynthesisUtterance === 'function') {
        try {
          global.speechSynthesis.cancel();
          var u = new global.SpeechSynthesisUtterance(clean);
          u.lang = 'zh-CN';
          u.rate = 0.88;
          u.pitch = 1.1;
          global.speechSynthesis.speak(u);
        } catch (e) {}
      }
    });
  }

  function speakViaWebSpeech(list, myRun, onDone) {
    if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== 'function') {
      voiceTimer = setTimeout(function () {
        if (myRun === voiceRunId && onDone) onDone();
      }, 1450);
      return;
    }

    var chosenVoice = pickBestZhVoice();
    var idx = 0;

    function playNext() {
      if (myRun !== voiceRunId) return;
      if (idx >= list.length) {
        if (onDone) onDone();
        return;
      }
      var seg = list[idx++];
      var finished = false;
      function finishSeg() {
        if (finished || myRun !== voiceRunId) return;
        finished = true;
        voiceTimer = setTimeout(playNext, seg.pause || 140);
      }
      try {
        var u = new global.SpeechSynthesisUtterance(seg.text);
        u.lang = 'zh-CN';
        if (chosenVoice) u.voice = chosenVoice;
        u.rate = seg.rate || 0.94;
        u.pitch = seg.pitch || 1.15;
        u.onend = finishSeg;
        u.onerror = finishSeg;
        global.speechSynthesis.speak(u);
        voiceTimer = setTimeout(finishSeg, Math.max(1700, seg.text.length * 250 + 1100));
      } catch (e) {
        finishSeg();
      }
    }
    playNext();
  }

  function speakExpressive(segments, enabled, onDone) {
    stopVoice();
    var myRun = voiceRunId;
    var list = Array.isArray(segments) ? segments : [];
    var isMuted = global.TvAudio && typeof global.TvAudio.isMuted === 'function' && global.TvAudio.isMuted();

    if (!enabled || isMuted || list.length === 0) {
      voiceTimer = setTimeout(function () {
        if (myRun === voiceRunId && onDone) onDone();
      }, 1450);
      return;
    }

    var fullText = list.map(function (s) { return s && s.text ? s.text : ''; }).join('').trim();

    loadVoiceMap().then(function (map) {
      if (myRun !== voiceRunId) return;
      var fname = map && fullText ? map[fullText] : null;
      if (!fname || typeof global.Audio !== 'function') {
        speakViaWebSpeech(list, myRun, onDone);
        return;
      }

      var finished = false;
      function finishAudio() {
        if (finished || myRun !== voiceRunId) return;
        finished = true;
        if (voiceTimer) { clearTimeout(voiceTimer); voiceTimer = null; }
        voiceTimer = setTimeout(function () {
          if (myRun === voiceRunId && onDone) onDone();
        }, 160);
      }

      try {
        if (!voiceAudio) {
          voiceAudio = new global.Audio();
        }
        voiceAudio.onended = finishAudio;
        voiceAudio.onerror = function () {
          if (finished || myRun !== voiceRunId) return;
          finished = true;
          if (voiceTimer) { clearTimeout(voiceTimer); voiceTimer = null; }
          speakViaWebSpeech(list, myRun, onDone);
        };
        voiceAudio.src = AUDIO_BASE_URL + fname;
        voiceAudio.load();
        var playPromise = voiceAudio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(function () {
            if (finished || myRun !== voiceRunId) return;
            finished = true;
            if (voiceTimer) { clearTimeout(voiceTimer); voiceTimer = null; }
            speakViaWebSpeech(list, myRun, onDone);
          });
        }
        // 安全兜底超时，防止个别老 WebView 漏触发 onended 导致卡在 narrating
        voiceTimer = setTimeout(finishAudio, Math.max(4500, fullText.length * 450 + 2500));
      } catch (e) {
        speakViaWebSpeech(list, myRun, onDone);
      }
    });
  }

  function playCheerChirp(audioApi) {
    if (audioApi && audioApi.playJump) audioApi.playJump();
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      var c = new AC();
      [0, 0.13].forEach(function (delay, i) {
        var o = c.createOscillator();
        var g = c.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(i === 0 ? 520 : 680, c.currentTime + delay);
        o.frequency.exponentialRampToValueAtTime(i === 0 ? 320 : 900, c.currentTime + delay + 0.09);
        g.gain.setValueAtTime(0.11, c.currentTime + delay);
        g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + 0.1);
        o.connect(g); g.connect(c.destination);
        o.start(c.currentTime + delay); o.stop(c.currentTime + delay + 0.11);
      });
    } catch (e) {}
  }

  /* ==================== 手绘绘本元素库 ==================== */
  function drawCloud(ctx, x, y, scale, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.globalAlpha = alpha !== undefined ? alpha : 0.92;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-28, 4, 18, 0, Math.PI * 2); ctx.arc(-6, -8, 25, 0, Math.PI * 2);
    ctx.arc(22, -2, 20, 0, Math.PI * 2); ctx.arc(38, 6, 14, 0, Math.PI * 2);
    ctx.roundRect(-36, 4, 80, 16, 8); ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.beginPath(); ctx.roundRect(-34, 14, 76, 6, 3); ctx.fill();
    ctx.restore();
  }

  function drawGoldenKey(ctx, x, y, rot, scale) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(scale || 1, scale || 1);
    ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(-10, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(-10, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.roundRect(-2, -3, 20, 6, 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(10, 3, 4, 6); ctx.fillRect(15, 3, 4, 5);
    ctx.restore();
  }

  function drawForestTree(ctx, x, y, scale, t, shakeAmount, hasKey, highlightKey) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(scale, scale);
    if (shakeAmount > 0) ctx.rotate(Math.sin(t * 28) * 0.12 * shakeAmount);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.beginPath(); ctx.ellipse(0, 56, 36, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-12, 0, 24, 56, 6); ctx.fill(); ctx.stroke();
    var sway = Math.sin(t * 2 + x) * 1.5;
    [[-28 + sway, -14, 30, '#16a34a'], [28 + sway, -12, 28, '#15803d'], [sway, -42, 36, '#4ade80'], [sway, -12, 32, '#22c55e']].forEach(function (p) {
      ctx.fillStyle = p[3]; ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p[0], p[1], p[2], 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    if (hasKey) {
      var kx = 24, ky = -30;
      if (highlightKey) {
        var kg = ctx.createRadialGradient(kx, ky, 4, kx, ky, 34);
        kg.addColorStop(0, 'rgba(254, 240, 138, ' + (0.6 + 0.35 * Math.sin(t * 7)) + ')');
        kg.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(kx, ky, 34, 0, Math.PI * 2); ctx.fill();
      }
      drawGoldenKey(ctx, kx, ky, Math.sin(t * 4) * 0.18, 1);
    }
    ctx.restore();
  }

  function drawCottage(ctx, x, y, t, locked, doorOpen, warmGlow, highlightDoor) {
    ctx.save();
    ctx.translate(x, y);
    if (warmGlow > 0) {
      var wg = ctx.createRadialGradient(0, 0, 20, 0, 0, 180 * warmGlow);
      wg.addColorStop(0, 'rgba(254, 240, 138, 0.72)'); wg.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(0, 0, 180 * warmGlow, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#b91c1c'; ctx.fillRect(28, -68, 16, 28);
    var puff = (t * 16) % 36;
    ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.72 - puff / 48) + ')';
    ctx.beginPath(); ctx.arc(36 + Math.sin(t * 3) * 4, -76 - puff, 9 + puff * 0.15, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.roundRect(-52, -20, 104, 76, 10); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#991b1b';
    ctx.beginPath(); ctx.moveTo(-66, -15); ctx.lineTo(0, -72); ctx.lineTo(66, -15); ctx.closePath(); ctx.fill(); ctx.stroke();

    if (highlightDoor) {
      var dg = ctx.createRadialGradient(0, 32, 8, 0, 32, 48);
      dg.addColorStop(0, 'rgba(254, 240, 138, ' + (0.6 + 0.35 * Math.sin(t * 7)) + ')');
      dg.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(0, 32, 48, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = doorOpen > 0.2 ? '#fef08a' : '#451a03';
    ctx.beginPath(); ctx.roundRect(-16, 10, 32, 46, [16, 16, 0, 0]); ctx.fill();

    ctx.save();
    ctx.translate(-16, 0); ctx.scale(Math.max(0.15, 1 - (doorOpen || 0) * 0.85), 1);
    ctx.fillStyle = '#d97706'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(0, 10, 32, 46, [16, 16, 0, 0]); ctx.fill(); ctx.stroke();
    ctx.restore();

    if (locked) {
      ctx.save(); ctx.translate(0, 32);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, -6, 7, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-10, -4, 20, 16, 4); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = (warmGlow > 0 || !locked) ? '#fde047' : '#94a3b8';
    ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -34, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawBoulder(ctx, x, y, r, rot, highlight, t) {
    ctx.save();
    ctx.translate(x, y);
    if (highlight) {
      var glow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.9);
      glow.addColorStop(0, 'rgba(254, 240, 138, ' + (0.55 + 0.3 * Math.sin(t * 6)) + ')');
      glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.88, r * 0.96, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(rot || 0);
    var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.15, 0, 0, r * 1.1);
    g.addColorStop(0, '#e2e8f0'); g.addColorStop(0.55, '#94a3b8'); g.addColorStop(1, '#475569');
    ctx.fillStyle = g; ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.84, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.62, r * 0.32, r * 0.14, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawAnimatedDog(ctx, x, y, pose, t, facing, scale) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(scale || 1, scale || 1);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.beginPath(); ctx.ellipse(0, 38, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
    if (facing < 0) ctx.scale(-1, 1);

    var isWalking = pose === 'walk';
    var isHappy = pose === 'happy' || pose === 'dance';
    var isPush = pose === 'push';
    var isSleep = pose === 'sleep';
    var isLook = pose === 'look';

    var hopY = isWalking ? Math.abs(Math.sin(t * 11)) * -8 : (isHappy ? Math.abs(Math.sin(t * 11)) * -18 : 0);
    ctx.translate(0, hopY + (isSleep ? 12 : 0));
    if (isPush) ctx.rotate(0.16);

    var dImg = szdtImgs.dog_idle;
    if (dImg && dImg.complete && dImg.naturalWidth > 0) {
      var dh = 108;
      var dw = dh * (dImg.naturalWidth / dImg.naturalHeight);
      var breath = Math.sin(t * 3) * 2.5;
      ctx.save();
      if (isSleep) ctx.rotate(-0.22);
      ctx.drawImage(dImg, -dw / 2, 36 - dh - breath, dw, dh);
      ctx.restore();
      if (isSleep) {
        var zOff2 = (t * 20) % 28;
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif'; ctx.globalAlpha = 1 - zOff2 / 28;
        ctx.fillText('Zzz', 30, -48 - zOff2);
      }
      ctx.restore();
      return;
    }

    var wag = Math.sin(t * (isHappy ? 18 : 10)) * 8;
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, 6); ctx.quadraticCurveTo(-40, -6 + wag, -34, -18 + wag); ctx.stroke();

    var swing = isWalking ? Math.sin(t * 11) * 10 : (isPush ? Math.sin(t * 14) * 5 : 0);
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 8;
    if (!isSleep) {
      ctx.beginPath();
      ctx.moveTo(-16, 18); ctx.lineTo(-18 - swing, 36);
      ctx.moveTo(-8, 18);  ctx.lineTo(-6 + swing * 0.7, 36);
      ctx.moveTo(14, 18);  ctx.lineTo(isPush ? 34 : (16 + swing), isPush ? 16 : 36);
      ctx.moveTo(20, 18);  ctx.lineTo(isPush ? 36 : (22 - swing * 0.7), isPush ? 24 : 36);
      ctx.stroke();
    }

    var fur = ctx.createRadialGradient(-4, 2, 6, 0, 10, 32);
    fur.addColorStop(0, '#fef08a'); fur.addColorStop(0.55, '#fbbf24'); fur.addColorStop(1, '#d97706');
    ctx.fillStyle = fur; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(-26, -4, 52, 30, 15); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#ef4444'; ctx.fillRect(6, -3, 14, 7);
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(20, 5, 4.5, 0, Math.PI * 2); ctx.fill();

    ctx.save(); ctx.translate(18, -14);
    if (isLook) ctx.rotate(-0.22);
    ctx.fillStyle = fur; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(-14, 4, 7.5, 15, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(16, 4, 11, 8.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.ellipse(23, 0, 4.8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    if (!isSleep && !isPush) { ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.ellipse(17, 12, 4, 5.5, 0.15, 0, Math.PI * 2); ctx.fill(); }
    if (isSleep) {
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(6, -4, 4.5, 0.2, Math.PI - 0.2); ctx.stroke();
    } else if (isHappy) {
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(6, -2, 5, Math.PI + 0.3, Math.PI * 2 - 0.3); ctx.stroke();
    } else {
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(6, -5, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(7.4, -6.5, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(251, 113, 133, 0.45)'; ctx.beginPath(); ctx.ellipse(2, 4, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (isSleep) {
      var zOff = (t * 20) % 28;
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px sans-serif'; ctx.globalAlpha = 1 - zOff / 28;
      ctx.fillText('Zzz', 34, -36 - zOff);
    } else if (isLook) {
      ctx.font = '30px sans-serif'; ctx.fillText('❓', 26, -46 + Math.sin(t * 8) * 5);
    } else if (isHappy) {
      ctx.font = '24px sans-serif'; ctx.fillText('💛', 28, -46 + Math.sin(t * 10) * 5);
    }
    ctx.restore();
  }

  function drawAnimatedBird(ctx, x, y, t, facing, carryingKey, funnyMode) {
    ctx.save();
    ctx.translate(x, y);
    if (facing < 0) ctx.scale(-1, 1);
    if (funnyMode === 'swim') ctx.rotate(Math.sin(t * 18) * 0.35);
    var flap = Math.sin(t * 14) * 14;
    var g = ctx.createRadialGradient(-4, -5, 4, 0, 0, 26);
    g.addColorStop(0, '#bae6fd'); g.addColorStop(0.55, '#38bdf8'); g.addColorStop(1, '#0284c7');
    ctx.fillStyle = g; ctx.strokeStyle = '#075985'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-20, 2); ctx.lineTo(-34, -6); ctx.lineTo(-32, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(240, 249, 255, 0.85)'; ctx.beginPath(); ctx.ellipse(4, 7, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath(); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(-20, -24 + flap, -24, 4 + flap * 0.5); ctx.quadraticCurveTo(-8, 8, -2, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(22, -5); ctx.lineTo(34, 0); ctx.lineTo(22, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (carryingKey) drawGoldenKey(ctx, 42, 6, 0.25, 0.85);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(12, -5, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(13.5, -5, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawAnimatedElephant(ctx, x, y, t, spraying, scale) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(scale || 1, scale || 1);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.beginPath(); ctx.ellipse(0, 44, 38, 10, 0, 0, Math.PI * 2); ctx.fill();
    var bob = Math.sin(t * 4) * 3;
    ctx.translate(0, bob);

    // 胖胖腿
    ctx.fillStyle = '#60a5fa'; ctx.strokeStyle = '#1e40af'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-26, 20, 14, 24, 6); ctx.roundRect(10, 20, 14, 24, 6); ctx.fill(); ctx.stroke();

    // 圆身体
    var eg = ctx.createRadialGradient(-8, -4, 6, 0, 6, 40);
    eg.addColorStop(0, '#bfdbfe'); eg.addColorStop(0.6, '#93c5fd'); eg.addColorStop(1, '#3b82f6');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.ellipse(-4, 6, 34, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 大耳朵
    ctx.fillStyle = '#93c5fd';
    ctx.beginPath(); ctx.ellipse(4, -8, 16, 22, -0.2 + Math.sin(t * 5) * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath(); ctx.ellipse(5, -6, 9, 13, -0.2, 0, Math.PI * 2); ctx.fill();

    // 头部与弯曲长鼻子
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(24, -10, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(40, -4);
    ctx.quadraticCurveTo(60, spraying ? -24 : 8, 66, spraying ? -18 : -4);
    ctx.stroke();
    ctx.strokeStyle = '#1e40af'; ctx.lineWidth = 2; ctx.stroke();

    // 喷出彩虹水柱！
    if (spraying) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 5; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(70, -18); ctx.quadraticCurveTo(130, -64, 188, 12); ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(30, -14, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(31.2, -15.2, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.45)'; ctx.beginPath(); ctx.arc(24, -4, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawAnimatedRabbit(ctx, x, y, pose, t, scale) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(scale || 1, scale || 1);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.beginPath(); ctx.ellipse(0, 38, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
    var hop = (pose === 'happy' || pose === 'hop') ? Math.abs(Math.sin(t * 9)) * -16 : Math.sin(t * 3) * -2;
    ctx.translate(0, hop);

    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-20, 18, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f472b6'; ctx.strokeStyle = '#be185d'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-20, 2, 40, 32, 14); ctx.fill(); ctx.stroke();

    [[-10, -34, -0.14], [10, -34, 0.14]].forEach(function (ear) {
      ctx.save(); ctx.translate(ear[0], ear[1]); ctx.rotate(ear[2] + Math.sin(t * 5) * 0.05);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbcfe8'; ctx.beginPath(); ctx.ellipse(0, 2, 4, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -10, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(-7, -12, 3.2, 0, Math.PI * 2); ctx.arc(7, -12, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.ellipse(0, -6, 3.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.5)';
    var cs = pose === 'blow' ? 7.5 : 4.5;
    ctx.beginPath(); ctx.arc(-13, -6, cs, 0, Math.PI * 2); ctx.arc(13, -6, cs, 0, Math.PI * 2); ctx.fill();
    if (pose === 'blow') { ctx.font = '22px sans-serif'; ctx.fillText('💨', 24, -8); }
    ctx.restore();
  }

  function drawLantern(ctx, x, y, lit, highlight, t) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.sin(t * 2.5) * 0.06);
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(0, -24); ctx.stroke();
    if (lit || highlight) {
      var r = lit ? 240 : 62;
      var glow = ctx.createRadialGradient(0, 0, 12, 0, 0, r);
      glow.addColorStop(0, lit ? 'rgba(254, 240, 138, 0.82)' : 'rgba(254, 240, 138, 0.45)');
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    }
    var lg = ctx.createRadialGradient(-6, -6, 4, 0, 0, 30);
    lg.addColorStop(0, lit ? '#fef08a' : '#fca5a5'); lg.addColorStop(0.55, lit ? '#f97316' : '#ef4444'); lg.addColorStop(1, '#991b1b');
    ctx.fillStyle = lg; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-12, -25, 24, 6); ctx.fillRect(-10, 20, 20, 5);
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 25); ctx.lineTo(0, 42); ctx.stroke();
    ctx.restore();
  }

  function drawBeachBall(ctx, x, y, r, rot, highlight, t) {
    ctx.save();
    ctx.translate(x, y);
    if (highlight) {
      var g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2);
      g.addColorStop(0, 'rgba(254, 240, 138, ' + (0.6 + 0.3 * Math.sin(t * 6)) + ')');
      g.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.rotate(rot || 0);
    var colors = ['#ef4444', '#facc15', '#38bdf8', '#22c55e', '#f472b6', '#ffffff'];
    for (var i = 0; i < 6; i++) {
      ctx.fillStyle = colors[i];
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawRedApple(ctx, x, y, r, bitten, highlight, t) {
    ctx.save();
    ctx.translate(x, y);
    if (highlight) {
      var g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2);
      g.addColorStop(0, 'rgba(254, 240, 138, ' + (0.6 + 0.3 * Math.sin(t * 6)) + ')');
      g.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 2, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.25, r * 0.22, r * 0.38, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -r + 2); ctx.lineTo(3, -r - 8); ctx.stroke();
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(9, -r - 2, 8, 4.5, -0.3, 0, Math.PI * 2); ctx.fill();
    if (bitten) {
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(r * 0.75, 2, r * 0.45, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawPeekAnimal(ctx, emoji, label, borderColor, x, y, progress) {
    var pop = Math.sin(Math.min(1, progress) * Math.PI);
    if (pop <= 0.02) return;
    ctx.save();
    ctx.translate(x, y + (1 - pop) * 70);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = borderColor || '#fb923c'; ctx.lineWidth = 3.5;
    ctx.shadowColor = 'rgba(15, 23, 42, 0.2)'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = '44px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 0, 2);
    ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillStyle = borderColor || '#ea580c';
    ctx.fillText(label, 0, -54);
    ctx.restore();
  }

  /* ==================== 主游戏实例 ==================== */
  function createSentenceAdventure(container, sdk) {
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

    var cfg = (sdk && sdk.config) || {};
    var stories = Array.isArray(cfg.stories) && cfg.stories.length > 0 ? cfg.stories : [];
    var voiceEnabled = cfg.voiceEnabled !== false;

    // 视图阶段: 'story_select' | 'level_select' | 'narrating' | 'choosing' | 'feedback' | 'finale' | 'won'
    var phase = 'story_select';
    var storyFocus = 0;
    var storyIdx = 0;
    var levelFocus = 0;
    var levelIdx = 0;
    var stepIdx = 0;
    var focusChoice = 1;
    var chosenWords = ['', '', ''];
    var elapsedSec = 0;
    var phaseTimer = 0;
    var subtitleText = '';

    // 逐关解锁进度持久化（默认只解锁第 1 关：clearedCount = 0 -> unlockedMax = 1）
    function getClearedCount(storyId) {
      var raw = parseInt(sdk.storage.get('cleared_' + storyId, '0'), 10);
      return isNaN(raw) ? 0 : Math.max(0, raw);
    }

    function isLevelUnlocked(storyId, idx) {
      return idx <= getClearedCount(storyId);
    }

    function isLevelCleared(storyId, idx) {
      return idx < getClearedCount(storyId);
    }

    function markLevelCleared(storyId, idx) {
      var prev = getClearedCount(storyId);
      if (idx + 1 > prev) {
        sdk.storage.set('cleared_' + storyId, idx + 1);
      }
      sdk.storage.setHighScore('', Math.max(prev, idx + 1) * 100);
    }

    // 守株待兔绘本场景状态
    var szdt = {
      farmerX: 250,
      farmerTargetX: 250,
      farmerPose: 'farmer_idle',
      farmerJump: 0,
      rabbitX: -120,
      rabbitTargetX: -120,
      rabbitPose: 'rabbit_run',
      rabbitVisible: false,
      shakeTimer: 0,
      dizzyStars: false,
      motes: []
    };
    for (var mi = 0; mi < 22; mi++) {
      szdt.motes.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        r: 1.8 + Math.random() * 2.8,
        vx: 14 + Math.random() * 22,
        vy: -6 + Math.random() * 14,
        a: 0.25 + Math.random() * 0.45,
        p: Math.random() * Math.PI * 2
      });
    }

    function isSzdtScene(sceneType) {
      return typeof sceneType === 'string' && sceneType.indexOf('szdt_') === 0;
    }

    function isNewStoryScene(sceneType) {
      return typeof sceneType === 'string' && (
        sceneType.indexOf('gt_') === 0 ||
        sceneType.indexOf('xm_') === 0 ||
        sceneType.indexOf('sz_') === 0
      );
    }

    // 3本新绘本通用动画状态（龟兔赛跑 / 小马过河 / 三只小猪）
    var storyAnim = {
      aX: 220, aTargetX: 220, aJump: 0,
      bX: 620, bTargetX: 620, bJump: 0,
      blowing: 0, houseFall: 0, windPhase: 0,
      sleeping: false, wonGlow: false
    };

    function drawStoryTurtle(c, x, y, t, scale, hasCrown) {
      c.save();
      c.translate(x, y);
      c.scale(scale || 1, scale || 1);
      var bob = Math.abs(Math.sin(t * 5)) * 3;
      c.fillStyle = 'rgba(48, 34, 15, 0.24)';
      c.beginPath(); c.ellipse(0, 26, 42, 10, 0, 0, Math.PI * 2); c.fill();
      // 小腿
      c.fillStyle = '#84cc16'; c.strokeStyle = '#3f6212'; c.lineWidth = 2.4;
      var leg = Math.sin(t * 6) * 5;
      c.beginPath(); c.ellipse(-20 + leg, 20, 10, 7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(18 - leg, 20, 10, 7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      // 绿龟壳
      c.fillStyle = '#22c55e'; c.strokeStyle = '#14532d'; c.lineWidth = 3;
      c.beginPath(); c.arc(0, 14 - bob, 36, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#4ade80';
      c.beginPath(); c.arc(0, 6 - bob, 22, Math.PI, 0); c.closePath(); c.fill();
      // 乌龟头
      c.fillStyle = '#a3e635'; c.strokeStyle = '#3f6212'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(42, 4 - bob, 16, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#1e293b'; c.beginPath(); c.arc(47, 0 - bob, 3.2, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(48, -1 - bob, 1.2, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#3f6212'; c.lineWidth = 2;
      c.beginPath(); c.arc(46, 6 - bob, 5, 0.1, Math.PI - 0.3); c.stroke();
      if (hasCrown) {
        c.fillStyle = '#fde047'; c.strokeStyle = '#b45309'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(31, -11 - bob); c.lineTo(35, -24 - bob); c.lineTo(42, -16 - bob); c.lineTo(49, -24 - bob); c.lineTo(53, -11 - bob); c.closePath(); c.fill(); c.stroke();
      }
      c.restore();
    }

    function drawStoryHorse(c, x, y, t, scale, carrySack) {
      c.save();
      c.translate(x, y);
      c.scale(scale || 1, scale || 1);
      var bob = Math.abs(Math.sin(t * 7)) * 5;
      c.fillStyle = 'rgba(48, 34, 15, 0.24)';
      c.beginPath(); c.ellipse(0, 52, 46, 11, 0, 0, Math.PI * 2); c.fill();
      // 四条腿
      c.strokeStyle = '#78350f'; c.lineWidth = 9; c.lineCap = 'round';
      var sw = Math.sin(t * 7) * 8;
      c.beginPath(); c.moveTo(-24, 14 - bob); c.lineTo(-28 + sw, 48); c.stroke();
      c.beginPath(); c.moveTo(-10, 14 - bob); c.lineTo(-10 - sw, 48); c.stroke();
      c.beginPath(); c.moveTo(16, 14 - bob); c.lineTo(14 + sw, 48); c.stroke();
      c.beginPath(); c.moveTo(28, 14 - bob); c.lineTo(30 - sw, 48); c.stroke();
      // 尾巴
      c.strokeStyle = '#451a03'; c.lineWidth = 7;
      c.beginPath(); c.moveTo(-36, -2 - bob); c.quadraticCurveTo(-56, 8 + Math.sin(t * 6) * 5, -50, 26); c.stroke();
      // 身体
      c.fillStyle = '#d97706'; c.strokeStyle = '#78350f'; c.lineWidth = 2.8;
      c.beginPath(); c.ellipse(0, 0 - bob, 40, 24, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      // 麦袋
      if (carrySack) {
        c.fillStyle = '#fef3c7'; c.strokeStyle = '#b45309'; c.lineWidth = 2.4;
        c.beginPath(); c.ellipse(-2, -22 - bob, 24, 15, -0.1, 0, Math.PI * 2); c.fill(); c.stroke();
      }
      // 脖子与头
      c.fillStyle = '#d97706'; c.strokeStyle = '#78350f'; c.lineWidth = 2.8;
      c.beginPath(); c.roundRect(22, -46 - bob, 22, 42, 10); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(44, -44 - bob, 22, 16, 0.25, 0, Math.PI * 2); c.fill(); c.stroke();
      // 耳朵与眼睛
      c.fillStyle = '#b45309';
      c.beginPath(); c.moveTo(32, -56 - bob); c.lineTo(36, -72 - bob); c.lineTo(44, -56 - bob); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#1e293b'; c.beginPath(); c.arc(46, -47 - bob, 3.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(47.5, -48.5 - bob, 1.3, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    function drawStoryOx(c, x, y, t, scale) {
      c.save();
      c.translate(x, y);
      c.scale(scale || 1, scale || 1);
      var bob = Math.sin(t * 2.5) * 2.5;
      c.fillStyle = 'rgba(48, 34, 15, 0.26)';
      c.beginPath(); c.ellipse(0, 62, 58, 13, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#451a03'; c.lineWidth = 12; c.lineCap = 'round';
      [-34, -14, 18, 36].forEach(function (lx) {
        c.beginPath(); c.moveTo(lx, 18 - bob); c.lineTo(lx, 56); c.stroke();
      });
      c.fillStyle = '#92400e'; c.strokeStyle = '#451a03'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(0, 0 - bob, 54, 34, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      // 朝左看小马的牛头与弯角
      c.beginPath(); c.ellipse(-48, -14 - bob, 26, 22, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#fef3c7'; c.lineWidth = 5;
      c.beginPath(); c.arc(-48, -32 - bob, 18, Math.PI * 0.15, Math.PI * 0.85, true); c.stroke();
      c.fillStyle = '#1e293b'; c.beginPath(); c.arc(-56, -18 - bob, 3.8, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    function drawStorySquirrel(c, x, y, t, scale) {
      c.save();
      c.translate(x, y);
      c.scale(scale || 1, scale || 1);
      var hop = Math.abs(Math.sin(t * 7)) * 6;
      // 蓬松大尾巴
      c.fillStyle = '#ea580c'; c.strokeStyle = '#9a3412'; c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(22, -16 - hop, 18, 28, 0.4, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#fb923c';
      c.beginPath(); c.ellipse(0, 4 - hop, 14, 18, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.arc(-4, -18 - hop, 13, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#1e293b'; c.beginPath(); c.arc(-9, -20 - hop, 2.8, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    function drawStoryPig(c, x, y, t, scale, shirtColor) {
      c.save();
      c.translate(x, y);
      c.scale(scale || 1, scale || 1);
      var bob = Math.abs(Math.sin(t * 5.5 + x)) * 5;
      c.fillStyle = 'rgba(48, 34, 15, 0.22)';
      c.beginPath(); c.ellipse(0, 44, 30, 8, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = shirtColor || '#38bdf8'; c.strokeStyle = '#1e293b'; c.lineWidth = 2.4;
      c.beginPath(); c.roundRect(-20, 4 - bob, 40, 36, 12); c.fill(); c.stroke();
      c.fillStyle = '#fbcfe8'; c.strokeStyle = '#be185d'; c.lineWidth = 2.6;
      c.beginPath(); c.arc(0, -14 - bob, 24, 0, Math.PI * 2); c.fill(); c.stroke();
      // 猪耳朵
      c.beginPath(); c.ellipse(-16, -34 - bob, 8, 10, -0.4, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(16, -34 - bob, 8, 10, 0.4, 0, Math.PI * 2); c.fill(); c.stroke();
      // 猪鼻子
      c.fillStyle = '#f472b6';
      c.beginPath(); c.ellipse(0, -10 - bob, 11, 7.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#831843';
      c.beginPath(); c.arc(-4, -10 - bob, 2, 0, Math.PI * 2); c.arc(4, -10 - bob, 2, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#1e293b';
      c.beginPath(); c.arc(-9, -20 - bob, 3, 0, Math.PI * 2); c.arc(9, -20 - bob, 3, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    function drawStoryWolf(c, x, y, t, scale, puffing, facing) {
      c.save();
      c.translate(x, y);
      c.scale((facing || -1) * (scale || 1), scale || 1);
      var bob = Math.abs(Math.sin(t * 7)) * 5;
      c.fillStyle = 'rgba(48, 34, 15, 0.26)';
      c.beginPath(); c.ellipse(0, 56, 36, 10, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#64748b'; c.strokeStyle = '#1e293b'; c.lineWidth = 2.8;
      c.beginPath(); c.roundRect(-24, -4 - bob, 48, 54, 16); c.fill(); c.stroke();
      c.beginPath(); c.arc(0, -24 - bob, 24, 0, Math.PI * 2); c.fill(); c.stroke();
      // 尖耳朵
      c.beginPath(); c.moveTo(-18, -42 - bob); c.lineTo(-10, -64 - bob); c.lineTo(-2, -44 - bob); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(2, -44 - bob); c.lineTo(12, -64 - bob); c.lineTo(18, -42 - bob); c.closePath(); c.fill(); c.stroke();
      // 鼓腮帮子
      c.fillStyle = '#cbd5e1';
      c.beginPath(); c.ellipse(18, -18 - bob, puffing ? 18 : 13, puffing ? 15 : 10, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#1e293b'; c.beginPath(); c.arc(8, -30 - bob, 3.5, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    function drawStoryHouse(c, x, y, kind, tilted) {
      c.save();
      c.translate(x, y);
      if (tilted) c.rotate(0.28);
      if (kind === 'straw') {
        c.fillStyle = '#fde68a'; c.strokeStyle = '#b45309'; c.lineWidth = 3;
        c.beginPath(); c.roundRect(-55, -20, 110, 84, 8); c.fill(); c.stroke();
        c.fillStyle = '#f59e0b';
        c.beginPath(); c.moveTo(-72, -14); c.lineTo(0, -82); c.lineTo(72, -14); c.closePath(); c.fill(); c.stroke();
      } else if (kind === 'wood') {
        c.fillStyle = '#d97706'; c.strokeStyle = '#78350f'; c.lineWidth = 3;
        c.beginPath(); c.roundRect(-58, -22, 116, 86, 6); c.fill(); c.stroke();
        c.fillStyle = '#92400e';
        c.beginPath(); c.moveTo(-74, -16); c.lineTo(0, -84); c.lineTo(74, -16); c.closePath(); c.fill(); c.stroke();
      } else {
        // 坚固红砖屋 + 烟囱
        c.fillStyle = '#991b1b'; c.fillRect(32, -84, 20, 42);
        c.fillStyle = '#dc2626'; c.strokeStyle = '#7f1d1d'; c.lineWidth = 3.2;
        c.beginPath(); c.roundRect(-66, -26, 132, 92, 6); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.6;
        for (var by = -6; by < 56; by += 18) {
          c.beginPath(); c.moveTo(-64, by); c.lineTo(64, by); c.stroke();
        }
        c.fillStyle = '#b91c1c'; c.strokeStyle = '#450a0a'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(-80, -20); c.lineTo(0, -90); c.lineTo(80, -20); c.closePath(); c.fill(); c.stroke();
      }
      c.fillStyle = '#78350f';
      c.beginPath(); c.roundRect(-16, 16, 32, 48, [14, 14, 0, 0]); c.fill();
      c.fillStyle = '#fef08a';
      c.beginPath(); c.arc(0, -40, 11, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    function renderGuiTuScene(lv) {
      var t = lv.sceneType;
      var bgImg = szdtImgs.field_harvest || szdtImgs.field_stump;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        var z = 1.02 + Math.sin(elapsedSec * 0.35) * 0.016;
        ctx.drawImage(bgImg, (WORLD_W - WORLD_W * z) / 2, (WORLD_H - WORLD_H * z) / 2, WORLD_W * z, WORLD_H * z);
      } else {
        renderDaySkyAndMeadow();
      }
      // 森林赛道与终点红旗
      ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
      ctx.beginPath(); ctx.roundRect(-20, 360, WORLD_W + 40, 74, 24); ctx.fill();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3; ctx.setLineDash([16, 12]);
      ctx.beginPath(); ctx.moveTo(0, 397); ctx.lineTo(WORLD_W, 397); ctx.stroke(); ctx.setLineDash([]);
      if (t === 'gt_chase' || t === 'gt_win' || t === 'gt_pass') {
        ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(835, 250); ctx.lineTo(835, 434); ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.moveTo(835, 252); ctx.lineTo(898, 274); ctx.lineTo(835, 296); ctx.closePath(); ctx.fill();
      }
      // 小白兔（复用素材库水彩透明图）
      var rKey = storyAnim.sleeping ? 'rabbit_dizzy' : 'rabbit_run';
      var rImg = szdtImgs[rKey];
      if (rImg && rImg.complete && rImg.naturalWidth > 0) {
        var rh = storyAnim.sleeping ? 112 : 104;
        var rw = rh * (rImg.naturalWidth / rImg.naturalHeight);
        var rHop = !storyAnim.sleeping ? Math.abs(Math.sin(elapsedSec * 12)) * 18 : 0;
        ctx.drawImage(rImg, storyAnim.aX - rw / 2, 398 - rh - rHop, rw, rh);
        if (storyAnim.sleeping) {
          var zo = (elapsedSec * 22) % 34;
          ctx.save(); ctx.fillStyle = '#ffffff'; ctx.font = '900 24px sans-serif'; ctx.globalAlpha = 1 - zo / 34;
          ctx.fillText('Zzz', storyAnim.aX + 32, 290 - zo); ctx.restore();
        }
      }
      // 小乌龟
      drawStoryTurtle(ctx, storyAnim.bX, 398 - Math.abs(Math.sin(storyAnim.bJump * Math.PI * 2)) * 16, elapsedSec, 1.05, t === 'gt_win');
    }

    function renderXiaoMaScene(lv) {
      var t = lv.sceneType;
      renderDaySkyAndMeadow();
      // 清澈小河
      var rg = ctx.createLinearGradient(440, 268, 690, WORLD_H);
      rg.addColorStop(0, '#38bdf8'); rg.addColorStop(1, '#0284c7');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(475, 268); ctx.quadraticCurveTo(430, 380, 455, WORLD_H);
      ctx.lineTo(700, WORLD_H); ctx.quadraticCurveTo(670, 380, 695, 268); ctx.closePath(); ctx.fill();
      // 水波
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3;
      for (var w = 0; w < 5; w++) {
        var wy = 290 + w * 46, wx = 505 + ((elapsedSec * 24 + w * 32) % 100);
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 20, wy - 6, wx + 40, wy); ctx.stroke();
      }
      // 对岸风车磨坊
      drawCottage(ctx, 835, 285, elapsedSec, false, 0.3, 0.3, false);
      ctx.save(); ctx.translate(835, 222); ctx.rotate(elapsedSec * 1.4);
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 6;
      for (var b = 0; b < 4; b++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -48); ctx.stroke(); }
      ctx.restore();
      drawForestTree(ctx, 110, 240, 1.05, elapsedSec, 0, false, false);

      // 角色
      drawStoryHorse(ctx, storyAnim.aX, 345 - Math.abs(Math.sin(storyAnim.aJump * Math.PI * 2)) * 16, elapsedSec, 1.05, true);
      if (t === 'xm_ox') drawStoryOx(ctx, 415, 342, elapsedSec, 1.0);
      if (t === 'xm_squirrel') drawStorySquirrel(ctx, 390, 295, elapsedSec, 1.15);
    }

    function renderSanZhuScene(lv) {
      var t = lv.sceneType;
      renderDaySkyAndMeadow();
      drawForestTree(ctx, 105, 238, 1.0, elapsedSec, 0, false, false);
      drawForestTree(ctx, 865, 238, 1.0, elapsedSec, 0, false, false);

      if (t === 'sz_start') {
        drawStoryPig(ctx, 320, 355, elapsedSec, 1.0, '#f59e0b');
        drawStoryPig(ctx, 480, 355, elapsedSec + 1, 1.0, '#38bdf8');
        drawStoryPig(ctx, 640, 355, elapsedSec + 2, 1.0, '#22c55e');
      } else if (t === 'sz_straw') {
        drawStoryHouse(ctx, 560, 316, 'straw', false);
        drawStoryPig(ctx, storyAnim.aX, 358, elapsedSec, 1.05, '#f59e0b');
      } else if (t === 'sz_wood') {
        drawStoryHouse(ctx, 560, 316, 'wood', false);
        drawStoryPig(ctx, storyAnim.aX, 358, elapsedSec, 1.05, '#38bdf8');
      } else if (t === 'sz_brick') {
        drawStoryHouse(ctx, 560, 316, 'brick', false);
        drawStoryPig(ctx, storyAnim.aX, 358, elapsedSec, 1.05, '#22c55e');
      } else if (t === 'sz_wolf') {
        drawStoryHouse(ctx, 310, 316, 'straw', storyAnim.houseFall > 0);
        drawStoryHouse(ctx, 670, 316, 'brick', false);
        drawStoryWolf(ctx, storyAnim.bX, 345, elapsedSec, 1.05, storyAnim.blowing > 0, -1);
        if (storyAnim.blowing > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
          for (var wi = 0; wi < 3; wi++) {
            var wx2 = storyAnim.bX - 60 - ((elapsedSec * 160 + wi * 45) % 140);
            ctx.beginPath(); ctx.moveTo(wx2, 305 + wi * 18); ctx.lineTo(wx2 - 42, 305 + wi * 18); ctx.stroke();
          }
        }
      } else if (t === 'sz_win') {
        drawStoryHouse(ctx, 460, 316, 'brick', false);
        drawStoryPig(ctx, 290, 358, elapsedSec, 0.95, '#f59e0b');
        drawStoryPig(ctx, 360, 358, elapsedSec + 1, 0.95, '#38bdf8');
        drawStoryPig(ctx, 610, 358, elapsedSec + 2, 0.95, '#22c55e');
        if (storyAnim.bX < 1050) {
          drawStoryWolf(ctx, storyAnim.bX, 345, elapsedSec, 1.0, false, 1);
        }
      }
    }

    function drawSzdtStar(c, x, y, r, rot, color, alpha) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.beginPath();
      for (var si = 0; si < 5; si++) {
        var a1 = (si * 72 - 90) * Math.PI / 180;
        var a2 = ((si * 72 + 36) - 90) * Math.PI / 180;
        if (si === 0) c.moveTo(Math.cos(a1) * r, Math.sin(a1) * r);
        else c.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
        c.lineTo(Math.cos(a2) * (r * 0.45), Math.sin(a2) * (r * 0.45));
      }
      c.closePath();
      c.fill();
      c.restore();
    }

    function renderSzdtScene(lv) {
      var t = lv.sceneType;
      var bgKey = 'field_stump';
      if (t === 'szdt_weeds') bgKey = 'field_weeds';
      else if (t === 'szdt_harvest') bgKey = 'field_harvest';

      var shakeX = szdt.shakeTimer > 0 ? Math.sin(szdt.shakeTimer * 55) * 9 * (szdt.shakeTimer / 0.45) : 0;
      var shakeY = szdt.shakeTimer > 0 ? Math.cos(szdt.shakeTimer * 48) * 5 * (szdt.shakeTimer / 0.45) : 0;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // 1. 绘本底图（柔和 Ken Burns 呼吸感）
      var bgImg = szdtImgs[bgKey];
      var zoom = 1.02 + Math.sin(elapsedSec * 0.35) * 0.018;
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        var bw = WORLD_W * zoom;
        var bh = WORLD_H * zoom;
        ctx.drawImage(bgImg, (WORLD_W - bw) / 2, (WORLD_H - bh) / 2, bw, bh);
      } else {
        renderDaySkyAndMeadow();
      }

      // 2. 阳光氛围光晕（晴天与丰收关更温暖）
      if (t !== 'szdt_weeds') {
        var rg = ctx.createRadialGradient(WORLD_W * 0.86, WORLD_H * 0.1, 10, WORLD_W * 0.86, WORLD_H * 0.1, 420);
        var sunA = 0.22 + 0.08 * Math.sin(elapsedSec * 1.4);
        rg.addColorStop(0, 'rgba(255, 246, 198, ' + sunA + ')');
        rg.addColorStop(1, 'rgba(255, 246, 198, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }

      // 3. 农夫多姿态透明图
      var fImg = szdtImgs[szdt.farmerPose];
      if (fImg && fImg.complete && fImg.naturalWidth > 0) {
        var isWait = (szdt.farmerPose === 'farmer_wait');
        var fTargetH = isWait ? 195 : 242;
        var fW = fTargetH * (fImg.naturalWidth / fImg.naturalHeight);
        var walkBob = Math.abs(szdt.farmerTargetX - szdt.farmerX) > 4 ? Math.abs(Math.sin(elapsedSec * 12)) * 12 : 0;
        var breathBob = Math.sin(elapsedSec * 2.5) * 3;
        var cheerBob = szdt.farmerJump > 0 ? Math.sin(szdt.farmerJump * Math.PI * 3) * 18 : 0;
        var fx = szdt.farmerX - fW / 2;
        var fy = (isWait ? 445 : 448) - fTargetH - walkBob - breathBob - Math.abs(cheerBob);

        // 柔和地面阴影
        ctx.save();
        ctx.fillStyle = 'rgba(48, 34, 15, 0.28)';
        ctx.beginPath();
        ctx.ellipse(szdt.farmerX, 444, fW * 0.36, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.drawImage(fImg, fx, fy, fW, fTargetH);
      }

      // 4. 小白兔多姿态透明图
      if (szdt.rabbitVisible) {
        var rImg = szdtImgs[szdt.rabbitPose];
        if (rImg && rImg.complete && rImg.naturalWidth > 0) {
          var isDizzy = (szdt.rabbitPose === 'rabbit_dizzy');
          var rH = isDizzy ? 132 : 112;
          var rW = rH * (rImg.naturalWidth / rImg.naturalHeight);
          var hopY = (!isDizzy && Math.abs(szdt.rabbitTargetX - szdt.rabbitX) > 6) ? Math.abs(Math.sin(elapsedSec * 15)) * 28 : 0;
          var sway = isDizzy ? Math.sin(elapsedSec * 3.5) * 0.06 : 0;
          var rx = szdt.rabbitX;
          var ry = (isDizzy ? 438 : 426) - hopY;

          ctx.save();
          ctx.fillStyle = 'rgba(48, 34, 15, 0.24)';
          ctx.beginPath();
          ctx.ellipse(rx, 434, rW * 0.34, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.translate(rx, ry);
          ctx.rotate(sway);
          ctx.drawImage(rImg, -rW / 2, -rH, rW, rH);
          ctx.restore();
        }
      }

      // 5. 晕眩旋转星环
      if (szdt.dizzyStars && szdt.rabbitVisible) {
        for (var ds = 0; ds < 3; ds++) {
          var ang = elapsedSec * 3.4 + ds * (Math.PI * 2 / 3);
          var sx = szdt.rabbitX + Math.cos(ang) * 38;
          var sy = 304 + Math.sin(ang) * 11;
          drawSzdtStar(ctx, sx, sy, 8.5, elapsedSec * 3 + ds, '#fde047', 0.95);
        }
      }

      // 6. 漂浮金色光斑/蒲公英
      for (var mi2 = 0; mi2 < szdt.motes.length; mi2++) {
        var mt = szdt.motes[mi2];
        ctx.save();
        ctx.globalAlpha = mt.a * (0.65 + 0.35 * Math.sin(elapsedSec * 1.8 + mt.p));
        ctx.fillStyle = t === 'szdt_harvest' ? '#fde047' : '#fff9d6';
        ctx.beginPath();
        ctx.arc(mt.x, mt.y, mt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    // 动画实体
    var dog = { x: 80, y: 318, targetX: 280, pose: 'walk', facing: 1 };
    var bird = { x: -40, y: 120, targetX: 380, targetY: 165, facing: 1, carryingKey: false, funnyMode: '' };
    var rabbit = { x: 440, y: 324, pose: 'hop' };
    var stones = [];
    var ball = { x: 470, y: 332, rot: 0, vy: 0 };
    var doorOpen = 0;
    var doorLocked = true;
    var keyOnTree = true;
    var flowersBloomed = 0;
    var elephantSpraying = false;
    var appleBitten = false;
    var lampLit = false;

    var comedy = { kind: '', timer: 0 };
    var cardSlide = 0;
    var wrongShakeIdx = -1;
    var wrongShakeTimer = 0;
    var lockedShakeIdx = -1;
    var lockedShakeTimer = 0;
    var wonAutoTimer = -1;
    var pageFade = { state: '', alpha: 0, targetLevel: -1 };
    var particles = [];

    function enterWonPhase() {
      var s = currentStory();
      phase = 'won';
      phaseTimer = 0;
      wonAutoTimer = (s && levelIdx < s.levels.length - 1) ? 3.0 : -1;
    }

    function transitionToLevel(nextIdx) {
      if (pageFade.state === 'out') return;
      wonAutoTimer = -1;
      stopVoice();
      pageFade.state = 'out';
      pageFade.alpha = 0;
      pageFade.targetLevel = nextIdx;
    }

    // 点击热区
    var storyCardRects = [];
    var levelCardRects = [];
    var choiceRects = [];
    var replayBtnRect = { x: 886, y: 20, w: 46, h: 46 };
    var backBtnRect = { x: 24, y: 20, w: 126, h: 42 };

    function currentStory() {
      return stories[storyIdx] || stories[0];
    }

    function currentLevel() {
      var s = currentStory();
      return (s && s.levels) ? s.levels[levelIdx] : null;
    }

    function currentStep() {
      var lv = currentLevel();
      return (lv && lv.steps) ? lv.steps[stepIdx] : null;
    }

    function spawnParticles(x, y, color, count) {
      for (var i = 0; i < count; i++) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 60 + Math.random() * 190;
        particles.push({
          x: x, y: y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65,
          life: 0.6 + Math.random() * 0.5,
          maxLife: 1.1,
          size: 4 + Math.random() * 5,
          color: color
        });
      }
    }

    function openStory(idx) {
      var s = stories[idx];
      if (!s) return;
      if (!s.playable || !Array.isArray(s.levels) || s.levels.length === 0) {
        sdk.audio.playBack();
        sdk.showToast('《' + s.title + '》正在创作中，先来玩《小狗的一天》吧！');
        return;
      }
      storyIdx = idx;
      var unlocked = Math.min(s.levels.length - 1, getClearedCount(s.id));
      levelFocus = unlocked;
      phase = 'level_select';
      stopVoice();
      sdk.audio.playConfirm();
    }

    function tryStartLevel(idx) {
      var s = currentStory();
      if (!s || !s.levels[idx]) return;
      if (!isLevelUnlocked(s.id, idx)) {
        lockedShakeIdx = idx;
        lockedShakeTimer = 0.45;
        sdk.audio.playBack();
        speakExpressive([{ text: '先通过上一关，就能解锁这一关的故事哦！', rate: 0.96, pitch: 1.18 }], voiceEnabled);
        return;
      }

      levelIdx = idx;
      levelFocus = idx;
      stopVoice();
      stepIdx = 0;
      focusChoice = 1;
      chosenWords = ['', '', ''];
      comedy = { kind: '', timer: 0 };
      particles = [];
      cardSlide = 0;
      wrongShakeIdx = -1;
      wrongShakeTimer = 0;

      // 重置场景实体
      dog = { x: 110, y: 318, targetX: 300, pose: 'walk', facing: 1 };
      stones = [
        { x: 464, y: 330, r: 24, rot: 0, inRiver: false, tx: 572, ty: 334 },
        { x: 504, y: 342, r: 22, rot: 0, inRiver: false, tx: 632, ty: 332 },
        { x: 480, y: 356, r: 20, rot: 0, inRiver: false, tx: 692, ty: 334 }
      ];
      bird = { x: -30, y: 110, targetX: 400, targetY: 165, facing: 1, carryingKey: false, funnyMode: '' };
      rabbit = { x: 440, y: 324, pose: 'hop' };
      ball = { x: 495, y: 330, rot: 0 };
      doorOpen = 0;
      doorLocked = true;
      keyOnTree = true;
      flowersBloomed = 0;
      elephantSpraying = false;
      appleBitten = false;
      lampLit = false;

      enterStep(0);
    }

    function enterStep(idx) {
      stepIdx = idx;
      var lv = currentLevel();
      var st = currentStep();
      if (!lv || !st) return;

      phase = 'narrating';
      phaseTimer = 0;
      cardSlide = 0;
      focusChoice = 1;
      comedy = { kind: '', timer: 0 };
      subtitleText = st.introVoice.map(function (s) { return s.text; }).join('');

      var t = lv.sceneType;
      if (t === 'morning_door') {
        dog.x = idx === 0 ? 220 : 410; dog.targetX = idx === 0 ? 410 : 540; dog.pose = 'walk';
      } else if (t === 'river') {
        if (idx === 0) { dog.x = 70; dog.targetX = 280; dog.pose = 'walk'; }
        else if (idx === 1) { dog.targetX = 425; dog.pose = 'walk'; }
        else { dog.targetX = 435; dog.pose = 'look'; }
      } else if (t === 'key_tree') {
        dog.x = 585; dog.targetX = 585; dog.facing = -1; dog.pose = 'idle';
        if (idx === 0) { bird.x = -30; bird.y = 110; bird.targetX = 420; bird.targetY = 175; bird.facing = 1; }
        else { bird.targetX = 365; bird.targetY = 165; bird.facing = -1; }
      } else if (t === 'garden_flower') {
        dog.x = 200; dog.targetX = 200; dog.facing = 1; dog.pose = 'idle';
      } else if (t === 'play_ball') {
        dog.x = idx === 0 ? 150 : 380; dog.targetX = idx === 0 ? 380 : 420; dog.pose = 'walk';
      } else if (t === 'eat_apple') {
        dog.x = idx === 0 ? 180 : 370; dog.targetX = 370; dog.pose = 'walk';
      } else if (t === 'night_house') {
        dog.x = 240; dog.facing = 1; dog.pose = 'idle';
        bird.x = 310; bird.y = 210; bird.facing = 1;
        rabbit.pose = 'hop';
      } else if (t === 'party_finale') {
        dog.x = 230; dog.facing = 1; dog.pose = 'happy';
        bird.x = 360; bird.y = 185; bird.facing = 1;
        rabbit.x = 540; rabbit.pose = 'hop';
      } else if (isSzdtScene(t)) {
        szdt.shakeTimer = 0;
        szdt.farmerJump = 0;
        if (t === 'szdt_field') {
          szdt.farmerX = idx === 0 ? 180 : 280; szdt.farmerTargetX = 280 + idx * 40;
          szdt.farmerPose = 'farmer_idle';
          szdt.rabbitVisible = false; szdt.dizzyStars = false;
        } else if (t === 'szdt_bump') {
          szdt.farmerX = 240; szdt.farmerTargetX = 240; szdt.farmerPose = 'farmer_idle';
          if (idx === 0) {
            szdt.rabbitVisible = true; szdt.rabbitPose = 'rabbit_run';
            szdt.rabbitX = -60; szdt.rabbitTargetX = 430; szdt.dizzyStars = false;
          } else if (idx === 1) {
            szdt.rabbitVisible = true; szdt.rabbitPose = 'rabbit_run';
            szdt.rabbitX = 430; szdt.rabbitTargetX = 620; szdt.dizzyStars = false;
          } else {
            szdt.rabbitVisible = true; szdt.rabbitPose = 'rabbit_dizzy';
            szdt.rabbitX = 595; szdt.rabbitTargetX = 595; szdt.dizzyStars = true;
          }
        } else if (t === 'szdt_pickup') {
          if (idx === 0) {
            szdt.farmerX = 240; szdt.farmerTargetX = 430; szdt.farmerPose = 'farmer_idle';
            szdt.rabbitVisible = true; szdt.rabbitPose = 'rabbit_dizzy'; szdt.rabbitX = 595; szdt.rabbitTargetX = 595; szdt.dizzyStars = true;
          } else {
            szdt.farmerX = 460; szdt.farmerTargetX = idx === 2 ? 320 : 460; szdt.farmerPose = 'farmer_happy';
            szdt.rabbitVisible = false; szdt.dizzyStars = false;
          }
        } else if (t === 'szdt_wait') {
          szdt.farmerX = 515; szdt.farmerTargetX = 515; szdt.farmerPose = 'farmer_wait';
          szdt.rabbitVisible = false; szdt.dizzyStars = false;
        } else if (t === 'szdt_weeds') {
          szdt.farmerX = 410; szdt.farmerTargetX = 410; szdt.farmerPose = 'farmer_sad';
          szdt.rabbitVisible = false; szdt.dizzyStars = false;
        } else if (t === 'szdt_harvest') {
          szdt.farmerX = idx === 0 ? 260 : 340; szdt.farmerTargetX = 340 + idx * 45;
          szdt.farmerPose = 'farmer_idle';
          szdt.rabbitVisible = false; szdt.dizzyStars = false;
        }
      } else if (isNewStoryScene(t)) {
        storyAnim.aJump = 0; storyAnim.bJump = 0; storyAnim.blowing = 0; storyAnim.houseFall = 0; storyAnim.sleeping = false;
        if (t === 'gt_start') { storyAnim.aX = 300; storyAnim.aTargetX = 340; storyAnim.bX = 560; storyAnim.bTargetX = 540; }
        else if (t === 'gt_run') { storyAnim.aX = 200; storyAnim.aTargetX = 680; storyAnim.bX = 140; storyAnim.bTargetX = 270; }
        else if (t === 'gt_sleep') { storyAnim.aX = 540; storyAnim.aTargetX = 540; storyAnim.bX = 150; storyAnim.bTargetX = 240; storyAnim.sleeping = true; }
        else if (t === 'gt_pass') { storyAnim.aX = 420; storyAnim.aTargetX = 420; storyAnim.bX = 280; storyAnim.bTargetX = 650; storyAnim.sleeping = true; }
        else if (t === 'gt_chase') { storyAnim.aX = 220; storyAnim.aTargetX = 520; storyAnim.bX = 720; storyAnim.bTargetX = 790; }
        else if (t === 'gt_win') { storyAnim.aX = 380; storyAnim.aTargetX = 420; storyAnim.bX = 780; storyAnim.bTargetX = 815; }
        else if (t === 'xm_start') { storyAnim.aX = 180; storyAnim.aTargetX = 340; }
        else if (t === 'xm_river' || t === 'xm_ox' || t === 'xm_squirrel' || t === 'xm_think') { storyAnim.aX = 240; storyAnim.aTargetX = 290; }
        else if (t === 'xm_cross') { storyAnim.aX = idx === 0 ? 320 : 540; storyAnim.aTargetX = idx === 2 ? 730 : 560; }
        else if (t.indexOf('sz_') === 0) {
          storyAnim.aX = 320; storyAnim.aTargetX = 360;
          storyAnim.bX = t === 'sz_win' ? 760 : 520;
          storyAnim.bTargetX = t === 'sz_win' ? 760 : 490;
        }
      }

      speakExpressive(st.introVoice, voiceEnabled, function () {
        if (destroyed || phase !== 'narrating') return;
        phase = 'choosing';
        phaseTimer = 0;
        if (t === 'river' && idx === 1) dog.pose = 'look';
        else if (dog.pose === 'walk') dog.pose = 'idle';
        sdk.audio.playFocus();
      });
    }

    function handleSelectChoice() {
      if (phase !== 'choosing') return;
      var s = currentStory();
      var lv = currentLevel();
      var st = currentStep();
      if (!s || !lv || !st || !st.choices[focusChoice]) return;

      var choice = st.choices[focusChoice];

      if (choice.correct) {
        chosenWords[st.slotIndex] = choice.text;
        playCheerChirp(sdk.audio);
        sdk.audio.playMilestone();
        spawnParticles(WORLD_W / 2, 240, '#fde047', 18);
        spawnParticles(WORLD_W / 2, 240, '#ff5d9e', 14);
        subtitleText = choice.voice.map(function (x) { return x.text; }).join('');

        // 触发《守株待兔》角色即时生动反馈
        if (isSzdtScene(lv.sceneType)) {
          if (choice.effect === 'farmer_cheer' || choice.effect === 'level_win') {
            szdt.farmerJump = 1.0;
          } else if (choice.effect === 'rabbit_dash') {
            szdt.rabbitVisible = true; szdt.rabbitPose = 'rabbit_run'; szdt.rabbitTargetX = 540;
          } else if (choice.effect === 'rabbit_bump') {
            szdt.shakeTimer = 0.45;
            szdt.rabbitVisible = true; szdt.rabbitPose = 'rabbit_dizzy'; szdt.rabbitX = 595; szdt.rabbitTargetX = 595; szdt.dizzyStars = true;
            spawnParticles(640, 340, '#fde047', 26);
          } else if (choice.effect === 'farmer_pickup') {
            szdt.farmerTargetX = 460; szdt.farmerPose = 'farmer_happy'; szdt.rabbitVisible = false; szdt.dizzyStars = false; szdt.farmerJump = 1.0;
          } else if (choice.effect === 'farmer_wait') {
            szdt.farmerPose = 'farmer_wait'; szdt.farmerTargetX = 515;
          } else if (choice.effect === 'farmer_sigh') {
            szdt.farmerPose = 'farmer_sad';
          }
        } else if (isNewStoryScene(lv.sceneType)) {
          storyAnim.aJump = 1.0;
          if (choice.effect === 'rabbit_dash') storyAnim.aTargetX = Math.min(820, storyAnim.aTargetX + 160);
          else if (choice.effect === 'turtle_pass' || choice.effect === 'turtle_win') { storyAnim.bJump = 1.0; storyAnim.bTargetX = Math.min(820, storyAnim.bTargetX + 120); }
          else if (choice.effect === 'rabbit_sleep') storyAnim.sleeping = true;
          else if (choice.effect === 'rabbit_wake') storyAnim.sleeping = false;
          else if (choice.effect === 'horse_cross' || choice.effect === 'horse_win') storyAnim.aTargetX = Math.min(760, storyAnim.aTargetX + 160);
          else if (choice.effect === 'wolf_blow') { storyAnim.blowing = 2.0; storyAnim.houseFall = 1; }
          else if (choice.effect === 'wolf_run') storyAnim.bTargetX = 1120;
        }

        if (stepIdx < lv.steps.length - 1) {
          phase = 'feedback';
          phaseTimer = 0;
          dog.pose = 'happy';
          rabbit.pose = 'happy';
          speakExpressive(choice.voice, voiceEnabled, function () {
            if (!destroyed && phase === 'feedback') enterStep(stepIdx + 1);
          });
        } else {
          // 过关高潮动画 + 解锁下一关！
          phase = 'finale';
          phaseTimer = 0;
          markLevelCleared(s.id, levelIdx);
          speakExpressive(choice.voice, voiceEnabled, function () {
            if (!destroyed && phase === 'finale') enterWonPhase();
          });
        }
      } else {
        sdk.audio.playBack();
        wrongShakeIdx = focusChoice;
        wrongShakeTimer = 0.45;
        comedy = { kind: choice.comedyAnim || '', timer: 2.2 };
        subtitleText = choice.voice.map(function (x) { return x.text; }).join('');

        if (choice.comedyAnim === 'dog_look') dog.pose = 'look';
        if (choice.comedyAnim === 'dog_sleep') dog.pose = 'sleep';
        if (choice.comedyAnim === 'bird_swim') bird.funnyMode = 'swim';
        if (choice.comedyAnim === 'rabbit_blow') rabbit.pose = 'blow';

        speakExpressive(choice.voice, voiceEnabled, function () {
          if (!destroyed && phase === 'choosing') {
            dog.pose = 'idle';
            bird.funnyMode = '';
            rabbit.pose = 'hop';
          }
        });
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
      return { scale: scale, offsetX: (cw - WORLD_W * scale) / 2, offsetY: (ch - WORLD_H * scale) / 2 };
    }

    function update(dt) {
      elapsedSec += dt;
      phaseTimer += dt;

      if (wrongShakeTimer > 0) wrongShakeTimer = Math.max(0, wrongShakeTimer - dt);
      if (lockedShakeTimer > 0) lockedShakeTimer = Math.max(0, lockedShakeTimer - dt);
      if (comedy.timer > 0) comedy.timer = Math.max(0, comedy.timer - dt);
      if (szdt.shakeTimer > 0) szdt.shakeTimer = Math.max(0, szdt.shakeTimer - dt);
      if (szdt.farmerJump > 0) szdt.farmerJump = Math.max(0, szdt.farmerJump - dt * 1.1);

      // 柔和翻页淡入淡出转场
      if (pageFade.state === 'out') {
        pageFade.alpha = Math.min(1, pageFade.alpha + dt / 0.32);
        if (pageFade.alpha >= 1) {
          var nextLv = pageFade.targetLevel;
          pageFade.state = 'in';
          pageFade.targetLevel = -1;
          tryStartLevel(nextLv);
        }
      } else if (pageFade.state === 'in') {
        pageFade.alpha = Math.max(0, pageFade.alpha - dt / 0.45);
        if (pageFade.alpha <= 0) {
          pageFade.state = '';
        }
      }

      // 过关后 3 秒自动进入下一关（不操作自动续播，减少打断感）
      if (phase === 'won' && wonAutoTimer > 0 && !pageFade.state) {
        wonAutoTimer -= dt;
        if (wonAutoTimer <= 0) {
          var stCur = currentStory();
          if (stCur && levelIdx < stCur.levels.length - 1) {
            transitionToLevel(levelIdx + 1);
          } else {
            wonAutoTimer = -1;
          }
        }
      }

      var lv = currentLevel();
      if (phase !== 'story_select' && phase !== 'level_select' && lv && isSzdtScene(lv.sceneType)) {
        var fdx = szdt.farmerTargetX - szdt.farmerX;
        if (Math.abs(fdx) > 2) szdt.farmerX += (fdx > 0 ? 1 : -1) * Math.min(Math.abs(fdx), 165 * dt);
        var rdx = szdt.rabbitTargetX - szdt.rabbitX;
        if (Math.abs(rdx) > 2) szdt.rabbitX += (rdx > 0 ? 1 : -1) * Math.min(Math.abs(rdx), 340 * dt);
        for (var um = 0; um < szdt.motes.length; um++) {
          var mt = szdt.motes[um];
          mt.x += mt.vx * dt;
          mt.y += (mt.vy + Math.sin(elapsedSec * 1.4 + mt.p) * 10) * dt;
          if (mt.x > WORLD_W + 15) mt.x = -15;
          if (mt.y < -15) mt.y = WORLD_H + 15;
          if (mt.y > WORLD_H + 15) mt.y = -15;
        }
        if (phase === 'finale' && lv.sceneType === 'szdt_harvest' && Math.random() < dt * 5) {
          spawnParticles(140 + Math.random() * 680, 60 + Math.random() * 140, ['#fde047', '#ff5d9e', '#38bdf8', '#4ade80'][Math.floor(Math.random() * 4)], 12);
        }
      }

      if (phase !== 'story_select' && phase !== 'level_select' && lv && isNewStoryScene(lv.sceneType)) {
        if (storyAnim.aJump > 0) storyAnim.aJump = Math.max(0, storyAnim.aJump - dt * 1.2);
        if (storyAnim.bJump > 0) storyAnim.bJump = Math.max(0, storyAnim.bJump - dt * 1.2);
        if (storyAnim.blowing > 0) storyAnim.blowing = Math.max(0, storyAnim.blowing - dt);
        var adx = storyAnim.aTargetX - storyAnim.aX;
        if (Math.abs(adx) > 2) storyAnim.aX += (adx > 0 ? 1 : -1) * Math.min(Math.abs(adx), 200 * dt);
        var bdx = storyAnim.bTargetX - storyAnim.bX;
        if (Math.abs(bdx) > 2) storyAnim.bX += (bdx > 0 ? 1 : -1) * Math.min(Math.abs(bdx), 180 * dt);
      }

      var targetSlide = (phase === 'choosing') ? 1 : 0;
      cardSlide += (targetSlide - cardSlide) * Math.min(1, dt * 10);
      if (phase !== 'story_select' && phase !== 'level_select' && lv) {
        var t = lv.sceneType;

        if (phase === 'narrating') {
          var dx = dog.targetX - dog.x;
          if (Math.abs(dx) > 3 && (t === 'morning_door' || t === 'river' || t === 'play_ball' || t === 'eat_apple')) {
            dog.facing = dx > 0 ? 1 : -1;
            dog.x += Math.sign(dx) * Math.min(Math.abs(dx), 125 * dt);
            dog.pose = 'walk';
          } else if (dog.pose === 'walk') {
            dog.pose = (t === 'river' && stepIdx === 1) ? 'look' : 'idle';
          }
        }

        if (t === 'key_tree' && (phase === 'narrating' || phase === 'choosing' || phase === 'feedback')) {
          bird.x += (bird.targetX - bird.x) * Math.min(1, dt * 3.5);
          bird.y += (bird.targetY + Math.sin(elapsedSec * 4) * 10 - bird.y) * Math.min(1, dt * 4);
        }

        // 各关高潮大结局动画
        if (phase === 'finale' || phase === 'won') {
          var ft = phaseTimer;
          if (t === 'morning_door') {
            doorLocked = false;
            doorOpen = Math.min(1, ft * 1.4);
            dog.pose = 'happy';
            if (ft > 0.7) { dog.x = Math.min(720, dog.x + 140 * dt); dog.pose = 'walk'; }
            if (phase === 'finale' && ft > 3.2) enterWonPhase();
          } else if (t === 'river') {
            if (ft < 2.1) {
              dog.pose = 'push'; dog.x = 435 + Math.sin(ft * 6) * 8;
              for (var i = 0; i < stones.length; i++) {
                var sd = i * 0.42;
                if (ft > sd) {
                  var p = Math.min(1, (ft - sd) / 0.7);
                  stones[i].x += (stones[i].tx - stones[i].x) * Math.min(1, dt * 6);
                  stones[i].y += (stones[i].ty - stones[i].y) * Math.min(1, dt * 6);
                  stones[i].rot = p * 5;
                  if (!stones[i].inRiver && p > 0.85) {
                    stones[i].inRiver = true; spawnParticles(stones[i].tx, stones[i].ty - 6, '#ffffff', 12); sdk.audio.playJump();
                  }
                }
              }
            } else if (ft < 4.0) {
              var wp = Math.min(1, (ft - 2.1) / 1.8);
              dog.pose = 'walk'; dog.facing = 1;
              dog.x = 445 + wp * 330;
              dog.y = 318 - Math.abs(Math.sin(wp * Math.PI * 4)) * 22;
            } else {
              dog.x = 775; dog.y = 318; dog.pose = 'happy';
              if (phase === 'finale' && ft > 4.6) enterWonPhase();
            }
          } else if (t === 'key_tree') {
            if (ft < 1.2) {
              bird.facing = -1;
              bird.x += (260 - bird.x) * Math.min(1, dt * 4.5);
              bird.y += (175 - bird.y) * Math.min(1, dt * 4.5);
              if (ft > 0.9 && keyOnTree) { keyOnTree = false; bird.carryingKey = true; spawnParticles(260, 175, '#fde047', 16); }
            } else if (ft < 2.6) {
              bird.facing = 1;
              bird.x += (715 - bird.x) * Math.min(1, dt * 4.2);
              bird.y += (280 - bird.y) * Math.min(1, dt * 4.2);
              if (ft > 2.2 && doorLocked) { doorLocked = false; bird.carryingKey = false; spawnParticles(760, 290, '#fde047', 22); }
            } else {
              doorOpen = Math.min(1, (ft - 2.6) * 1.4); dog.pose = 'happy'; dog.facing = 1;
              if (phase === 'finale' && ft > 4.0) enterWonPhase();
            }
          } else if (t === 'garden_flower') {
            elephantSpraying = ft < 2.2;
            flowersBloomed = Math.min(1, ft * 0.7);
            dog.pose = 'happy';
            if (ft < 2.0 && Math.random() < dt * 10) spawnParticles(580 + Math.random() * 160, 290 + Math.random() * 60, '#38bdf8', 3);
            if (phase === 'finale' && ft > 3.2) enterWonPhase();
          } else if (t === 'play_ball') {
            var bp = Math.min(1, ft / 1.8);
            ball.x = 495 + bp * 320;
            ball.y = 330 - Math.sin(bp * Math.PI) * 170;
            ball.rot += 12 * dt;
            dog.pose = 'happy';
            if (phase === 'finale' && ft > 3.0) enterWonPhase();
          } else if (t === 'eat_apple') {
            if (ft > 0.4 && !appleBitten) { appleBitten = true; spawnParticles(470, 320, '#fb7185', 14); }
            dog.pose = 'happy';
            if (phase === 'finale' && ft > 3.0) enterWonPhase();
          } else if (t === 'night_house') {
            if (ft > 0.45 && !lampLit) { lampLit = true; spawnParticles(540, 204, '#fde047', 24); }
            dog.pose = 'happy'; rabbit.pose = 'happy';
            if (phase === 'finale' && ft > 3.6) enterWonPhase();
          } else if (t === 'party_finale') {
            lampLit = true; dog.pose = 'dance'; rabbit.pose = 'happy';
            bird.y = 175 + Math.sin(elapsedSec * 7) * 18;
            if (Math.random() < dt * 5) {
              spawnParticles(140 + Math.random() * 680, 60 + Math.random() * 140, ['#ff5d9e', '#fde047', '#38bdf8', '#4ade80'][Math.floor(Math.random() * 4)], 14);
            }
            if (phase === 'finale' && ft > 4.2) enterWonPhase();
          }
        }
      }

      for (var pi = particles.length - 1; pi >= 0; pi--) {
        var pt = particles[pi];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 290 * dt; pt.life -= dt;
        if (pt.life <= 0) particles.splice(pi, 1);
      }
    }

    /* ==================== 1. 选故事书界面 ==================== */
    function renderStorySelect() {
      var bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      bg.addColorStop(0, '#bae6fd'); bg.addColorStop(0.55, '#fef9c3'); bg.addColorStop(1, '#bbf7d0');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      drawCloud(ctx, ((160 + elapsedSec * 8) % (WORLD_W + 180)) - 90, 62, 1.0, 0.9);
      drawCloud(ctx, ((680 + elapsedSec * 6) % (WORLD_W + 180)) - 90, 78, 0.85, 0.9);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText('📖 绘本大冒险 · 选择故事书', WORLD_W / 2, 46);
      ctx.fillStyle = '#64748b';
      ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText('共 5 本有声绘本 · ↑↓←→ 选择故事书，按 OK 开始冒险！', WORLD_W / 2, 78);

      storyCardRects = [];
      var useTwoRows = stories.length > 3;
      var cardW = useTwoRows ? 260 : 264;
      var cardH = useTwoRows ? 194 : 316;
      var gapX = 24;
      var gapY = 20;

      for (var i = 0; i < stories.length; i++) {
        var s = stories[i];
        var row = useTwoRows ? (i < 3 ? 0 : 1) : 0;
        var rowCount = useTwoRows ? (row === 0 ? 3 : stories.length - 3) : stories.length;
        var col = useTwoRows ? (row === 0 ? i : i - 3) : i;
        var rowStartX = (WORLD_W - (rowCount * cardW + (rowCount - 1) * gapX)) / 2;
        var cx = rowStartX + col * (cardW + gapX);
        var cardY = useTwoRows ? (102 + row * (cardH + gapY)) : 146;
        var focused = (i === storyFocus);
        storyCardRects.push({ idx: i, x: cx, y: cardY, w: cardW, h: cardH });

        ctx.save();
        ctx.translate(cx + cardW / 2, cardY + cardH / 2);
        if (focused) {
          var sc = 1.05 + Math.sin(elapsedSec * 6) * 0.012;
          ctx.scale(sc, sc);
          ctx.shadowColor = 'rgba(255, 93, 158, 0.45)'; ctx.shadowBlur = 22;
        } else {
          ctx.shadowColor = 'rgba(15, 23, 42, 0.16)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
        }
        if (!s.playable) ctx.globalAlpha = 0.78;

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = focused ? '#ff5d9e' : '#cbd5e1';
        ctx.lineWidth = focused ? 4.2 : 2.2;
        ctx.beginPath(); ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 20); ctx.fill(); ctx.stroke();

        // 故事封面插画区域
        var covH = useTwoRows ? 106 : 162;
        var covTop = -cardH / 2 + 8;
        ctx.save();
        ctx.beginPath(); ctx.roundRect(-cardW / 2 + 8, covTop, cardW - 16, covH, 14); ctx.clip();
        var cg = ctx.createLinearGradient(0, covTop, 0, covTop + covH);
        cg.addColorStop(0, '#7dd3fc');
        cg.addColorStop(1, '#86efac');
        ctx.fillStyle = cg; ctx.fillRect(-cardW / 2, covTop, cardW, covH);

        if (s.id === 'shou-zhu-dai-tu') {
          var bgCov = szdtImgs.field_stump;
          if (bgCov && bgCov.complete && bgCov.naturalWidth > 0) ctx.drawImage(bgCov, -cardW / 2 + 8, covTop, cardW - 16, covH);
          var fCov = szdtImgs.farmer_idle;
          if (fCov && fCov.complete && fCov.naturalWidth > 0) {
            var fh = covH * 0.78, fw = fh * (fCov.naturalWidth / fCov.naturalHeight);
            ctx.drawImage(fCov, -84, covTop + covH - fh - 2, fw, fh);
          }
          var rCov = szdtImgs.rabbit_run;
          if (rCov && rCov.complete && rCov.naturalWidth > 0) {
            var rh = covH * 0.38, rw = rh * (rCov.naturalWidth / rCov.naturalHeight);
            ctx.drawImage(rCov, -6 + Math.sin(elapsedSec * 2.5) * 8, covTop + covH - rh - 10, rw, rh);
          }
        } else if (s.id === 'gui-tu-sai-pao') {
          var bgGt = szdtImgs.field_harvest || szdtImgs.field_stump;
          if (bgGt && bgGt.complete && bgGt.naturalWidth > 0) ctx.drawImage(bgGt, -cardW / 2 + 8, covTop, cardW - 16, covH);
          var rCov2 = szdtImgs.rabbit_run;
          if (rCov2 && rCov2.complete && rCov2.naturalWidth > 0) {
            var rh2 = covH * 0.42, rw2 = rh2 * (rCov2.naturalWidth / rCov2.naturalHeight);
            ctx.drawImage(rCov2, 16, covTop + covH - rh2 - 14, rw2, rh2);
          }
          drawStoryTurtle(ctx, -46, covTop + covH - 28, elapsedSec, 0.62, true);
        } else if (s.id === 'xiao-ma-guo-he') {
          ctx.fillStyle = '#38bdf8'; ctx.fillRect(10, covTop + covH * 0.52, 65, covH * 0.5);
          drawStoryHorse(ctx, -38, covTop + covH - 36, elapsedSec, 0.56, true);
          drawStoryOx(ctx, 76, covTop + covH - 34, elapsedSec, 0.44);
        } else if (s.id === 'san-zhi-xiao-zhu') {
          drawStoryHouse(ctx, 56, covTop + covH - 36, 'brick', false);
          drawStoryPig(ctx, -56, covTop + covH - 26, elapsedSec, 0.55, '#f59e0b');
          drawStoryPig(ctx, -14, covTop + covH - 26, elapsedSec + 1, 0.55, '#22c55e');
        } else {
          drawCottage(ctx, 56, covTop + covH - 36, elapsedSec, false, 0.5, 0.4, false);
          drawAnimatedDog(ctx, -42, covTop + covH - 28, 'walk', elapsedSec, 1, 0.62);
        }
        ctx.restore();

        // 标题与进度
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 21px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(s.title, 0, covTop + covH + 22);

        if (s.playable) {
          var clr = getClearedCount(s.id);
          var tot = s.levels.length;
          ctx.fillStyle = '#64748b';
          ctx.font = '700 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
          ctx.fillText('已通关 ' + clr + ' / ' + tot + ' 关 · ' + (focused ? '按 OK 进入' : '共 ' + tot + ' 关'), 0, covTop + covH + 46);

          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.roundRect(-84, covTop + covH + 60, 168, 7, 3.5); ctx.fill();
          ctx.fillStyle = focused ? '#ff5d9e' : '#22c55e';
          ctx.beginPath(); ctx.roundRect(-84, covTop + covH + 60, Math.max(8, 168 * (clr / Math.max(1, tot))), 7, 3.5); ctx.fill();
        }
        ctx.restore();
      }
    }

    /* ==================== 2. 8 关连贯解锁地图 ==================== */
    function renderLevelSelect() {
      var s = currentStory();
      var levels = s.levels || [];

      var bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      bg.addColorStop(0, '#dbeafe'); bg.addColorStop(0.55, '#fef9c3'); bg.addColorStop(1, '#dcfce7');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // 左上角返回选故事按钮
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.shadowColor = 'rgba(15,23,42,0.14)'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.roundRect(backBtnRect.x, backBtnRect.y, backBtnRect.w, backBtnRect.h, 21); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#0f172a'; ctx.font = '800 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('◂ 换故事', backBtnRect.x + backBtnRect.w / 2, backBtnRect.y + 21);

      ctx.fillStyle = '#0f172a'; ctx.font = '900 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText((s.badge || '📖') + ' ' + s.title + '（共 ' + levels.length + ' 关）', WORLD_W / 2, 54);
      ctx.fillStyle = '#64748b'; ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText('每通关一关自动解锁下一关 · ↑↓←→ 选择关卡，OK 开始', WORLD_W / 2, 92);

      // 2 行 x 3 列（6关）或 2 行 x 4 列（8关）
      var cols = levels.length <= 6 ? 3 : 4;
      var cardW = cols === 3 ? 250 : 196, cardH = 164, gapX = 24, gapY = 26;
      var startX = (WORLD_W - (cols * cardW + (cols - 1) * gapX)) / 2;
      var startY = 128;

      // 连接小路虚线
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 4; ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(startX + cardW / 2, startY + cardH / 2);
      ctx.lineTo(startX + (cols - 1) * (cardW + gapX) + cardW / 2, startY + cardH / 2);
      ctx.lineTo(startX + (cols - 1) * (cardW + gapX) + cardW / 2, startY + cardH + gapY + cardH / 2);
      ctx.lineTo(startX + cardW / 2, startY + cardH + gapY + cardH / 2);
      ctx.stroke();
      ctx.restore();

      levelCardRects = [];
      for (var i = 0; i < levels.length; i++) {
        var lv = levels[i];
        var row = Math.floor(i / cols);
        var col = i % cols;
        var cx = startX + col * (cardW + gapX);
        var cy = startY + row * (cardH + gapY);
        var unlocked = isLevelUnlocked(s.id, i);
        var cleared = isLevelCleared(s.id, i);
        var focused = (i === levelFocus);
        var shakeX = (lockedShakeIdx === i && lockedShakeTimer > 0) ? Math.sin(lockedShakeTimer * 45) * 8 : 0;

        levelCardRects.push({ idx: i, x: cx, y: cy, w: cardW, h: cardH });

        ctx.save();
        ctx.translate(cx + cardW / 2 + shakeX, cy + cardH / 2);
        if (focused) {
          var sc = 1.05 + Math.sin(elapsedSec * 7) * 0.012;
          ctx.scale(sc, sc);
          ctx.shadowColor = unlocked ? 'rgba(255, 93, 158, 0.45)' : 'rgba(148, 163, 184, 0.45)';
          ctx.shadowBlur = 20;
        } else {
          ctx.shadowColor = 'rgba(15, 23, 42, 0.14)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
        }

        ctx.fillStyle = unlocked ? '#ffffff' : '#f1f5f9';
        ctx.strokeStyle = focused ? (unlocked ? '#ff5d9e' : '#94a3b8') : (cleared ? '#22c55e' : '#cbd5e1');
        ctx.lineWidth = focused ? 4 : 2.4;
        ctx.beginPath(); ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 20); ctx.fill(); ctx.stroke();

        // 顶部时间标签
        ctx.fillStyle = unlocked ? '#fef3c7' : '#e2e8f0';
        ctx.beginPath(); ctx.roundRect(-cardW / 2 + 12, -cardH / 2 + 12, 82, 24, 12); ctx.fill();
        ctx.fillStyle = unlocked ? '#b45309' : '#64748b';
        ctx.font = '800 12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(lv.timeTag, -cardW / 2 + 53, -cardH / 2 + 24);

        // 右上角状态角标
        ctx.font = '18px sans-serif';
        ctx.fillText(cleared ? '⭐' : (unlocked ? '🔓' : '🔒'), cardW / 2 - 24, -cardH / 2 + 24);

        // 关数与标题
        ctx.fillStyle = unlocked ? '#0f172a' : '#94a3b8';
        ctx.font = '900 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText('第 ' + lv.num + ' 关', 0, -4);

        ctx.font = '800 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(lv.title, 0, 28);

        ctx.fillStyle = cleared ? '#16a34a' : (unlocked ? '#ff5d9e' : '#94a3b8');
        ctx.font = '700 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(cleared ? lv.sentence : (unlocked ? '▶ 点击开始' : '通关上一关解锁'), 0, 58);

        ctx.restore();
      }
    }

    /* ==================== 3. 8 个连贯故事场景渲染 ==================== */
    function renderDaySkyAndMeadow() {
      var sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      sky.addColorStop(0, '#7dd3fc'); sky.addColorStop(0.5, '#e0f2fe'); sky.addColorStop(1, '#dcfce7');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      var sg = ctx.createRadialGradient(840, 74, 12, 840, 74, 80);
      sg.addColorStop(0, 'rgba(254, 240, 138, 0.95)'); sg.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(840, 74, 80, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(840, 74, 24, 0, Math.PI * 2); ctx.fill();

      drawCloud(ctx, ((170 + elapsedSec * 9) % (WORLD_W + 180)) - 90, 72, 1.05);
      drawCloud(ctx, ((600 + elapsedSec * 6) % (WORLD_W + 180)) - 90, 96, 0.8);

      ctx.fillStyle = '#a7f3d0';
      ctx.beginPath(); ctx.moveTo(0, 275); ctx.quadraticCurveTo(220, 188, 480, 255); ctx.quadraticCurveTo(730, 184, WORLD_W, 252);
      ctx.lineTo(WORLD_W, WORLD_H); ctx.lineTo(0, WORLD_H); ctx.closePath(); ctx.fill();

      var meadow = ctx.createLinearGradient(0, 265, 0, WORLD_H);
      meadow.addColorStop(0, '#bbf7d0'); meadow.addColorStop(1, '#4ade80');
      ctx.fillStyle = meadow; ctx.fillRect(0, 268, WORLD_W, WORLD_H - 268);
    }

    function renderLevelScene(lv) {
      var t = lv.sceneType;

      if (isSzdtScene(t)) {
        renderSzdtScene(lv);
      } else if (t.indexOf('gt_') === 0) {
        renderGuiTuScene(lv);
      } else if (t.indexOf('xm_') === 0) {
        renderXiaoMaScene(lv);
      } else if (t.indexOf('sz_') === 0) {
        renderSanZhuScene(lv);
      } else if (t === 'morning_door') {
        renderDaySkyAndMeadow();
        ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.roundRect(120, 316, 720, 44, 22); ctx.fill();
        drawForestTree(ctx, 140, 240, 1.1, elapsedSec, 0, false, false);
        drawForestTree(ctx, 845, 232, 1.0, elapsedSec, 0, false, false);
        var hiDoor = (stepIdx === 1 && (phase === 'narrating' || phase === 'choosing'));
        drawCottage(ctx, 640, 272, elapsedSec, doorLocked, doorOpen, doorOpen, hiDoor);
        drawAnimatedDog(ctx, dog.x, 318, dog.pose, elapsedSec, dog.facing, 1);

      } else if (t === 'river') {
        renderDaySkyAndMeadow();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath(); ctx.roundRect(-20, 314, 560, 44, 22); ctx.fill();
        ctx.beginPath(); ctx.roundRect(720, 314, 260, 44, 22); ctx.fill();

        var rg = ctx.createLinearGradient(532, 268, 736, WORLD_H);
        rg.addColorStop(0, '#38bdf8'); rg.addColorStop(1, '#0284c7');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.moveTo(560, 268); ctx.quadraticCurveTo(516, 360, 540, WORLD_H);
        ctx.lineTo(748, WORLD_H); ctx.quadraticCurveTo(714, 360, 742, 268); ctx.closePath(); ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.6;
        for (var wv = 0; wv < 5; wv++) {
          var wy = 290 + wv * 46, wx = 576 + ((elapsedSec * 22 + wv * 35) % 85);
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 18, wy - 5, wx + 36, wy); ctx.stroke();
        }
        drawForestTree(ctx, 118, 240, 1.1, elapsedSec, comedy.kind === 'shake_tree' ? comedy.timer / 2.2 : 0, false, false);
        drawCottage(ctx, 845, 268, elapsedSec, true, 0, 0, false);
        var hiStones = (stepIdx === 1 && (phase === 'narrating' || phase === 'choosing'));
        for (var si = 0; si < stones.length; si++) drawBoulder(ctx, stones[si].x, stones[si].y, stones[si].r, stones[si].rot, hiStones, elapsedSec);
        drawAnimatedDog(ctx, dog.x, dog.y, dog.pose, elapsedSec, dog.facing, 1);

      } else if (t === 'key_tree') {
        renderDaySkyAndMeadow();
        ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.roundRect(140, 322, 680, 44, 22); ctx.fill();
        drawForestTree(ctx, 232, 240, 1.48, elapsedSec, 0, keyOnTree, stepIdx === 1 && (phase === 'narrating' || phase === 'choosing'));
        drawCottage(ctx, 760, 282, elapsedSec, doorLocked, doorOpen, doorOpen, false);
        drawAnimatedDog(ctx, dog.x, 318, dog.pose, elapsedSec, dog.facing, 1);
        drawAnimatedBird(ctx, bird.x, bird.y, elapsedSec, bird.facing, bird.carryingKey, bird.funnyMode);

      } else if (t === 'garden_flower') {
        renderDaySkyAndMeadow();
        drawForestTree(ctx, 120, 232, 1.0, elapsedSec, 0, false, false);
        drawForestTree(ctx, 840, 232, 1.0, elapsedSec, 0, false, false);
        drawAnimatedDog(ctx, 200, 318, dog.pose, elapsedSec, 1, 0.9);
        drawAnimatedElephant(ctx, 415, 306, elapsedSec, elephantSpraying, 1.05);

        // 花园花苗 -> 浇水后绽放成五彩大花！
        var fPos = [[580, 336, '#fb7185'], [642, 326, '#facc15'], [704, 338, '#c084fc'], [760, 328, '#38bdf8']];
        var hiFlower = (stepIdx === 1 && (phase === 'narrating' || phase === 'choosing'));
        for (var fi = 0; fi < fPos.length; fi++) {
          var fx = fPos[fi][0], fy = fPos[fi][1], fc = fPos[fi][2];
          var h = 18 + flowersBloomed * 32;
          var r = 6 + flowersBloomed * 14;
          if (hiFlower) {
            ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
            ctx.beginPath(); ctx.arc(fx, fy - h, 24, 0, Math.PI * 2); ctx.fill();
          }
          ctx.strokeStyle = '#15803d'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(fx, fy + 10); ctx.lineTo(fx, fy - h); ctx.stroke();
          ctx.fillStyle = fc;
          ctx.beginPath(); ctx.arc(fx, fy - h, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(fx, fy - h, r * 0.42, 0, Math.PI * 2); ctx.fill();
        }

      } else if (t === 'play_ball') {
        renderDaySkyAndMeadow();
        drawForestTree(ctx, 130, 234, 1.0, elapsedSec, 0, false, false);
        drawForestTree(ctx, 830, 234, 1.0, elapsedSec, 0, false, false);
        drawAnimatedBird(ctx, 240, 168 + Math.sin(elapsedSec * 4) * 10, elapsedSec, 1, false, '');
        drawAnimatedDog(ctx, dog.x, 318, dog.pose, elapsedSec, 1, 1);
        drawBeachBall(ctx, ball.x, ball.y, 26, ball.rot, stepIdx === 1 && (phase === 'narrating' || phase === 'choosing'), elapsedSec);

      } else if (t === 'eat_apple') {
        renderDaySkyAndMeadow();
        drawForestTree(ctx, 140, 236, 1.05, elapsedSec, 0, false, false);
        drawForestTree(ctx, 820, 236, 1.05, elapsedSec, 0, false, false);
        // 格纹野餐布
        ctx.fillStyle = '#fecdd3'; ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(410, 326, 210, 48, 14); ctx.fill(); ctx.stroke();
        drawRedApple(ctx, 515, 330, 24, appleBitten, stepIdx === 1 && (phase === 'narrating' || phase === 'choosing'), elapsedSec);
        drawAnimatedDog(ctx, dog.x, 318, dog.pose, elapsedSec, 1, 1);

      } else if (t === 'night_house' || t === 'party_finale') {
        var lit = (t === 'party_finale') || lampLit;
        var nSky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
        if (lit) { nSky.addColorStop(0, '#312e81'); nSky.addColorStop(0.55, '#4c1d95'); nSky.addColorStop(1, '#451a03'); }
        else { nSky.addColorStop(0, '#0f172a'); nSky.addColorStop(0.6, '#1e1b4b'); nSky.addColorStop(1, '#1e293b'); }
        ctx.fillStyle = nSky; ctx.fillRect(0, 0, WORLD_W, WORLD_H);

        ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(140, 82, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = lit ? '#312e81' : '#131a35'; ctx.beginPath(); ctx.arc(152, 74, 22, 0, Math.PI * 2); ctx.fill();
        [[260, 56], [410, 44], [620, 62], [790, 48], [860, 96], [330, 108]].forEach(function (st, idx) {
          ctx.fillStyle = 'rgba(254, 249, 195, ' + (0.4 + 0.55 * Math.sin(elapsedSec * 4 + idx)) + ')';
          ctx.beginPath(); ctx.arc(st[0], st[1], 2.8, 0, Math.PI * 2); ctx.fill();
        });

        ctx.fillStyle = lit ? '#78350f' : '#1e293b'; ctx.fillRect(0, 290, WORLD_W, WORLD_H - 290);
        drawCottage(ctx, 745, 268, elapsedSec, false, 1, lit ? 1.2 : 0.2, false);
        drawLantern(ctx, 540, 204, lit, t === 'night_house' && stepIdx === 1 && (phase === 'narrating' || phase === 'choosing'), elapsedSec);

        drawAnimatedDog(ctx, dog.x, 326, dog.pose, elapsedSec, 1, 0.95);
        drawAnimatedBird(ctx, bird.x, bird.y, elapsedSec, 1, false, '');
        if (t === 'party_finale') drawAnimatedElephant(ctx, 415, 314, elapsedSec, false, 0.86);
        drawAnimatedRabbit(ctx, rabbit.x, rabbit.y, rabbit.pose, elapsedSec, 1.0);

        if (!lit) { ctx.fillStyle = 'rgba(15, 23, 42, 0.32)'; ctx.fillRect(0, 0, WORLD_W, WORLD_H); }
      }

      // 选错客串小动物
      if (comedy.timer > 0) {
        var cp = 1 - comedy.timer / 2.2;
        if (comedy.kind === 'peek_cat') drawPeekAnimal(ctx, '🐱', '喵~ 不是我!', '#fb923c', 320, 228, cp);
        if (comedy.kind === 'peek_pig') drawPeekAnimal(ctx, '🐷', '哼~ 不是我!', '#f472b6', 320, 228, cp);
        if (comedy.kind === 'peek_fish') drawPeekAnimal(ctx, '🐟', '咕噜~ 我不会飞!', '#38bdf8', 420, 240, cp);
        if (comedy.kind === 'peek_sheep') drawPeekAnimal(ctx, '🐑', '咩~ 不是我!', '#94a3b8', 420, 240, cp);
        if (comedy.kind === 'peek_bear') drawPeekAnimal(ctx, '🐻', '呼噜~ 不是我!', '#b45309', 440, 220, cp);
        if (comedy.kind === 'peek_monkey') drawPeekAnimal(ctx, '🐵', '嘻嘻~ 不是我!', '#f59e0b', 440, 220, cp);
      }

      for (var pi = 0; pi < particles.length; pi++) {
        var pt = particles[pi];
        ctx.save(); ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }

    function renderLevelHUD(lv) {
      // 左上角：返回 8 关地图
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'; ctx.shadowColor = 'rgba(15, 23, 42, 0.14)'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.roundRect(backBtnRect.x, backBtnRect.y, backBtnRect.w, backBtnRect.h, 21); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#0f172a'; ctx.font = '800 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🗺️ 第' + lv.num + '关 · 选关', backBtnRect.x + backBtnRect.w / 2, backBtnRect.y + 21);

      // 顶部句子条
      var pillW = 360, pillX = (WORLD_W - pillW) / 2;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'; ctx.shadowColor = 'rgba(15, 23, 42, 0.15)'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.roundRect(pillX, 18, pillW, 48, 24); ctx.fill();
      ctx.restore();

      var labels = [chosenWords[0] || '___', chosenWords[1] || '___', chosenWords[2] || '___'];
      var colors = ['#ea580c', '#2563eb', '#16a34a'];
      ctx.font = '900 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      for (var i = 0; i < 3; i++) {
        ctx.fillStyle = chosenWords[i] ? colors[i] : '#cbd5e1';
        ctx.fillText(labels[i], pillX + 68 + i * 112, 43);
      }

      // 右上角重听小喇叭
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'; ctx.shadowColor = 'rgba(15, 23, 42, 0.15)'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(replayBtnRect.x + 23, replayBtnRect.y + 23, 23, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.font = '22px sans-serif'; ctx.fillText('🔊', replayBtnRect.x + 23, replayBtnRect.y + 24);

      // 讲故事字幕
      if ((phase === 'narrating' || phase === 'feedback' || phase === 'finale') && subtitleText) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.beginPath(); ctx.roundRect(70, 444, WORLD_W - 140, 68, 22); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        var showTxt = subtitleText.length > 36 ? (subtitleText.slice(0, 35) + '…') : subtitleText;
        ctx.fillText('🔊 ' + showTxt, WORLD_W / 2, 478);
        ctx.restore();
      }

      // 3 张纯汉字选择卡
      choiceRects = [];
      if (cardSlide > 0.02 && currentStep()) {
        var st = currentStep();
        var yOffset = (1 - cardSlide) * 160;
        var cardW = 196, cardH = 88, gap = 28;
        var startX = (WORLD_W - (st.choices.length * cardW + (st.choices.length - 1) * gap)) / 2;
        var cardY = 416 + yOffset;

        for (var ci = 0; ci < st.choices.length; ci++) {
          var ch = st.choices[ci];
          var cx = startX + ci * (cardW + gap);
          var focused = (ci === focusChoice);
          var shakeX = (wrongShakeIdx === ci && wrongShakeTimer > 0) ? Math.sin(wrongShakeTimer * 45) * 10 : 0;
          choiceRects.push({ idx: ci, x: cx, y: cardY, w: cardW, h: cardH });

          ctx.save();
          ctx.translate(cx + cardW / 2 + shakeX, cardY + cardH / 2);
          if (focused) {
            var sc = 1.07 + Math.sin(elapsedSec * 7) * 0.015;
            ctx.scale(sc, sc);
            ctx.shadowColor = 'rgba(255, 93, 158, 0.52)'; ctx.shadowBlur = 22;
          } else {
            ctx.shadowColor = 'rgba(15, 23, 42, 0.2)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
          }
          ctx.fillStyle = focused ? '#f9a8d4' : '#cbd5e1';
          ctx.beginPath(); ctx.roundRect(-cardW / 2, -cardH / 2 + 6, cardW, cardH, 22); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = focused ? '#ff5d9e' : '#94a3b8'; ctx.lineWidth = focused ? 4.5 : 2.5;
          ctx.beginPath(); ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 22); ctx.fill(); ctx.stroke();
          ctx.fillStyle = focused ? '#db2777' : '#0f172a';
          ctx.font = '900 38px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
          ctx.fillText(ch.text, 0, 2);
          ctx.restore();
        }
      }

      // 过关解锁弹窗
      if (phase === 'won') {
        var s = currentStory();
        var hasNext = levelIdx < s.levels.length - 1;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4;
        ctx.shadowColor = 'rgba(15, 23, 42, 0.25)'; ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.roundRect(WORLD_W / 2 - 255, 114, 510, 274, 28); ctx.fill(); ctx.stroke();

        ctx.font = '44px sans-serif';
        ctx.fillText(hasNext ? '🎉🔓✨' : '🏆🎉✨', WORLD_W / 2, 170);

        ctx.fillStyle = '#0f172a'; ctx.font = '900 28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(lv.winTitle, WORLD_W / 2, 228);

        ctx.fillStyle = '#16a34a'; ctx.font = '800 16px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(hasNext ? ('已解锁第 ' + (levelIdx + 2) + ' 关：《' + s.levels[levelIdx + 1].title + '》！') : ('恭喜通关《' + s.title + '》全部 ' + s.levels.length + ' 关！'), WORLD_W / 2, 264);

        if (hasNext && wonAutoTimer > 0) {
          var pct = Math.max(0, Math.min(1, wonAutoTimer / 3.0));
          var barW = 320, barX = WORLD_W / 2 - barW / 2, barY = 292;
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath(); ctx.roundRect(barX, barY, barW, 10, 5); ctx.fill();
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath(); ctx.roundRect(barX, barY, Math.max(10, barW * pct), 10, 5); ctx.fill();

          var secs = Math.ceil(wonAutoTimer);
          ctx.fillStyle = '#ea580c'; ctx.font = '800 19px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
          ctx.fillText(secs + ' 秒后自动进入下一关 ▸', WORLD_W / 2, 330);
          ctx.fillStyle = '#94a3b8'; ctx.font = '700 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
          ctx.fillText('按【OK】立即继续 · 按【返回】回到选关', WORLD_W / 2, 360);
        } else {
          ctx.fillStyle = '#ff5d9e'; ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
          ctx.fillText(hasNext ? '按【OK / 空格】进入下一关 ▸' : '按【OK / 空格】回到故事地图', WORLD_W / 2, 328);
        }
        ctx.restore();
      }
    }

    function render() {
      var cw = canvas.width, ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      var lv = currentLevel();
      var isNight = (phase !== 'story_select' && phase !== 'level_select' && lv && (lv.sceneType === 'night_house' || lv.sceneType === 'party_finale'));
      var outerGrad = ctx.createLinearGradient(0, 0, 0, ch);
      outerGrad.addColorStop(0, isNight ? '#0f172a' : '#7dd3fc');
      outerGrad.addColorStop(1, isNight ? '#1e293b' : '#86efac');
      ctx.fillStyle = outerGrad; ctx.fillRect(0, 0, cw, ch);

      var tf = getTransform();
      ctx.save();
      ctx.translate(tf.offsetX, tf.offsetY);
      ctx.scale(tf.scale, tf.scale);

      if (phase === 'story_select') {
        renderStorySelect();
      } else if (phase === 'level_select') {
        renderLevelSelect();
      } else if (lv) {
        renderLevelScene(lv);
        renderLevelHUD(lv);
      }

      if (pageFade.alpha > 0.01) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 251, 235, ' + pageFade.alpha.toFixed(3) + ')';
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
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
      var tf = getTransform();
      var wx = ((e.clientX - rect.left) * dpr - tf.offsetX) / tf.scale;
      var wy = ((e.clientY - rect.top) * dpr - tf.offsetY) / tf.scale;

      if (phase === 'story_select') {
        for (var i = 0; i < storyCardRects.length; i++) {
          var sc = storyCardRects[i];
          if (wx >= sc.x && wx <= sc.x + sc.w && wy >= sc.y && wy <= sc.y + sc.h) {
            storyFocus = sc.idx;
            openStory(sc.idx);
            return;
          }
        }
        return;
      }

      if (phase === 'level_select') {
        if (wx >= backBtnRect.x && wx <= backBtnRect.x + backBtnRect.w && wy >= backBtnRect.y && wy <= backBtnRect.y + backBtnRect.h) {
          phase = 'story_select'; sdk.audio.playBack(); return;
        }
        for (var li = 0; li < levelCardRects.length; li++) {
          var lc = levelCardRects[li];
          if (wx >= lc.x && wx <= lc.x + lc.w && wy >= lc.y && wy <= lc.y + lc.h) {
            levelFocus = lc.idx;
            tryStartLevel(lc.idx);
            return;
          }
        }
        return;
      }

      if (phase === 'won') {
        var s = currentStory();
        if (levelIdx < s.levels.length - 1) transitionToLevel(levelIdx + 1);
        else { wonAutoTimer = -1; stopVoice(); phase = 'level_select'; }
        return;
      }

      if (wx >= backBtnRect.x && wx <= backBtnRect.x + backBtnRect.w && wy >= backBtnRect.y && wy <= backBtnRect.y + backBtnRect.h) {
        stopVoice(); phase = 'level_select'; sdk.audio.playBack(); return;
      }
      if (wx >= replayBtnRect.x && wx <= replayBtnRect.x + replayBtnRect.w && wy >= replayBtnRect.y && wy <= replayBtnRect.y + replayBtnRect.h) {
        var st = currentStep(); if (st) speakExpressive(st.introVoice, voiceEnabled); return;
      }
      if (phase === 'narrating') { phase = 'choosing'; sdk.audio.playFocus(); return; }
      if (phase === 'choosing') {
        for (var ci = 0; ci < choiceRects.length; ci++) {
          var cr = choiceRects[ci];
          if (wx >= cr.x && wx <= cr.x + cr.w && wy >= cr.y && wy <= cr.y + cr.h) {
            focusChoice = cr.idx; handleSelectChoice(); return;
          }
        }
      }
    }
    canvas.addEventListener('pointerdown', onPointerDown);

    return {
      start: function () {
        resize();
        phase = 'story_select';
        storyFocus = 0;
        lastTime = 0;
        rafId = global.requestAnimationFrame(loop);
      },

      stop: function () {
        destroyed = true;
        stopVoice();
        if (rafId) global.cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onPointerDown);
      },

      resize: resize,

      onKeyDown: function (action, meta) {
        if (meta && meta.repeat) return true;

        if (phase === 'story_select') {
          if (action === 'LEFT') { storyFocus = (storyFocus - 1 + stories.length) % stories.length; sdk.audio.playFocus(); return true; }
          if (action === 'RIGHT') { storyFocus = (storyFocus + 1) % stories.length; sdk.audio.playFocus(); return true; }
          if (action === 'UP' || action === 'DOWN') {
            if (stories.length > 3) {
              storyFocus = storyFocus < 3 ? Math.min(stories.length - 1, storyFocus + 3) : (storyFocus - 3);
              sdk.audio.playFocus();
              return true;
            }
          }
          if (action === 'OK') { openStory(storyFocus); return true; }
          return false;
        }

        if (phase === 'level_select') {
          var count = currentStory().levels.length;
          var cols = count <= 6 ? 3 : 4;
          if (action === 'LEFT') { levelFocus = (levelFocus - 1 + count) % count; sdk.audio.playFocus(); return true; }
          if (action === 'RIGHT') { levelFocus = (levelFocus + 1) % count; sdk.audio.playFocus(); return true; }
          if (action === 'UP' || action === 'DOWN') { levelFocus = (levelFocus + cols) % count; sdk.audio.playFocus(); return true; }
          if (action === 'OK') { tryStartLevel(levelFocus); return true; }
          return false;
        }

        if (phase === 'won') {
          var s = currentStory();
          if (action === 'OK') {
            if (levelIdx < s.levels.length - 1) transitionToLevel(levelIdx + 1);
            else { wonAutoTimer = -1; stopVoice(); phase = 'level_select'; }
            return true;
          }
          if (action === 'LEFT' || action === 'BACK') {
            wonAutoTimer = -1; pageFade.state = ''; pageFade.alpha = 0;
            stopVoice(); phase = 'level_select'; sdk.audio.playBack();
            return true;
          }
          return false;
        }

        if (phase === 'narrating') {
          if (action === 'OK') { phase = 'choosing'; sdk.audio.playFocus(); return true; }
          return true;
        }

        if (phase === 'choosing') {
          var st = currentStep();
          var cLen = st ? st.choices.length : 3;
          if (action === 'LEFT') {
            focusChoice = (focusChoice - 1 + cLen) % cLen;
            sdk.audio.playFocus();
            if (st && st.choices[focusChoice]) speakCardWord(st.choices[focusChoice].text, voiceEnabled);
            return true;
          }
          if (action === 'RIGHT') {
            focusChoice = (focusChoice + 1) % cLen;
            sdk.audio.playFocus();
            if (st && st.choices[focusChoice]) speakCardWord(st.choices[focusChoice].text, voiceEnabled);
            return true;
          }
          if (action === 'UP') { if (st) speakExpressive(st.introVoice, voiceEnabled); return true; }
          if (action === 'OK') { handleSelectChoice(); return true; }
        }
        return false;
      },

      onKeyUp: function () { return false; }
    };
  }

  /* ==================== 大厅预览 ==================== */
  function renderLobbyPreview(ctx, w, h, t) {
    ctx.save();
    var scale = Math.min(w / WORLD_W, h / 380);
    ctx.fillStyle = '#7dd3fc'; ctx.fillRect(0, 0, w, h);
    ctx.translate((w - WORLD_W * scale) / 2, (h - 380 * scale) / 2);
    ctx.scale(scale, scale);

    var sky = ctx.createLinearGradient(0, 0, 0, 420);
    sky.addColorStop(0, '#7dd3fc'); sky.addColorStop(0.55, '#e0f2fe'); sky.addColorStop(1, '#86efac');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, WORLD_W, 420);

    drawCloud(ctx, 180 + Math.sin(t * 0.5) * 30, 68, 0.95);
    drawForestTree(ctx, 140, 232, 1.0, t, 0, true, true);
    drawCottage(ctx, 835, 260, t, false, 0.6, 0.5, false);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(555, 258, 175, 160);
    drawBoulder(ctx, 480, 326, 22, 0, true, t);
    drawAnimatedDog(ctx, 290 + Math.sin(t * 1.1) * 60, 306, 'walk', t, Math.cos(t * 1.1) >= 0 ? 1 : -1, 0.95);
    drawAnimatedBird(ctx, 430 + Math.cos(t * 1.4) * 50, 140 + Math.sin(t * 2) * 10, t, 1, false, '');
    ctx.restore();
  }

  if (global.TvGameSDK) {
    global.TvGameSDK.register(GAME_ID, {
      create: createSentenceAdventure,
      renderPreview: renderLobbyPreview
    });
  }
})(window);
