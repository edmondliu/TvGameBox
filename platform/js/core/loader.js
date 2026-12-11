/**
 * TvGameLoader · 动态游戏目录加载器
 *
 * 职责：
 * 1. 从目录源（默认 ../games/catalog.json，未来可直接指向后台 API 如 /api/games）读取游戏清单
 * 2. 逐个拉取独立游戏包内的 manifest.json，过滤下架项（enabled === false）并按 order 排序
 * 3. 按需动态加载游戏包的入口脚本（entry）与样式（style），互不干扰、单个游戏异常不影响平台
 */
(function (global) {
  'use strict';

  var loadedScripts = {};
  var loadedStyles = {};

  function resolveUrl(baseDir, relPath) {
    if (!relPath) return '';
    if (/^(https?:)?\/\//.test(relPath) || relPath.startsWith('/')) {
      return relPath;
    }
    var cleanBase = baseDir.replace(/\/+$/, '');
    var cleanRel = relPath.replace(/^\/+/, '');
    return cleanBase + '/' + cleanRel;
  }

  function fetchJson(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) {
        throw new Error('HTTP ' + res.status + ' while loading ' + url);
      }
      return res.json();
    });
  }

  function loadStyleOnce(url) {
    if (!url || loadedStyles[url]) return Promise.resolve();
    return new Promise(function (resolve) {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      link.onload = function () {
        loadedStyles[url] = true;
        resolve();
      };
      link.onerror = function () {
        console.warn('[TvGameLoader] Failed to load style:', url);
        resolve();
      };
      document.head.appendChild(link);
    });
  }

  function loadScriptOnce(url) {
    if (!url) return Promise.resolve();
    if (loadedScripts[url]) return loadedScripts[url];

    var promise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = url;
      script.async = false;
      script.onload = function () {
        resolve();
      };
      script.onerror = function () {
        delete loadedScripts[url];
        reject(new Error('Failed to load game script: ' + url));
      };
      document.body.appendChild(script);
    });

    loadedScripts[url] = promise;
    return promise;
  }

  var TvGameLoader = {
    /**
     * 加载游戏列表（支持静态 catalog.json 或未来管理后台 API）
     */
    loadCatalog: function (catalogUrl) {
      var url = catalogUrl || '../games/catalog.json';
      var catalogBase = url.substring(0, url.lastIndexOf('/'));

      return fetchJson(url).then(function (catalog) {
        var entries = Array.isArray(catalog.games) ? catalog.games : [];

        var tasks = entries.map(function (entry, idx) {
          if (entry.enabled === false) return Promise.resolve(null);

          var gameBase = resolveUrl(catalogBase, entry.path || entry.id);
          var manifestUrl = resolveUrl(gameBase, 'manifest.json');

          return fetchJson(manifestUrl)
            .then(function (manifest) {
              if (manifest.enabled === false) return null;
              return Object.assign({}, manifest, {
                _baseUrl: gameBase,
                _order: typeof entry.order === 'number'
                  ? entry.order
                  : (typeof manifest.order === 'number' ? manifest.order : idx)
              });
            })
            .catch(function (err) {
              console.warn('[TvGameLoader] Skip broken game package:', entry, err);
              return null;
            });
        });

        return Promise.all(tasks).then(function (list) {
          return list
            .filter(Boolean)
            .sort(function (a, b) {
              return a._order - b._order;
            });
        });
      });
    },

    /**
     * 读取独立游戏包内的 config.json（每次启动实时拉取，确保后台修改立即生效）
     */
    loadGameConfig: function (manifest) {
      if (!manifest || !manifest._baseUrl) return Promise.resolve({});
      var configUrl = resolveUrl(manifest._baseUrl, manifest.config || 'config.json');
      return fetchJson(configUrl + '?t=' + Date.now()).catch(function () {
        return {};
      });
    },

    /**
     * 加载单个独立游戏包的样式、配置与入口脚本，返回 { impl, config }
     */
    ensureGameLoaded: function (manifest) {
      if (!manifest || !manifest.playable || !manifest.entry) {
        return Promise.resolve(null);
      }

      var self = this;
      var configPromise = self.loadGameConfig(manifest);

      if (global.TvGameSDK.hasImplementation(manifest.id)) {
        return configPromise.then(function (cfg) {
          manifest._config = cfg;
          return global.TvGameSDK.getImplementation(manifest.id);
        });
      }

      var styleUrl = manifest.style ? resolveUrl(manifest._baseUrl, manifest.style) : '';
      var entryUrl = resolveUrl(manifest._baseUrl, manifest.entry);

      return Promise.all([
        loadStyleOnce(styleUrl).then(function () { return loadScriptOnce(entryUrl); }),
        configPromise
      ]).then(function (results) {
        manifest._config = results[1] || {};
        return global.TvGameSDK.getImplementation(manifest.id);
      });
    }
  };

  global.TvGameLoader = TvGameLoader;
})(window);
