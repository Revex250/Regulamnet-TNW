(function () {
  "use strict";

  var banner = document.getElementById("launchBanner");
  if (!banner) return;
  var textEl = document.getElementById("launchCountdownText");
  var targetIso = banner.getAttribute("data-target");
  var target = new Date(targetIso).getTime();
  if (isNaN(target)) return;

  var LIVE_KEY = "ntw-launched"; // sessionStorage flag once we've shown the "live" state

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function render() {
    var now = Date.now();
    var diff = target - now;

    if (diff <= 0) {
      banner.classList.add("launch-banner-live");
      textEl.innerHTML = "The New World s-a lansat! \uD83C\uDF89";
      try { sessionStorage.setItem(LIVE_KEY, "1"); } catch (e) { /* ignore */ }
      clearInterval(timer);
      return;
    }

    var totalSeconds = Math.floor(diff / 1000);
    var days = Math.floor(totalSeconds / 86400);
    var hours = Math.floor((totalSeconds % 86400) / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;

    var parts = [];
    if (days > 0) parts.push(days + "z");
    parts.push(pad(hours) + "h");
    parts.push(pad(minutes) + "m");
    parts.push(pad(seconds) + "s");

    textEl.textContent = parts.join(" ");
  }

  render();
  var timer = setInterval(render, 1000);
})();
