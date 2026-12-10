/**
 * 本地持久化存储（支持浏览器 localStorage 与 Android TV 原生 SharedPreferences 桥接）
 */
(function (global) {
  'use strict';

  var PREFIX = 'tvgamebox_';

  function hasNativeBridge() {
    return !!(global.TvNativeBridge && typeof global.TvNativeBridge.loadData === 'function');
  }

  var Storage = {
    get: function (key, defaultValue) {
      var fullKey = PREFIX + key;
      try {
        if (hasNativeBridge()) {
          var nativeVal = global.TvNativeBridge.loadData(fullKey);
          if (nativeVal !== null && nativeVal !== undefined && nativeVal !== '') {
            return nativeVal;
          }
        }
      } catch (e) {}
      try {
        var val = global.localStorage.getItem(fullKey);
        return val !== null ? val : defaultValue;
      } catch (e) {
        return defaultValue;
      }
    },

    set: function (key, value) {
      var fullKey = PREFIX + key;
      var strVal = String(value);
      try {
        global.localStorage.setItem(fullKey, strVal);
      } catch (e) {}
      try {
        if (hasNativeBridge() && typeof global.TvNativeBridge.saveData === 'function') {
          global.TvNativeBridge.saveData(fullKey, strVal);
        }
      } catch (e) {}
    },

    getHighScore: function (gameId) {
      var raw = this.get('hi_' + gameId, '0');
      var num = parseInt(raw, 10);
      return isNaN(num) ? 0 : num;
    },

    setHighScore: function (gameId, score) {
      var current = this.getHighScore(gameId);
      if (score > current) {
        this.set('hi_' + gameId, Math.floor(score));
        return true;
      }
      return false;
    }
  };

  global.TvStorage = Storage;
})(window);
