(function () {
  'use strict';

  var gamesCache = [];
  var logsCache = [];
  var editingGameId = '';
  var editingConfig = {};
  var rawMode = false;
  var toastTimer = null;

  var toastEl = document.getElementById('admin-toast');
  var bcCurrent = document.getElementById('bc-current');
  var gamesTbody = document.getElementById('games-tbody');
  var logsTbody = document.getElementById('logs-tbody');
  var filterKeyword = document.getElementById('filter-keyword');
  var filterStatus = document.getElementById('filter-status');
  var filterLogCat = document.getElementById('filter-log-cat');

  // 抽屉与弹窗元素
  var configDrawer = document.getElementById('config-drawer');
  var drawerTitle = document.getElementById('drawer-title');
  var drawerSub = document.getElementById('drawer-sub');
  var configVisualEl = document.getElementById('config-visual-editor');
  var configRawWrap = document.getElementById('config-raw-editor');
  var configRawTextarea = document.getElementById('config-raw-textarea');
  var btnToggleRaw = document.getElementById('btn-toggle-raw');
  var importModal = document.getElementById('import-modal');
  var importForm = document.getElementById('import-form');

  var TAB_NAMES = {
    games: '游戏管理',
    logs: '日志信息',
    stats: '数据统计'
  };

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2400);
  }

  function formatDuration(sec) {
    sec = Math.max(0, Math.round(Number(sec) || 0));
    if (sec < 60) return sec + ' 秒';
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    if (m < 60) return m + ' 分 ' + s + ' 秒';
    var h = Math.floor(m / 60);
    return h + ' 小时 ' + (m % 60) + ' 分';
  }

  function formatDateTime(iso) {
    if (!iso) return '-';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  function apiFetch(url, options) {
    return fetch(url, Object.assign({ headers: { 'Content-Type': 'application/json' } }, options || {}))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data.ok) throw new Error(data.error || '请求失败');
        return data;
      });
  }

  /* ==================== 左侧菜单切换 ==================== */
  function switchTab(tab) {
    bcCurrent.textContent = TAB_NAMES[tab] || tab;
    document.querySelectorAll('.menu-item').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.tab-view').forEach(function (view) {
      view.classList.toggle('active', view.id === 'tab-' + tab);
    });
    if (tab === 'games') loadGames();
    if (tab === 'logs') loadLogs();
    if (tab === 'stats') loadStats();
  }

  document.querySelectorAll('.menu-item').forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchTab(btn.dataset.tab);
    });
  });

  /* ==================== 1. 游戏管理（表格 + 操作列） ==================== */
  function loadGames() {
    return apiFetch('/api/games').then(function (res) {
      gamesCache = res.games || [];
      renderGamesTable();
    }).catch(function (err) {
      showToast('加载游戏列表失败：' + err.message);
    });
  }

  function renderGamesTable() {
    var kw = (filterKeyword.value || '').trim().toLowerCase();
    var st = filterStatus.value;

    var list = gamesCache.filter(function (g) {
      if (st === 'enabled' && !g.enabled) return false;
      if (st === 'disabled' && g.enabled) return false;
      if (kw) {
        var text = (g.name + ' ' + g.id + ' ' + (g.subtitle || '')).toLowerCase();
        if (text.indexOf(kw) < 0) return false;
      }
      return true;
    });

    if (list.length === 0) {
      gamesTbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#9ca3af;padding:28px;">暂无符合条件的游戏</td></tr>';
      return;
    }

    gamesTbody.innerHTML = '';
    list.forEach(function (g) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' +
          '<div class="game-cell">' +
            '<div class="game-cell-icon">' + g.icon + '</div>' +
            '<div>' +
              '<div class="game-cell-name">' + g.name + '</div>' +
              '<div class="game-cell-sub">' + (g.subtitle || '-') + '</div>' +
            '</div>' +
          '</div>' +
        '</td>' +
        '<td><code>' + g.id + '</code></td>' +
        '<td>v' + g.version + '</td>' +
        '<td><span class="status-dot ' + (g.enabled ? 'on' : 'off') + '">' + (g.enabled ? '已上架' : '已下架') + '</span></td>' +
        '<td>' + formatDuration(g.stats.totalSec) + ' / ' + g.stats.sessions + ' 次</td>' +
        '<td>' +
          '<div class="op-group">' +
            '<button class="btn-link act-cfg" type="button">配置参数</button>' +
            '<span class="op-sep">|</span>' +
            '<button class="btn-link btn-link-warn act-toggle" type="button">' + (g.enabled ? '下架' : '上架') + '</button>' +
            '<span class="op-sep">|</span>' +
            '<button class="btn-link btn-link-danger act-del" type="button">删除</button>' +
          '</div>' +
        '</td>';

      tr.querySelector('.act-cfg').addEventListener('click', function () {
        openConfigDrawer(g);
      });

      tr.querySelector('.act-toggle').addEventListener('click', function () {
        apiFetch('/api/games/' + g.id, {
          method: 'PATCH',
          body: JSON.stringify({ enabled: !g.enabled })
        }).then(function () {
          showToast((!g.enabled ? '已上架「' : '已下架「') + g.name + '」');
          loadGames();
        }).catch(function (err) {
          showToast(err.message);
        });
      });

      tr.querySelector('.act-del').addEventListener('click', function () {
        if (!confirm('确认删除游戏「' + g.name + '」（目录 games/' + g.id + '/）？删除后不可恢复。')) return;
        apiFetch('/api/games/' + g.id, { method: 'DELETE' }).then(function () {
          showToast('已删除游戏「' + g.name + '」');
          loadGames();
        }).catch(function (err) {
          showToast(err.message);
        });
      });

      gamesTbody.appendChild(tr);
    });
  }

  filterKeyword.addEventListener('input', renderGamesTable);
  filterStatus.addEventListener('change', renderGamesTable);
  document.getElementById('btn-refresh-games').addEventListener('click', loadGames);

  /* ==================== 配置参数抽屉（Drawer） ==================== */
  function openConfigDrawer(game) {
    editingGameId = game.id;
    rawMode = false;
    configRawWrap.classList.add('hidden');
    configVisualEl.classList.remove('hidden');
    btnToggleRaw.textContent = 'JSON 源码';

    drawerTitle.textContent = game.icon + ' ' + game.name + ' · 配置参数';
    drawerSub.textContent = '配置文件路径：games/' + game.id + '/config.json';
    configDrawer.classList.remove('hidden');

    apiFetch('/api/games/' + game.id + '/config').then(function (res) {
      editingConfig = res.config || {};
      configRawTextarea.value = JSON.stringify(editingConfig, null, 2);
      renderVisualConfig();
    }).catch(function (err) {
      showToast('读取配置失败：' + err.message);
    });
  }

  function closeConfigDrawer() {
    configDrawer.classList.add('hidden');
  }

  document.getElementById('btn-close-drawer').addEventListener('click', closeConfigDrawer);
  document.getElementById('btn-cancel-drawer').addEventListener('click', closeConfigDrawer);
  document.getElementById('drawer-mask').addEventListener('click', closeConfigDrawer);

  function makeField(label, inputEl) {
    var wrap = document.createElement('label');
    wrap.className = 'field';
    var sp = document.createElement('span');
    sp.textContent = label;
    wrap.appendChild(sp);
    wrap.appendChild(inputEl);
    return wrap;
  }

  function makeInput(type, val, onChange, extra) {
    var el = document.createElement('input');
    el.type = type;
    if (type !== 'color' && type !== 'checkbox') el.className = 'input';
    if (type === 'checkbox') {
      el.checked = !!val;
      el.addEventListener('change', function () { onChange(el.checked); });
    } else {
      el.value = val !== undefined && val !== null ? val : '';
      el.addEventListener('input', function () {
        onChange(type === 'number' ? Number(el.value) : el.value);
      });
    }
    if (extra) Object.assign(el, extra);
    return el;
  }

  function renderVisualConfig() {
    configVisualEl.innerHTML = '';
    var cfg = editingConfig;

    // 1. 角色列表配置（如小佩奇跳跃）
    if (Array.isArray(cfg.characters)) {
      var group = document.createElement('div');
      group.className = 'cfg-group';
      group.innerHTML =
        '<div class="cfg-group-head">' +
          '<span>角色配置（共 ' + cfg.characters.length + ' 个）</span>' +
          '<button class="btn btn-default btn-sm btn-add-char" type="button">+ 新增角色</button>' +
        '</div>';

      cfg.characters.forEach(function (ch, idx) {
        var item = document.createElement('div');
        item.className = 'cfg-item';
        var head = document.createElement('div');
        head.className = 'cfg-item-head';
        head.innerHTML = '<span>' + (ch.emoji || '🐷') + ' 角色 #' + (idx + 1) + ' (' + (ch.id || '') + ')</span>';
        if (cfg.characters.length > 1) {
          var del = document.createElement('button');
          del.type = 'button';
          del.className = 'btn-link btn-link-danger';
          del.textContent = '删除';
          del.addEventListener('click', function () {
            cfg.characters.splice(idx, 1);
            renderVisualConfig();
          });
          head.appendChild(del);
        }
        item.appendChild(head);

        var grid = document.createElement('div');
        grid.className = 'cfg-grid';
        grid.appendChild(makeField('角色名称', makeInput('text', ch.label, function (v) { ch.label = v; })));
        grid.appendChild(makeField('图标 Emoji', makeInput('text', ch.emoji, function (v) { ch.emoji = v; })));

        var sel = document.createElement('select');
        sel.className = 'select';
        [
          { v: 'peppa', t: '小猪佩奇造型' },
          { v: 'labrador', t: '拉布拉多造型' },
          { v: 'mario', t: '超级玛丽造型' }
        ].forEach(function (o) {
          var opt = document.createElement('option');
          opt.value = o.v;
          opt.textContent = o.t;
          sel.appendChild(opt);
        });
        sel.value = ch.skin || ch.id || 'peppa';
        sel.addEventListener('change', function () { ch.skin = sel.value; });
        grid.appendChild(makeField('外观 UI 造型', sel));

        grid.appendChild(makeField('主题边框色', makeInput('color', ch.color || '#ff5d9e', function (v) { ch.color = v; })));
        grid.appendChild(makeField('主色调（身体/毛色/帽子）', makeInput('color', ch.primaryColor || '#ffa6cb', function (v) { ch.primaryColor = v; })));
        grid.appendChild(makeField('服饰 / 配饰色', makeInput('color', ch.accentColor || '#f43f5e', function (v) { ch.accentColor = v; })));

        item.appendChild(grid);
        group.appendChild(item);
      });

      group.querySelector('.btn-add-char').addEventListener('click', function () {
        cfg.characters.push({
          id: 'char_' + Date.now().toString().slice(-4),
          label: '新角色',
          emoji: '🐾',
          skin: 'labrador',
          color: '#1677ff',
          primaryColor: '#fde047',
          accentColor: '#1677ff',
          particleColor: '#93c5fd'
        });
        renderVisualConfig();
      });

      configVisualEl.appendChild(group);
    }

    // 2. 难度等级配置（如小佩奇跳跃 3 档难度）
    if (Array.isArray(cfg.difficulties)) {
      var dGroup = document.createElement('div');
      dGroup.className = 'cfg-group';
      dGroup.innerHTML = '<div class="cfg-group-head"><span>难度等级配置（共 ' + cfg.difficulties.length + ' 档）</span></div>';

      cfg.difficulties.forEach(function (d, idx) {
        var item = document.createElement('div');
        item.className = 'cfg-item';
        item.innerHTML = '<div class="cfg-item-head"><span>' + (d.emoji || '⚡') + ' 难度 #' + (idx + 1) + ' (' + d.id + ')</span></div>';

        var grid = document.createElement('div');
        grid.className = 'cfg-grid';
        grid.appendChild(makeField('难度名称', makeInput('text', d.label, function (v) { d.label = v; })));
        grid.appendChild(makeField('图标 Emoji', makeInput('text', d.emoji, function (v) { d.emoji = v; })));
        grid.appendChild(makeField('说明文字', makeInput('text', d.desc, function (v) { d.desc = v; })));
        grid.appendChild(makeField('主题色', makeInput('color', d.color || '#22c55e', function (v) { d.color = v; })));
        grid.appendChild(makeField('起步速度', makeInput('number', d.baseSpeed, function (v) { d.baseSpeed = v; }, { step: 10 })));
        grid.appendChild(makeField('最高速度', makeInput('number', d.maxSpeed, function (v) { d.maxSpeed = v; }, { step: 10 })));
        grid.appendChild(makeField('每秒加速度', makeInput('number', d.accel, function (v) { d.accel = v; }, { step: 0.5 })));
        grid.appendChild(makeField('跳跃初速度（负数）', makeInput('number', d.jumpVelocity, function (v) { d.jumpVelocity = v; }, { step: 10 })));
        grid.appendChild(makeField('障碍间距系数', makeInput('number', d.minGapFactor, function (v) { d.minGapFactor = v; }, { step: 0.05 })));
        grid.appendChild(makeField('飞鸟解锁分数', makeInput('number', d.birdUnlockScore, function (v) { d.birdUnlockScore = v; }, { step: 10 })));

        item.appendChild(grid);
        dGroup.appendChild(item);
      });
      configVisualEl.appendChild(dGroup);
    }

    // 3. 模式列表配置（俄罗斯方块 / 贪吃蛇 / 翻牌屋）
    if (Array.isArray(cfg.modes)) {
      var mGroup = document.createElement('div');
      mGroup.className = 'cfg-group';
      mGroup.innerHTML = '<div class="cfg-group-head"><span>游戏模式配置（共 ' + cfg.modes.length + ' 档）</span></div>';

      cfg.modes.forEach(function (m, idx) {
        var item = document.createElement('div');
        item.className = 'cfg-item';
        item.innerHTML = '<div class="cfg-item-head"><span>' + (m.emoji || '🎮') + ' 模式 #' + (idx + 1) + ' (' + m.id + ')</span></div>';

        var grid = document.createElement('div');
        grid.className = 'cfg-grid';
        grid.appendChild(makeField('模式名称', makeInput('text', m.label, function (v) { m.label = v; })));
        grid.appendChild(makeField('图标', makeInput('text', m.emoji, function (v) { m.emoji = v; })));
        grid.appendChild(makeField('说明文字', makeInput('text', m.desc, function (v) { m.desc = v; })));
        grid.appendChild(makeField('主题色', makeInput('color', m.color || '#1677ff', function (v) { m.color = v; })));

        if (m.baseDropMs !== undefined) grid.appendChild(makeField('初始下落间隔(ms)', makeInput('number', m.baseDropMs, function (v) { m.baseDropMs = v; }, { step: 20 })));
        if (m.startLevel !== undefined) grid.appendChild(makeField('起始等级', makeInput('number', m.startLevel, function (v) { m.startLevel = v; })));
        if (m.baseStepMs !== undefined) grid.appendChild(makeField('初始步进间隔(ms)', makeInput('number', m.baseStepMs, function (v) { m.baseStepMs = v; }, { step: 5 })));
        if (m.minStepMs !== undefined) grid.appendChild(makeField('最快步进间隔(ms)', makeInput('number', m.minStepMs, function (v) { m.minStepMs = v; }, { step: 5 })));
        if (m.rows !== undefined) grid.appendChild(makeField('棋盘行数', makeInput('number', m.rows, function (v) { m.rows = v; }, { min: 2, max: 6 })));
        if (m.cols !== undefined) grid.appendChild(makeField('棋盘列数', makeInput('number', m.cols, function (v) { m.cols = v; }, { min: 2, max: 8 })));
        if (m.wrapWall !== undefined) {
          var wLbl = document.createElement('label');
          wLbl.className = 'field-check';
          wLbl.appendChild(makeInput('checkbox', m.wrapWall, function (v) { m.wrapWall = v; }));
          wLbl.appendChild(document.createTextNode('允许边界穿墙'));
          grid.appendChild(wLbl);
        }
        if (m.obstacles !== undefined) {
          var oLbl = document.createElement('label');
          oLbl.className = 'field-check';
          oLbl.appendChild(makeInput('checkbox', m.obstacles, function (v) { m.obstacles = v; }));
          oLbl.appendChild(document.createTextNode('启用障碍墙'));
          grid.appendChild(oLbl);
        }

        item.appendChild(grid);
        mGroup.appendChild(item);
      });
      configVisualEl.appendChild(mGroup);
    }

    // 4. 通用玩法参数
    var hasExtra = cfg.dayNightScoreStep !== undefined || cfg.showGhost !== undefined || (cfg.scoring && typeof cfg.scoring === 'object');
    if (hasExtra) {
      var eGroup = document.createElement('div');
      eGroup.className = 'cfg-group';
      eGroup.innerHTML = '<div class="cfg-group-head"><span>通用玩法参数</span></div>';
      var eGrid = document.createElement('div');
      eGrid.className = 'cfg-grid';

      if (cfg.dayNightScoreStep !== undefined) {
        eGrid.appendChild(makeField('昼夜交替分数间隔', makeInput('number', cfg.dayNightScoreStep, function (v) { cfg.dayNightScoreStep = v; }, { step: 50 })));
      }
      if (cfg.showGhost !== undefined) {
        var gLbl = document.createElement('label');
        gLbl.className = 'field-check';
        gLbl.appendChild(makeInput('checkbox', cfg.showGhost, function (v) { cfg.showGhost = v; }));
        gLbl.appendChild(document.createTextNode('显示落点虚影'));
        eGrid.appendChild(gLbl);
      }
      if (cfg.scoring && typeof cfg.scoring === 'object') {
        Object.keys(cfg.scoring).forEach(function (k) {
          eGrid.appendChild(makeField('scoring.' + k, makeInput('number', cfg.scoring[k], function (v) { cfg.scoring[k] = v; })));
        });
      }
      eGroup.appendChild(eGrid);
      configVisualEl.appendChild(eGroup);
    }

    if (configVisualEl.children.length === 0) {
      configVisualEl.innerHTML = '<div class="cfg-group">该游戏为自定义 JSON 配置，请点击右上角「JSON 源码」直接编辑。</div>';
    }
  }

  btnToggleRaw.addEventListener('click', function () {
    if (!rawMode) {
      configRawTextarea.value = JSON.stringify(editingConfig, null, 2);
      rawMode = true;
      configVisualEl.classList.add('hidden');
      configRawWrap.classList.remove('hidden');
      btnToggleRaw.textContent = '可视化表单';
    } else {
      try {
        editingConfig = JSON.parse(configRawTextarea.value || '{}');
      } catch (e) {
        showToast('JSON 格式有误：' + e.message);
        return;
      }
      rawMode = false;
      configRawWrap.classList.add('hidden');
      configVisualEl.classList.remove('hidden');
      btnToggleRaw.textContent = 'JSON 源码';
      renderVisualConfig();
    }
  });

  document.getElementById('btn-save-config').addEventListener('click', function () {
    if (!editingGameId) return;
    if (rawMode) {
      try {
        editingConfig = JSON.parse(configRawTextarea.value || '{}');
      } catch (e) {
        showToast('JSON 格式错误：' + e.message);
        return;
      }
    }
    apiFetch('/api/games/' + editingGameId + '/config', {
      method: 'PUT',
      body: JSON.stringify({ config: editingConfig })
    }).then(function () {
      showToast('配置已保存到 games/' + editingGameId + '/config.json');
      closeConfigDrawer();
      loadGames();
    }).catch(function (err) {
      showToast('保存失败：' + err.message);
    });
  });

  /* ==================== 2. 日志信息 ==================== */
  function loadLogs() {
    apiFetch('/api/logs').then(function (res) {
      logsCache = res.logs || [];
      renderLogsTable();
    }).catch(function (err) {
      showToast('加载日志失败：' + err.message);
    });
  }

  function renderLogsTable() {
    var cat = filterLogCat.value;
    var list = logsCache.filter(function (item) {
      return cat === 'all' || item.category === cat;
    });

    if (list.length === 0) {
      logsTbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#9ca3af;padding:28px;">暂无日志记录</td></tr>';
      return;
    }

    logsTbody.innerHTML = list.map(function (l) {
      var isPlay = l.category === 'play';
      return '<tr>' +
        '<td>' + formatDateTime(l.time) + '</td>' +
        '<td><span class="tag ' + (isPlay ? 'tag-green' : 'tag-blue') + '">' + (isPlay ? '游玩日志' : '操作日志') + '</span></td>' +
        '<td><strong>' + l.action + '</strong></td>' +
        '<td>' + l.target + '</td>' +
        '<td style="color:#6b7280;">' + (l.detail || '-') + '</td>' +
      '</tr>';
    }).join('');
  }

  filterLogCat.addEventListener('change', renderLogsTable);
  document.getElementById('btn-refresh-logs').addEventListener('click', loadLogs);
  document.getElementById('btn-clear-logs').addEventListener('click', function () {
    if (!confirm('确认清空全部日志记录？')) return;
    apiFetch('/api/logs', { method: 'DELETE' }).then(function () {
      showToast('日志已清空');
      loadLogs();
    });
  });

  /* ==================== 3. 数据统计 ==================== */
  function loadStats() {
    apiFetch('/api/stats').then(function (res) {
      var ov = res.overview || {};
      document.getElementById('kpi-total-time').textContent = formatDuration(ov.totalSec);
      document.getElementById('kpi-today-time').textContent = formatDuration(ov.todaySec);
      document.getElementById('kpi-total-sessions').textContent = (ov.totalSessions || 0) + ' 次';
      document.getElementById('kpi-top-game').textContent = ov.topGameName || '暂无';

      var dailyEl = document.getElementById('daily-chart');
      var trend = res.dailyTrend || [];
      var maxSec = trend.reduce(function (m, x) { return Math.max(m, x.totalSec); }, 1);
      dailyEl.innerHTML = trend.map(function (d) {
        var pct = Math.round((d.totalSec / maxSec) * 100);
        return '<div class="bar-col">' +
          '<div class="bar-val">' + (d.totalSec > 0 ? formatDuration(d.totalSec) : '0') + '</div>' +
          '<div class="bar-fill" style="height:' + Math.max(4, pct) + '%"></div>' +
          '<div class="bar-label">' + d.label + '</div>' +
        '</div>';
      }).join('');

      var perEl = document.getElementById('per-game-stats');
      var perGame = res.perGame || [];
      var maxG = perGame.reduce(function (m, x) { return Math.max(m, x.totalSec); }, 1);
      perEl.innerHTML = perGame.map(function (g) {
        var pct = Math.round((g.totalSec / maxG) * 100);
        return '<div class="pg-row">' +
          '<div class="pg-top">' +
            '<span>' + g.gameIcon + ' ' + g.gameName + '</span>' +
            '<span style="color:#6b7280;">' + formatDuration(g.totalSec) + ' · ' + g.sessions + ' 次（均 ' + formatDuration(g.avgSec) + '）</span>' +
          '</div>' +
          '<div class="pg-bar-bg"><div class="pg-bar-fill" style="width:' + pct + '%"></div></div>' +
        '</div>';
      }).join('');
    }).catch(function (err) {
      showToast('加载统计失败：' + err.message);
    });
  }

  document.getElementById('btn-refresh-stats').addEventListener('click', loadStats);
  document.getElementById('btn-clear-stats').addEventListener('click', function () {
    if (!confirm('确认清空全部游玩时长统计数据？')) return;
    apiFetch('/api/stats', { method: 'DELETE' }).then(function () {
      showToast('统计数据已清空');
      loadStats();
      loadGames();
    });
  });

  /* ==================== 导入新游戏弹窗 ==================== */
  function openImport() { importModal.classList.remove('hidden'); }
  function closeImport() { importModal.classList.add('hidden'); }

  document.getElementById('btn-open-import').addEventListener('click', openImport);
  document.getElementById('btn-close-import').addEventListener('click', closeImport);
  document.getElementById('btn-cancel-import').addEventListener('click', closeImport);
  document.getElementById('import-mask').addEventListener('click', closeImport);

  document.getElementById('imp-file-js').addEventListener('change', function (e) {
    var f = e.target.files[0];
    if (f) f.text().then(function (t) { document.getElementById('imp-code').value = t; });
  });
  document.getElementById('imp-file-cfg').addEventListener('change', function (e) {
    var f = e.target.files[0];
    if (f) f.text().then(function (t) { document.getElementById('imp-config').value = t; });
  });

  document.getElementById('btn-fill-sample').addEventListener('click', function () {
    document.getElementById('imp-id').value = 'quick-tap';
    document.getElementById('imp-name').value = '极速拍拍乐';
    document.getElementById('imp-icon').value = '🎯';
    document.getElementById('imp-subtitle').value = '10 秒反应手速大挑战';
    document.getElementById('imp-version').value = '1.0.0';
    document.getElementById('imp-desc').value = '通过后台一键导入的反应挑战小游戏！在倒计时内狂按确认键或空格键冲击最高连击数。';
    document.getElementById('imp-config').value = JSON.stringify({ durationSec: 10 }, null, 2);
    document.getElementById('imp-code').value = [
      '(function (global) {',
      '  "use strict";',
      '  global.TvGameSDK.register("quick-tap", {',
      '    create: function (container, sdk) {',
      '      var dur = Number(sdk.config.durationSec) || 10;',
      '      var count = 0, timeLeft = dur, active = false, timer = null;',
      '      container.innerHTML = "<div style=\\"display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;background:#0f172a;color:#fff;font-family:sans-serif;gap:16px;\\">" +',
      '        "<div style=\\"font-size:48px;\\">🎯 极速拍拍乐</div>" +',
      '        "<div id=\\"qt-num\\" style=\\"font-size:72px;font-weight:900;color:#fbbf24;\\">0</div>" +',
      '        "<div id=\\"qt-tip\\" style=\\"font-size:20px;color:#7dd3fc;\\">按【确认键 / 空格】开始 " + dur + " 秒挑战！</div></div>";',
      '      var numEl = container.querySelector("#qt-num");',
      '      var tipEl = container.querySelector("#qt-tip");',
      '      function startRound() {',
      '        count = 1; timeLeft = dur; active = true; numEl.textContent = count; sdk.audio.playJump();',
      '        timer = setInterval(function () {',
      '          timeLeft -= 1;',
      '          if (timeLeft <= 0) { clearInterval(timer); active = false; sdk.storage.setHighScore("", count); sdk.audio.playMilestone(); tipEl.textContent = "时间到！成绩 " + count + " 次 · 按 OK 再来一局"; }',
      '          else { tipEl.textContent = "剩余 " + timeLeft + " 秒，继续狂按！"; }',
      '        }, 1000);',
      '      }',
      '      return {',
      '        start: function () {},',
      '        stop: function () { if (timer) clearInterval(timer); },',
      '        onKeyDown: function (action, meta) {',
      '          if (action === "OK" && !(meta && meta.repeat)) {',
      '            if (!active) startRound(); else { count += 1; numEl.textContent = count; sdk.audio.playFocus(); }',
      '            return true;',
      '          }',
      '          return false;',
      '        }',
      '      };',
      '    }',
      '  });',
      '})(window);'
    ].join('\n');
    showToast('已填入示例游戏包');
  });

  importForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var cfgObj = {};
    try {
      cfgObj = JSON.parse(document.getElementById('imp-config').value || '{}');
    } catch (err) {
      showToast('config.json 格式错误：' + err.message);
      return;
    }

    apiFetch('/api/games/import', {
      method: 'POST',
      body: JSON.stringify({
        id: document.getElementById('imp-id').value.trim(),
        name: document.getElementById('imp-name').value.trim(),
        icon: document.getElementById('imp-icon').value.trim() || '🎮',
        subtitle: document.getElementById('imp-subtitle').value.trim(),
        version: document.getElementById('imp-version').value.trim() || '1.0.0',
        description: document.getElementById('imp-desc').value.trim(),
        config: cfgObj,
        gameCode: document.getElementById('imp-code').value
      })
    }).then(function (res) {
      showToast(res.message || '导入成功');
      closeImport();
      importForm.reset();
      loadGames();
    }).catch(function (err) {
      showToast('导入失败：' + err.message);
    });
  });

  // 默认进入游戏管理
  loadGames();
})();
