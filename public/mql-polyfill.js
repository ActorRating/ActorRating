/* Older WKWebView / Safari < 14: MediaQueryList.addEventListener polyfill via addListener. */
(function () {
  try {
    var p = window.MediaQueryList && window.MediaQueryList.prototype
    if (!p || typeof p.addEventListener === "function") return
    if (typeof p.addListener === "function") {
      p.addEventListener = function (type, listener) {
        if (type === "change") this.addListener(listener)
      }
      p.removeEventListener = function (type, listener) {
        if (type === "change") this.removeListener(listener)
      }
    }
  } catch (e) {}
})()
