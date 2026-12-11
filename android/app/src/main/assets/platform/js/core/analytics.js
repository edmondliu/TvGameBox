/**
 * TvAnalytics · 平台游玩时长与局数统计上报器
 * - 进入游戏时开始计时，退出回大厅或关闭页面时上报本次游玩时长到后台 /api/stats/session
 * - 离线环境下自动静默降级并记录一份到本地 localStorage
 */
(function (global) {
  'use strict';

  var activeSession = null;

  function saveLocalFallback(payload) {
    try {
      var key = 'tvgamebox_local_sessions';
      var list = JSON.parse(global.localStorage.getItem(key) || '[]');
      list.push(payload);
      if (list.length > 200) list = list.slice(-200);
      global.localStorage.setItem(key, JSON.stringify(list));
    } catch (e) {}
  }

  function sendToBackend(payload, useBeacon) {
    if (!global.location || !/^https?:/.test(global.location.protocol)) {
      return;
    }
    var url = '/api/stats/session';
    var body = JSON.stringify(payload);

    if (useBeacon && typeof navigator.sendBeacon === 'function') {
      try {
        var blob = new Blob([body], { type: 'application/json' });
        navigator.sendBeacon(url, blob);
        return;
      } catch (e) {}
    }

    if (typeof fetch === 'function') {
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body,
        keepalive: true
      }).catch(function () {});
    }
  }

  var TvAnalytics = {
    startSession: function (gameId, gameName, gameIcon) {
      if (activeSession) {
        this.endSession(false);
      }
      activeSession = {
        gameId: gameId,
        gameName: gameName || gameId,
        gameIcon: gameIcon || '🎮',
        startedAt: Date.now()
      };
    },

    endSession: function (useBeacon) {
      if (!activeSession) return;
      var endedAt = Date.now();
      var durationSec = Math.max(1, Math.round((endedAt - activeSession.startedAt) / 1000));
      var payload = {
        gameId: activeSession.gameId,
        gameName: activeSession.gameName,
        gameIcon: activeSession.gameIcon,
        startedAt: new Date(activeSession.startedAt).toISOString(),
        endedAt: new Date(endedAt).toISOString(),
        durationSec: durationSec
      };
      activeSession = null;
      saveLocalFallback(payload);
      sendToBackend(payload, !!useBeacon);
    }
  };

  global.addEventListener('beforeunload', function () {
    TvAnalytics.endSession(true);
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && activeSession) {
      TvAnalytics.endSession(true);
    }
  });

  global.TvAnalytics = TvAnalytics;
})(window);
