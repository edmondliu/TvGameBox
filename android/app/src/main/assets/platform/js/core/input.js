/**
 * 统一电视遥控器 + 电脑键盘输入引擎
 * 逻辑按键集合: UP | DOWN | LEFT | RIGHT | OK | BACK | MUTE
 */
(function (global) {
  'use strict';

  var listeners = [];
  var pressedActions = {};

  var KEY_MAP = {
    ArrowUp: 'UP',
    KeyW: 'UP',
    ArrowDown: 'DOWN',
    KeyS: 'DOWN',
    ArrowLeft: 'LEFT',
    KeyA: 'LEFT',
    ArrowRight: 'RIGHT',
    KeyD: 'RIGHT',
    Enter: 'OK',
    NumpadEnter: 'OK',
    Space: 'OK',
    Escape: 'BACK',
    Backspace: 'BACK',
    KeyM: 'MUTE'
  };

  var LEGACY_KEY_MAP = {
    38: 'UP', 87: 'UP',
    40: 'DOWN', 83: 'DOWN',
    37: 'LEFT', 65: 'LEFT',
    39: 'RIGHT', 68: 'RIGHT',
    13: 'OK', 32: 'OK',
    27: 'BACK', 8: 'BACK',
    77: 'MUTE',
    19: 'UP', 20: 'DOWN', 21: 'LEFT', 22: 'RIGHT', 23: 'OK', 66: 'OK', 4: 'BACK'
  };

  function resolveAction(e) {
    if (e.code && KEY_MAP[e.code]) return KEY_MAP[e.code];
    if (e.key && KEY_MAP[e.key]) return KEY_MAP[e.key];
    var kc = e.keyCode || e.which;
    if (kc && LEGACY_KEY_MAP[kc]) return LEGACY_KEY_MAP[kc];
    return null;
  }

  function emit(type, action, source, isRepeat) {
    for (var i = 0; i < listeners.length; i++) {
      var handled = listeners[i](type, action, {
        source: source,
        repeat: !!isRepeat
      });
      if (handled === true) return true;
    }
    return false;
  }

  function onKeyDown(e) {
    var action = resolveAction(e);
    if (!action) return;
    e.preventDefault();
    var isRepeat = !!e.repeat || !!pressedActions[action];
    pressedActions[action] = true;
    emit('down', action, 'keyboard', isRepeat);
  }

  function onKeyUp(e) {
    var action = resolveAction(e);
    if (!action) return;
    e.preventDefault();
    pressedActions[action] = false;
    emit('up', action, 'keyboard', false);
  }

  function onBlur() {
    Object.keys(pressedActions).forEach(function (act) {
      if (pressedActions[act]) {
        pressedActions[act] = false;
        emit('up', act, 'system', false);
      }
    });
  }

  global.addEventListener('keydown', onKeyDown, { passive: false });
  global.addEventListener('keyup', onKeyUp, { passive: false });
  global.addEventListener('blur', onBlur);

  global.TvInputBridge = {
    onNativeKey: function (type, action, isRepeat) {
      if (type === 'down') {
        pressedActions[action] = true;
      } else if (type === 'up') {
        pressedActions[action] = false;
      }
      var handled = emit(type, action, 'tv_remote', !!isRepeat);
      if (type === 'down' && action === 'BACK' && !handled) {
        if (global.TvNativeBridge && typeof global.TvNativeBridge.onBackUnhandled === 'function') {
          global.TvNativeBridge.onBackUnhandled();
        }
      }
      return handled;
    }
  };

  global.TvInput = {
    subscribe: function (fn) {
      listeners.push(fn);
      return function unsubscribe() {
        var idx = listeners.indexOf(fn);
        if (idx >= 0) listeners.splice(idx, 1);
      };
    },
    isPressed: function (action) {
      return !!pressedActions[action];
    },
    trigger: function (type, action) {
      emit(type, action, 'ui', false);
    }
  };
})(window);
