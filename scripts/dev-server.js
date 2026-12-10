#!/usr/bin/env node
/**
 * 零依赖本地演练服务器：同时托管 platform/（平台核心）与 games/（独立游戏包仓库）
 * 访问 http://127.0.0.1:4173 自动跳转到 /platform/index.html
 * 用法：node scripts/dev-server.js [port]
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.argv[2] || 4173);
const PROJECT_ROOT = path.resolve(__dirname, '..');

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

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];

  if (cleanUrl === '/' || cleanUrl === '/platform' || cleanUrl === '/platform/') {
    res.writeHead(302, { Location: '/platform/index.html' });
    res.end();
    return;
  }

  // 仅暴露 platform/ 与 games/ 两个静态目录，防止越权读取其他文件
  if (!cleanUrl.startsWith('/platform/') && !cleanUrl.startsWith('/games/')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const filePath = path.resolve(PROJECT_ROOT, '.' + cleanUrl);
  if (!filePath.startsWith(PROJECT_ROOT)) {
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
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`🎮 TvGameBox 本地演练服务已启动: http://127.0.0.1:${PORT}`);
  console.log('📁 架构：platform/（平台核心） + games/<game-id>/（独立游戏包）');
  console.log('⌨️  键盘模拟遥控器：↑↓ 选择游戏 | Enter/空格 确认&跳跃 | Esc 返回 | M 静音');
});
