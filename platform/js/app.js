/**
 * TvGameBox 通用平台主控（100% 数据驱动，与具体游戏完全解耦）
 * - 通过 TvGameLoader 动态读取 games/catalog.json 及每个独立游戏的 manifest.json
 * - 按需加载选中游戏的脚本，支持后台导入新游戏、排序、上下架而无需修改平台代码
 */
(function (global) {
  'use strict';

  var games = [];
  var selectedIndex = 0;
  var activeView = 'lobby'; // 'lobby' | 'game'
  var currentGameInstance = null;
  var currentGameManifest = null;
  var previewRafId = null;
  var toastTimer = null;
  var launching = false;

  // DOM 引用
  var lobbyScreen = document.getElementById('lobby-screen');
  var gameScreen = document.getElementById('game-screen');
  var gameListEl = document.getElementById('game-list');
  var gameCountLabel = document.getElementById('game-count-label');
  var previewCanvas = document.getElementById('preview-canvas');
  var previewCtx = previewCanvas.getContext('2d');
  var detailStatusPill = document.getElementById('detail-status-pill');
  var detailTitle = document.getElementById('detail-title');
  var detailTags = document.getElementById('detail-tags');
  var detailHighScore = document.getElementById('detail-high-score');
  var detailDescription = document.getElementById('detail-description');
  var detailControls = document.getElementById('detail-controls');
  var startGameBtn = document.getElementById('start-game-btn');
  var startGameLabel = document.getElementById('start-game-label');
  var detailHint = document.getElementById('detail-hint');
  var muteToggleBtn = document.getElementById('mute-toggle-btn');
  var clockDisplay = document.getElementById('clock-display');
  var inputModeBadge = document.getElementById('input-mode-badge');
  var activeGameIcon = document.getElementById('active-game-icon');
  var activeGameName = document.getElementById('active-game-name');
  var activeGameControls = document.getElementById('active-game-controls');
  var gameStage = document.getElementById('game-stage');
  var toastEl = document.getElementById('toast');

  function padScore(num) {
    var s = String(Math.floor(num || 0));
    while (s.length < 5) s = '0' + s;
    return s;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2200);
  }

  function updateClock() {
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, '0');
    var mm = String(now.getMinutes()).padStart(2, '0');
    clockDisplay.textContent = hh + ':' + mm;
  }

  function updateMuteUI() {
    var muted = global.TvAudio.isMuted();
    muteToggleBtn.textContent = muted ? '🔇 音效: 关' : '🔊 音效: 开';
  }

  /**
   * 通用默认预览画面（当某独立游戏尚未提供自定义 renderPreview 或未加载完成时兜底）
   */
  function renderDefaultPreview(ctx, w, h, t, manifest) {
    var accent = (manifest && manifest.theme && manifest.theme.accent) || '#38bdf8';
    var grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (var x = 0; x < w; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (var y = 0; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    var floatY = Math.sin(t * 2.6) * 6;
    ctx.textAlign = 'center';
    ctx.font = '64px sans-serif';
    ctx.fillText((manifest && manifest.icon) || '🎮', w / 2, h / 2 - 6 + floatY);

    ctx.fillStyle = accent;
    ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    var subtitle = manifest && manifest.playable ? manifest.name : (((manifest && manifest.name) || '游戏') + ' · 敬请期待');
    ctx.fillText(subtitle, w / 2, h / 2 + 52);
  }

  function renderGameList() {
    gameListEl.innerHTML = '';
    games.forEach(function (g, idx) {
      var li = document.createElement('li');
      li.className = 'game-item' + (idx === selectedIndex ? ' focused' : '') + (g.playable ? '' : ' locked');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', idx === selectedIndex ? 'true' : 'false');

      li.innerHTML =
        '<div class="game-item-icon">' + (g.icon || '🎮') + '</div>' +
        '<div class="game-item-info">' +
          '<div class="game-item-name">' + g.name + '</div>' +
          '<div class="game-item-sub">' + (g.subtitle || '') + '</div>' +
        '</div>' +
        '<span class="game-item-badge ' + (g.playable ? 'playable' : 'soon') + '">' +
          (g.playable ? '可玩' : '敬请期待') +
        '</span>' +
        '<span class="focus-arrow">▸</span>';

      li.addEventListener('click', function () {
        if (selectedIndex !== idx) {
          selectGame(idx);
        } else {
          launchSelectedGame();
        }
      });

      gameListEl.appendChild(li);
    });
    gameCountLabel.textContent = games.length > 0 ? ((selectedIndex + 1) + ' / ' + games.length) : '0 / 0';
  }

  function renderDetailPanel() {
    var g = games[selectedIndex];
    if (!g) return;

    detailTitle.textContent = (g.icon || '🎮') + ' ' + g.name;
    detailDescription.textContent = g.description || '';
    detailHighScore.textContent = g.playable ? padScore(global.TvStorage.getHighScore(g.id)) : '-----';

    detailStatusPill.textContent = g.playable ? ('可立即游玩 · v' + (g.version || '1.0')) : '开发中 · 敬请期待';
    detailStatusPill.className = 'status-pill' + (g.playable ? '' : ' soon');

    detailTags.innerHTML = (g.tags || [])
      .map(function (t) {
        return '<span class="tag-chip">' + t + '</span>';
      })
      .join('');

    detailControls.innerHTML = (g.controls || [])
      .map(function (c) {
        return '<div class="control-pair"><kbd>' + c.keys + '</kbd><span>' + c.label + '</span></div>';
      })
      .join('');

    if (g.playable) {
      startGameBtn.classList.remove('disabled');
      startGameLabel.textContent = '开始游戏';
      detailHint.textContent = '按确认键 / Enter / 空格 立即进入游戏';
      // 预加载当前高亮游戏的脚本，以便右侧实时预览立即渲染
      global.TvGameLoader.ensureGameLoaded(g).catch(function (err) {
        console.warn('[TvGameBox] Preload failed:', g.id, err);
      });
    } else {
      startGameBtn.classList.add('disabled');
      startGameLabel.textContent = '敬请期待';
      detailHint.textContent = '该游戏包尚未接入玩法，按 ↑/↓ 切换其他可玩游戏';
    }
  }

  function selectGame(index) {
    var count = games.length;
    if (count === 0) return;
    selectedIndex = (index + count) % count;
    global.TvAudio.playFocus();
    renderGameList();
    renderDetailPanel();

    var focusedItem = gameListEl.children[selectedIndex];
    if (focusedItem && typeof focusedItem.scrollIntoView === 'function') {
      focusedItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  function startPreviewLoop() {
    if (previewRafId) cancelAnimationFrame(previewRafId);
    function tick(now) {
      if (activeView !== 'lobby') return;
      var g = games[selectedIndex];
      var impl = g ? global.TvGameSDK.getImplementation(g.id) : null;
      if (impl && typeof impl.renderPreview === 'function') {
        impl.renderPreview(previewCtx, previewCanvas.width, previewCanvas.height, now / 1000);
      } else {
        renderDefaultPreview(previewCtx, previewCanvas.width, previewCanvas.height, now / 1000, g);
      }
      previewRafId = requestAnimationFrame(tick);
    }
    previewRafId = requestAnimationFrame(tick);
  }

  function stopPreviewLoop() {
    if (previewRafId) {
      cancelAnimationFrame(previewRafId);
      previewRafId = null;
    }
  }

  function renderGameTopbarControls(manifest) {
    var list = (manifest && Array.isArray(manifest.controls)) ? manifest.controls : [];
    activeGameControls.innerHTML = list
      .map(function (c) {
        return '<span class="mini-hint"><kbd>' + c.keys + '</kbd> ' + c.label + '</span>';
      })
      .join('');
  }

  function launchSelectedGame() {
    var g = games[selectedIndex];
    if (!g || launching) return;
    if (!g.playable) {
      global.TvAudio.playBack();
      showToast('「' + g.name + '」正在开发中，敬请期待！');
      return;
    }

    launching = true;
    global.TvAudio.playConfirm();

    global.TvGameLoader.ensureGameLoaded(g)
      .then(function (impl) {
        launching = false;
        if (!impl || typeof impl.create !== 'function') {
          showToast('游戏包加载失败：未找到有效的入口实现');
          return;
        }

        stopPreviewLoop();
        activeView = 'game';
        currentGameManifest = g;
        activeGameIcon.textContent = g.icon || '🎮';
        activeGameName.textContent = g.name;
        renderGameTopbarControls(g);

        lobbyScreen.classList.remove('active');
        gameScreen.classList.add('active');

        var sdk = global.TvGameSDK.createInstanceAPI(g.id, g._config || {});
        if (global.TvAnalytics) {
          global.TvAnalytics.startSession(g.id, g.name, g.icon);
        }
        currentGameInstance = impl.create(gameStage, sdk);
        currentGameInstance.start();
      })
      .catch(function (err) {
        launching = false;
        console.error('[TvGameBox] Launch error:', err);
        showToast('加载游戏失败，请检查游戏包完整性');
      });
  }

  function exitGameToLobby() {
    if (activeView !== 'game') return;
    global.TvAudio.playBack();
    if (global.TvAnalytics) {
      global.TvAnalytics.endSession(false);
    }

    if (currentGameInstance && typeof currentGameInstance.stop === 'function') {
      currentGameInstance.stop();
    }
    currentGameInstance = null;
    currentGameManifest = null;
    gameStage.innerHTML = '';

    activeView = 'lobby';
    gameScreen.classList.remove('active');
    lobbyScreen.classList.add('active');

    renderDetailPanel();
    startPreviewLoop();
  }

  // 绑定平台钩子给 TvGameSDK
  global.TvGameSDK._bindPlatform({
    exitToLobby: exitGameToLobby,
    showToast: showToast
  });

  // 统一输入路由
  global.TvInput.subscribe(function (type, action, meta) {
    if (meta && meta.source === 'tv_remote') {
      inputModeBadge.textContent = '📺 电视遥控器模式';
    } else if (meta && meta.source === 'keyboard') {
      inputModeBadge.textContent = '⌨️ 键盘演练模式';
    }

    if (type === 'down' && action === 'MUTE' && !(meta && meta.repeat)) {
      var muted = global.TvAudio.toggleMute();
      updateMuteUI();
      showToast(muted ? '已静音' : '音效已开启');
      return true;
    }

    if (activeView === 'lobby') {
      if (type !== 'down') return false;
      if (action === 'UP') {
        selectGame(selectedIndex - 1);
        return true;
      }
      if (action === 'DOWN') {
        selectGame(selectedIndex + 1);
        return true;
      }
      if (action === 'OK' || action === 'RIGHT') {
        if (meta && meta.repeat) return true;
        launchSelectedGame();
        return true;
      }
      if (action === 'BACK') {
        if (!global.TvNativeBridge) {
          showToast('当前已在大厅首页（电视端按两次返回键退出）');
        }
        return false;
      }
      return false;
    }

    if (activeView === 'game') {
      if (type === 'down' && action === 'BACK') {
        exitGameToLobby();
        return true;
      }
      if (currentGameInstance) {
        if (type === 'down' && typeof currentGameInstance.onKeyDown === 'function') {
          return !!currentGameInstance.onKeyDown(action, meta);
        }
        if (type === 'up' && typeof currentGameInstance.onKeyUp === 'function') {
          return !!currentGameInstance.onKeyUp(action);
        }
      }
      return false;
    }

    return false;
  });

  startGameBtn.addEventListener('click', launchSelectedGame);
  muteToggleBtn.addEventListener('click', function () {
    var muted = global.TvAudio.toggleMute();
    updateMuteUI();
    showToast(muted ? '已静音' : '音效已开启');
  });

  global.addEventListener('resize', function () {
    if (currentGameInstance && typeof currentGameInstance.resize === 'function') {
      currentGameInstance.resize();
    }
  });

  // 平台启动：动态读取游戏目录
  global.TvAudio.init();
  updateMuteUI();
  updateClock();
  setInterval(updateClock, 15000);

  if (global.TvNativeBridge) {
    inputModeBadge.textContent = '📺 电视遥控器模式';
    var adminBtn = document.getElementById('admin-link-btn');
    if (adminBtn) adminBtn.style.display = 'none';
  }

  // 支持通过 URL 参数 ?catalog=... 指定远端/后台游戏目录地址
  var params = new URLSearchParams(global.location.search);
  var catalogUrl = params.get('catalog') || '../games/catalog.json';

  global.TvGameLoader.loadCatalog(catalogUrl)
    .then(function (list) {
      games = list;
      selectedIndex = 0;
      renderGameList();
      renderDetailPanel();
      startPreviewLoop();
    })
    .catch(function (err) {
      console.error('[TvGameBox] Failed to load catalog:', err);
      detailTitle.textContent = '游戏目录加载失败';
      detailDescription.textContent = '未能读取 games/catalog.json，请通过本地服务或电视端打开。';
      showToast('游戏目录加载失败');
    });
})(window);
