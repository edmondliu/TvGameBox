/**
 * 老版本 Android TV WebView（如 Android 9 / Chrome 66）兼容性垫片
 *
 * 1. CanvasRenderingContext2D.prototype.roundRect / Path2D.prototype.roundRect
 *    Chrome 99 才原生支持 roundRect()，在 Chrome 66 等电视 WebView 上直接调用会抛出
 *    TypeError: ctx.roundRect is not a function，导致所有 Canvas 游戏首帧崩溃。
 */
(function (global) {
  'use strict';

  function parseRadius(r) {
    if (typeof r === 'number') {
      var v = r < 0 || isNaN(r) ? 0 : r;
      return { x: v, y: v };
    }
    if (r && typeof r === 'object') {
      var rx = typeof r.x === 'number' && r.x > 0 ? r.x : 0;
      var ry = typeof r.y === 'number' && r.y > 0 ? r.y : 0;
      return { x: rx, y: ry };
    }
    return { x: 0, y: 0 };
  }

  function normalizeRadii(radii) {
    if (radii === undefined || radii === null) {
      var z = { x: 0, y: 0 };
      return [z, z, z, z];
    }
    if (!Array.isArray(radii)) {
      var p = parseRadius(radii);
      return [p, p, p, p];
    }
    if (radii.length === 0) {
      var z0 = { x: 0, y: 0 };
      return [z0, z0, z0, z0];
    }
    if (radii.length === 1) {
      var p1 = parseRadius(radii[0]);
      return [p1, p1, p1, p1];
    }
    if (radii.length === 2) {
      var a = parseRadius(radii[0]);
      var b = parseRadius(radii[1]);
      return [a, b, a, b];
    }
    if (radii.length === 3) {
      var c0 = parseRadius(radii[0]);
      var c1 = parseRadius(radii[1]);
      var c2 = parseRadius(radii[2]);
      return [c0, c1, c2, c1];
    }
    return [
      parseRadius(radii[0]),
      parseRadius(radii[1]),
      parseRadius(radii[2]),
      parseRadius(radii[3])
    ];
  }

  function roundRectPolyfill(x, y, w, h, radii) {
    if (w === 0 || h === 0) {
      this.rect(x, y, w, h);
      return;
    }

    var rx0 = x;
    var ry0 = y;
    var rw = w;
    var rh = h;
    if (rw < 0) {
      rx0 = x + rw;
      rw = -rw;
    }
    if (rh < 0) {
      ry0 = y + rh;
      rh = -rh;
    }

    var corners = normalizeRadii(radii);
    var tl = { x: corners[0].x, y: corners[0].y };
    var tr = { x: corners[1].x, y: corners[1].y };
    var br = { x: corners[2].x, y: corners[2].y };
    var bl = { x: corners[3].x, y: corners[3].y };

    var scale = 1;
    var sumTop = tl.x + tr.x;
    var sumBottom = bl.x + br.x;
    var sumLeft = tl.y + bl.y;
    var sumRight = tr.y + br.y;

    if (sumTop > rw) scale = Math.min(scale, rw / sumTop);
    if (sumBottom > rw) scale = Math.min(scale, rw / sumBottom);
    if (sumLeft > rh) scale = Math.min(scale, rh / sumLeft);
    if (sumRight > rh) scale = Math.min(scale, rh / sumRight);

    if (scale < 1) {
      tl.x *= scale; tl.y *= scale;
      tr.x *= scale; tr.y *= scale;
      br.x *= scale; br.y *= scale;
      bl.x *= scale; bl.y *= scale;
    }

    this.moveTo(rx0 + tl.x, ry0);
    this.lineTo(rx0 + rw - tr.x, ry0);
    if (tr.x > 0 || tr.y > 0) {
      this.quadraticCurveTo(rx0 + rw, ry0, rx0 + rw, ry0 + tr.y);
    }
    this.lineTo(rx0 + rw, ry0 + rh - br.y);
    if (br.x > 0 || br.y > 0) {
      this.quadraticCurveTo(rx0 + rw, ry0 + rh, rx0 + rw - br.x, ry0 + rh);
    }
    this.lineTo(rx0 + bl.x, ry0 + rh);
    if (bl.x > 0 || bl.y > 0) {
      this.quadraticCurveTo(rx0, ry0 + rh, rx0, ry0 + rh - bl.y);
    }
    this.lineTo(rx0, ry0 + tl.y);
    if (tl.x > 0 || tl.y > 0) {
      this.quadraticCurveTo(rx0, ry0, rx0 + tl.x, ry0);
    }
    this.closePath();
  }

  if (global.CanvasRenderingContext2D && !global.CanvasRenderingContext2D.prototype.roundRect) {
    global.CanvasRenderingContext2D.prototype.roundRect = roundRectPolyfill;
  }
  if (global.Path2D && !global.Path2D.prototype.roundRect) {
    global.Path2D.prototype.roundRect = roundRectPolyfill;
  }
})(window);
