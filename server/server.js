#!/usr/bin/env node
/**
 * TvGameBox 统一本地后台服务（零外部依赖）
 *
 * 托管内容：
 * - 游戏大厅：http://127.0.0.1:4173/platform/index.html (访问 / 自动跳转)
 * - 后台管理：http://127.0.0.1:4173/admin/
 * - REST API：
 *     GET    /api/games              获取全部游戏（含 manifest + config + 时长汇总）
 *     POST   /api/games/import       导入新游戏包（创建 games/<id>/ 并登记 catalog.json）
 *     PATCH  /api/games/:id          上架/下架或调整排序
 *     DELETE /api/games/:id          删除游戏（移除 catalog 条目与目录）
 *     GET    /api/games/:id/config   读取游戏独立配置文件 games/<id>/config.json
 *     PUT    /api/games/:id/config   保存游戏独立配置文件 games/<id>/config.json
 *     POST   /api/stats/session      上报一次游玩时长记录
 *     GET    /api/stats              获取游玩时长汇总、7日趋势、单游戏分布与最近记录
 *     DELETE /api/stats              清空游玩统计数据
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.argv[2] || process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';
const PROJECT_ROOT = path.resolve(__dirname, '..');
const GAMES_DIR = path.join(PROJECT_ROOT, 'games');
const CATALOG_PATH = path.join(GAMES_DIR, 'catalog.json');
const DATA_DIR = path.join(__dirname, 'data');
const STATS_PATH = path.join(DATA_DIR, 'stats.json');
const LOGS_PATH = path.join(DATA_DIR, 'logs.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav'
};

const VALID_GAME_ID = /^[a-z0-9][a-z0-9_-]{1,31}$/;

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    return fallback;
  }
}

function writeJsonPretty(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function sendJson(res, statusCode, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache'
  });
  res.end(body);
}

function readRequestBody(req, maxBytes) {
  const limit = maxBytes || 2 * 1024 * 1024; // 2MB
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function loadStats() {
  ensureDir(DATA_DIR);
  const data = readJsonSafe(STATS_PATH, { sessions: [] });
  if (!Array.isArray(data.sessions)) data.sessions = [];
  return data;
}

function saveStats(data) {
  writeJsonPretty(STATS_PATH, data);
}

function loadLogs() {
  ensureDir(DATA_DIR);
  const data = readJsonSafe(LOGS_PATH, { logs: [] });
  if (!Array.isArray(data.logs)) data.logs = [];
  return data;
}

function appendLog(category, action, target, detail) {
  const data = loadLogs();
  data.logs.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    time: new Date().toISOString(),
    category, // 'admin' | 'play'
    action,
    target,
    detail: detail || ''
  });
  if (data.logs.length > 500) {
    data.logs = data.logs.slice(-500);
  }
  writeJsonPretty(LOGS_PATH, data);
}

function getGameDirSafe(gameId) {
  if (!VALID_GAME_ID.test(gameId)) return null;
  const target = path.resolve(GAMES_DIR, gameId);
  if (!target.startsWith(GAMES_DIR + path.sep)) return null;
  return target;
}

function loadCatalog() {
  const cat = readJsonSafe(CATALOG_PATH, { schemaVersion: '1.0', updatedAt: '', games: [] });
  if (!Array.isArray(cat.games)) cat.games = [];
  return cat;
}

function saveCatalog(cat) {
  cat.updatedAt = new Date().toISOString().slice(0, 10);
  writeJsonPretty(CATALOG_PATH, cat);
}

function computeStatsSummary(sessions, gamesList) {
  const byGame = {};
  const todayStr = new Date().toISOString().slice(0, 10);

  let totalSec = 0;
  let todaySec = 0;
  let totalSessions = sessions.length;

  // 最近 7 天日期桶
  const dailyMap = {};
  const dailyOrder = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400 * 1000);
    const key = d.toISOString().slice(0, 10);
    dailyMap[key] = 0;
    dailyOrder.push(key);
  }

  for (const s of sessions) {
    const dur = Math.max(0, Number(s.durationSec) || 0);
    totalSec += dur;
    const dayKey = (s.endedAt || s.startedAt || '').slice(0, 10);
    if (dayKey === todayStr) todaySec += dur;
    if (Object.prototype.hasOwnProperty.call(dailyMap, dayKey)) {
      dailyMap[dayKey] += dur;
    }

    const gid = s.gameId || 'unknown';
    if (!byGame[gid]) {
      byGame[gid] = {
        gameId: gid,
        gameName: s.gameName || gid,
        gameIcon: s.gameIcon || '🎮',
        totalSec: 0,
        sessions: 0,
        lastPlayedAt: ''
      };
    }
    byGame[gid].totalSec += dur;
    byGame[gid].sessions += 1;
    if (s.endedAt && s.endedAt > byGame[gid].lastPlayedAt) {
      byGame[gid].lastPlayedAt = s.endedAt;
      if (s.gameName) byGame[gid].gameName = s.gameName;
      if (s.gameIcon) byGame[gid].gameIcon = s.gameIcon;
    }
  }

  // 补全尚未游玩过的现有游戏（0 秒）
  if (Array.isArray(gamesList)) {
    for (const g of gamesList) {
      if (!byGame[g.id]) {
        byGame[g.id] = {
          gameId: g.id,
          gameName: g.name || g.id,
          gameIcon: g.icon || '🎮',
          totalSec: 0,
          sessions: 0,
          lastPlayedAt: ''
        };
      }
    }
  }

  const perGame = Object.values(byGame)
    .map((item) => ({
      ...item,
      avgSec: item.sessions > 0 ? Math.round(item.totalSec / item.sessions) : 0
    }))
    .sort((a, b) => b.totalSec - a.totalSec);

  const topGame = perGame.find((x) => x.totalSec > 0) || null;
  const dailyTrend = dailyOrder.map((date) => ({
    date,
    label: date.slice(5),
    totalSec: dailyMap[date]
  }));

  const recentSessions = sessions.slice(-25).reverse();

  return {
    overview: {
      totalSec,
      todaySec,
      totalSessions,
      topGameName: topGame ? `${topGame.gameIcon} ${topGame.gameName}` : '暂无游玩记录'
    },
    perGame,
    dailyTrend,
    recentSessions
  };
}

function getAllGamesDetailed() {
  const cat = loadCatalog();
  const stats = loadStats();
  const durMap = {};
  const cntMap = {};
  for (const s of stats.sessions) {
    durMap[s.gameId] = (durMap[s.gameId] || 0) + (Number(s.durationSec) || 0);
    cntMap[s.gameId] = (cntMap[s.gameId] || 0) + 1;
  }

  return cat.games
    .map((entry, idx) => {
      const gDir = getGameDirSafe(entry.path || entry.id);
      const manifest = gDir ? readJsonSafe(path.join(gDir, 'manifest.json'), {}) : {};
      const config = gDir ? readJsonSafe(path.join(gDir, 'config.json'), {}) : {};
      const hasConfig = !!(gDir && fs.existsSync(path.join(gDir, 'config.json')));
      const hasEntry = !!(gDir && manifest.entry && fs.existsSync(path.join(gDir, manifest.entry)));

      return {
        id: entry.id,
        path: entry.path || entry.id,
        enabled: entry.enabled !== false,
        order: typeof entry.order === 'number' ? entry.order : idx + 1,
        name: manifest.name || entry.id,
        subtitle: manifest.subtitle || '',
        version: manifest.version || '1.0.0',
        icon: manifest.icon || '🎮',
        playable: !!manifest.playable && hasEntry,
        tags: manifest.tags || [],
        description: manifest.description || '',
        controls: manifest.controls || [],
        hasConfig,
        manifest,
        config,
        stats: {
          totalSec: durMap[entry.id] || 0,
          sessions: cntMap[entry.id] || 0
        }
      };
    })
    .sort((a, b) => a.order - b.order);
}

async function handleApi(req, res, pathname) {
  // 1. GET /api/games
  if (req.method === 'GET' && pathname === '/api/games') {
    return sendJson(res, 200, { ok: true, games: getAllGamesDetailed() });
  }

  // 2. POST /api/games/import
  if (req.method === 'POST' && pathname === '/api/games/import') {
    let body;
    try {
      body = await readRequestBody(req);
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e.message });
    }

    const id = String(body.id || '').trim().toLowerCase();
    if (!VALID_GAME_ID.test(id)) {
      return sendJson(res, 400, {
        ok: false,
        error: '游戏 ID 仅支持 2-32 位小写字母、数字、连字符(-)或下划线(_)，且须以字母或数字开头'
      });
    }

    const gDir = getGameDirSafe(id);
    if (!gDir) {
      return sendJson(res, 400, { ok: false, error: '非法游戏目录路径' });
    }

    const manifest = Object.assign(
      {
        id,
        name: body.name || id,
        subtitle: body.subtitle || '新导入的自定义游戏',
        version: body.version || '1.0.0',
        author: body.author || 'Admin',
        icon: body.icon || '🎮',
        playable: true,
        enabled: true,
        entry: 'game.js',
        theme: { accent: '#38bdf8' },
        tags: Array.isArray(body.tags) ? body.tags : ['自定义导入'],
        description: body.description || '通过 TvGameBox 后台导入的独立游戏包。',
        controls: Array.isArray(body.controls) && body.controls.length > 0
          ? body.controls
          : [
              { keys: '↑ ↓ ← →', label: '方向控制' },
              { keys: 'OK / 空格', label: '确认 / 动作' },
              { keys: '返回 / Esc', label: '返回大厅' }
            ]
      },
      typeof body.manifest === 'object' && body.manifest ? body.manifest : {},
      { id }
    );

    const config = (typeof body.config === 'object' && body.config) ? body.config : {};
    const gameCode = typeof body.gameCode === 'string' && body.gameCode.trim()
      ? body.gameCode
      : '';

    if (!gameCode) {
      return sendJson(res, 400, { ok: false, error: '请提供游戏入口代码（game.js）' });
    }

    ensureDir(gDir);
    writeJsonPretty(path.join(gDir, 'manifest.json'), manifest);
    writeJsonPretty(path.join(gDir, 'config.json'), config);
    fs.writeFileSync(path.join(gDir, manifest.entry || 'game.js'), gameCode, 'utf8');

    const cat = loadCatalog();
    const existing = cat.games.find((x) => x.id === id);
    if (existing) {
      existing.enabled = true;
      existing.path = id;
    } else {
      const maxOrder = cat.games.reduce((m, x) => Math.max(m, Number(x.order) || 0), 0);
      cat.games.push({ id, path: id, enabled: true, order: maxOrder + 1 });
    }
    saveCatalog(cat);
    appendLog('admin', '导入游戏', `${manifest.icon} ${manifest.name} (${id})`, `版本 v${manifest.version}`);

    return sendJson(res, 200, { ok: true, id, message: `已导入游戏「${manifest.name}」` });
  }

  // 3. GET / PUT /api/games/:id/config
  const cfgMatch = pathname.match(/^\/api\/games\/([a-z0-9][a-z0-9_-]{1,31})\/config$/);
  if (cfgMatch) {
    const gameId = cfgMatch[1];
    const gDir = getGameDirSafe(gameId);
    if (!gDir || !fs.existsSync(gDir)) {
      return sendJson(res, 404, { ok: false, error: '游戏不存在' });
    }
    const cfgPath = path.join(gDir, 'config.json');

    if (req.method === 'GET') {
      const config = readJsonSafe(cfgPath, {});
      const manifest = readJsonSafe(path.join(gDir, 'manifest.json'), {});
      return sendJson(res, 200, { ok: true, id: gameId, config, manifest });
    }

    if (req.method === 'PUT') {
      let body;
      try {
        body = await readRequestBody(req);
      } catch (e) {
        return sendJson(res, 400, { ok: false, error: e.message });
      }
      const nextConfig = (body && typeof body.config === 'object') ? body.config : body;
      if (!nextConfig || typeof nextConfig !== 'object' || Array.isArray(nextConfig)) {
        return sendJson(res, 400, { ok: false, error: '配置必须为合法 JSON 对象' });
      }
      writeJsonPretty(cfgPath, nextConfig);
      appendLog('admin', '修改配置', gameId, `更新 games/${gameId}/config.json`);
      return sendJson(res, 200, { ok: true, id: gameId, config: nextConfig });
    }
  }

  // 4. PATCH / DELETE /api/games/:id
  const gameMatch = pathname.match(/^\/api\/games\/([a-z0-9][a-z0-9_-]{1,31})$/);
  if (gameMatch) {
    const gameId = gameMatch[1];
    const gDir = getGameDirSafe(gameId);

    if (req.method === 'PATCH') {
      let body;
      try {
        body = await readRequestBody(req);
      } catch (e) {
        return sendJson(res, 400, { ok: false, error: e.message });
      }
      const cat = loadCatalog();
      const entry = cat.games.find((x) => x.id === gameId);
      if (!entry) {
        return sendJson(res, 404, { ok: false, error: '目录中未找到该游戏' });
      }
      if (typeof body.enabled === 'boolean') {
        entry.enabled = body.enabled;
        appendLog('admin', body.enabled ? '上架游戏' : '下架游戏', gameId, body.enabled ? '已在大厅展示' : '已从大厅隐藏');
      }
      if (typeof body.order === 'number') entry.order = body.order;
      saveCatalog(cat);
      return sendJson(res, 200, { ok: true, entry });
    }

    if (req.method === 'DELETE') {
      const cat = loadCatalog();
      const before = cat.games.length;
      cat.games = cat.games.filter((x) => x.id !== gameId);
      if (cat.games.length === before && (!gDir || !fs.existsSync(gDir))) {
        return sendJson(res, 404, { ok: false, error: '未找到要删除的游戏' });
      }
      saveCatalog(cat);
      if (gDir && fs.existsSync(gDir)) {
        fs.rmSync(gDir, { recursive: true, force: true });
      }
      appendLog('admin', '删除游戏', gameId, `已移除目录 games/${gameId}/`);
      return sendJson(res, 200, { ok: true, id: gameId, message: '游戏已删除' });
    }
  }

  // 5. POST / GET / DELETE /api/stats
  if (req.method === 'POST' && pathname === '/api/stats/session') {
    let body;
    try {
      body = await readRequestBody(req);
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e.message });
    }
    const durationSec = Math.max(1, Math.min(86400, Math.round(Number(body.durationSec) || 0)));
    const gameId = String(body.gameId || '').trim();
    if (!gameId) {
      return sendJson(res, 400, { ok: false, error: 'Missing gameId' });
    }
    const stats = loadStats();
    stats.sessions.push({
      gameId,
      gameName: String(body.gameName || gameId),
      gameIcon: String(body.gameIcon || '🎮'),
      startedAt: body.startedAt || new Date(Date.now() - durationSec * 1000).toISOString(),
      endedAt: body.endedAt || new Date().toISOString(),
      durationSec
    });
    if (stats.sessions.length > 2000) {
      stats.sessions = stats.sessions.slice(-2000);
    }
    saveStats(stats);
    appendLog('play', '游玩记录', `${String(body.gameIcon || '🎮')} ${String(body.gameName || gameId)}`, `游玩时长 ${durationSec} 秒`);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && pathname === '/api/stats') {
    const stats = loadStats();
    const gamesList = getAllGamesDetailed();
    return sendJson(res, 200, { ok: true, ...computeStatsSummary(stats.sessions, gamesList) });
  }

  if (req.method === 'DELETE' && pathname === '/api/stats') {
    saveStats({ sessions: [] });
    appendLog('admin', '清空统计', '数据统计', '已重置全部游玩时长统计');
    return sendJson(res, 200, { ok: true, message: '统计数据已清空' });
  }

  // 6. GET / DELETE /api/logs
  if (req.method === 'GET' && pathname === '/api/logs') {
    const data = loadLogs();
    return sendJson(res, 200, { ok: true, logs: data.logs.slice().reverse() });
  }

  if (req.method === 'DELETE' && pathname === '/api/logs') {
    writeJsonPretty(LOGS_PATH, { logs: [] });
    return sendJson(res, 200, { ok: true, message: '日志已清空' });
  }

  return sendJson(res, 404, { ok: false, error: 'API endpoint not found' });
}

function serveStatic(req, res, pathname) {
  if (pathname === '/' || pathname === '/platform' || pathname === '/platform/') {
    res.writeHead(302, { Location: '/platform/index.html' });
    res.end();
    return;
  }
  if (pathname === '/admin' || pathname === '/admin/') {
    pathname = '/admin/index.html';
  }
  if (pathname === '/assets-library' || pathname === '/assets-library/') {
    pathname = '/assets-library/index.html';
  }

  if (
    !pathname.startsWith('/platform/') &&
    !pathname.startsWith('/games/') &&
    !pathname.startsWith('/admin/') &&
    !pathname.startsWith('/assets-library/')
  ) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const filePath = path.resolve(PROJECT_ROOT, '.' + pathname);
  if (!filePath.startsWith(PROJECT_ROOT + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const pathname = (req.url || '/').split('?')[0];
  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname).catch((err) => {
      console.error('[TvGameBox Server Error]', err);
      sendJson(res, 500, { ok: false, error: 'Internal Server Error' });
    });
    return;
  }
  serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`🎮 TvGameBox 游戏大厅: http://${HOST}:${PORT}/platform/index.html`);
  console.log(`🛠️  TvGameBox 管理后台: http://${HOST}:${PORT}/admin/`);
  console.log(`🎨 TvGameBox 绘本素材库: http://${HOST}:${PORT}/assets-library/`);
  console.log('⌨️  键盘模拟遥控器：↑↓ 选择游戏 | Enter/空格 确认 | Esc 返回 | M 静音');
});
