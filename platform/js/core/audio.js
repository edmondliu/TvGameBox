/**
 * 零外部资源依赖的 Web Audio API 复古/可爱音效合成器
 */
(function (global) {
  'use strict';

  var ctx = null;
  var muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function playTone(freq, duration, type, volume, endFreq, delay) {
    var audio = ensureContext();
    if (!audio) return;

    var startTime = audio.currentTime + (delay || 0);
    var osc = audio.createOscillator();
    var gain = audio.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);
    }

    gain.gain.setValueAtTime(volume || 0.12, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(audio.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  var TvAudio = {
    isMuted: function () {
      return muted;
    },

    setMuted: function (flag) {
      muted = !!flag;
      if (global.TvStorage) {
        global.TvStorage.set('muted', muted ? '1' : '0');
      }
    },

    toggleMute: function () {
      this.setMuted(!muted);
      if (!muted) {
        this.playFocus();
      }
      return muted;
    },

    init: function () {
      if (global.TvStorage) {
        muted = global.TvStorage.get('muted', '0') === '1';
      }
    },

    playFocus: function () {
      playTone(520, 0.055, 'triangle', 0.08, 660, 0);
    },

    playConfirm: function () {
      playTone(523.25, 0.07, 'triangle', 0.11, 523.25, 0);
      playTone(783.99, 0.12, 'triangle', 0.11, 880, 0.065);
    },

    playBack: function () {
      playTone(460, 0.09, 'triangle', 0.09, 300, 0);
    },

    playJump: function () {
      playTone(340, 0.13, 'sine', 0.14, 720, 0);
      playTone(520, 0.07, 'triangle', 0.06, 860, 0.04);
    },

    playMilestone: function () {
      playTone(784, 0.08, 'square', 0.07, 784, 0);
      playTone(1046.5, 0.16, 'square', 0.07, 1046.5, 0.09);
    },

    playHit: function () {
      playTone(220, 0.14, 'sawtooth', 0.12, 95, 0);
      playTone(140, 0.22, 'square', 0.08, 65, 0.09);
    }
  };

  global.TvAudio = TvAudio;
})(window);
