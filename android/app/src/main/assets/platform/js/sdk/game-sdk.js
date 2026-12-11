/**
 * TvGameSDK · 标准游戏插件注册与运行期能力接口
 */
(function (global) {
  'use strict';

  var registeredGames = {};
  var platformHooks = {
    exitToLobby: function () {},
    showToast: function () {}
  };

  var TvGameSDK = {
    version: '1.0.0',

    _bindPlatform: function (hooks) {
      platformHooks = Object.assign(platformHooks, hooks || {});
    },

    register: function (gameId, implementation) {
      if (!gameId || !implementation) {
        console.error('[TvGameSDK] Invalid game registration:', gameId);
        return;
      }
      registeredGames[gameId] = implementation;
    },

    getImplementation: function (gameId) {
      return registeredGames[gameId] || null;
    },

    hasImplementation: function (gameId) {
      return !!registeredGames[gameId];
    },

    createInstanceAPI: function (gameId, gameConfig) {
      var nsPrefix = 'game_' + gameId + '_';
      return {
        gameId: gameId,
        config: gameConfig || {},
        audio: global.TvAudio,
        storage: {
          get: function (key, defaultVal) {
            return global.TvStorage.get(nsPrefix + key, defaultVal);
          },
          set: function (key, value) {
            global.TvStorage.set(nsPrefix + key, value);
          },
          getHighScore: function (subKey) {
            var id = subKey ? (gameId + '_' + subKey) : gameId;
            return global.TvStorage.getHighScore(id);
          },
          setHighScore: function (subKey, score) {
            var id = subKey ? (gameId + '_' + subKey) : gameId;
            var isNew = global.TvStorage.setHighScore(id, score);
            if (subKey) {
              global.TvStorage.setHighScore(gameId, score);
            }
            return isNew;
          }
        },
        exitToLobby: function () {
          platformHooks.exitToLobby();
        },
        showToast: function (msg) {
          platformHooks.showToast(msg);
        }
      };
    }
  };

  global.TvGameSDK = TvGameSDK;
})(window);
