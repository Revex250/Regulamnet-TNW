(function () {
  // Human label shown in a search/assistant result when it points at a
  // different document than the one you're currently reading. Add an entry
  // here whenever a new page/doc is added to the site.
  var DOC_LABELS = {
    acasa: "Acasă",
    regulament: "Regulament",
    rpeco: "Roleplay &amp; Economie",
    noutati: "Noutăți",
    ghid: "Ghid & comunitate",
    personaje: "Personaje"
  };
  function docLabelFor(e, currentPage) {
    return e.page === currentPage ? "" : (DOC_LABELS[e.doc] || "");
  }

  var DIACRITICS = { "ă": "a", "â": "a", "î": "i", "ș": "s", "ş": "s", "ț": "t", "ţ": "t" };

  function norm(s) {
    return (s || "").toLowerCase().replace(/[ăâîșşțţ]/g, function (c) { return DIACRITICS[c] || c; });
  }
  // Exposed so the inline page script (assemble.py) can diacritic-fold text the
  // same way when it flash-highlights a search/AI match on the destination page.
  window.ntwNormalize = norm;

  // A click on a result may navigate to a different HTML document entirely
  // (the browser does a full page load). There is no way to pass the matched
  // terms as a function argument across that reload, so they travel via
  // sessionStorage: the destination page's own script reads and clears this
  // key once, on load, before showing its initial section.
  function storeHighlightForNextLoad(terms) {
    try {
      if (terms && terms.length) sessionStorage.setItem("ntw-highlight", JSON.stringify(terms));
    } catch (e) {}
  }
  window.ntwStoreHighlightForNextLoad = storeHighlightForNextLoad;

  function snippetAround(text, idx, len, radius) {
    var start = Math.max(0, idx - radius);
    var end = Math.min(text.length, idx + len + radius);
    var prefix = start > 0 ? "\u2026" : "";
    var suffix = end < text.length ? "\u2026" : "";
    var before = text.slice(start, idx);
    var match = text.slice(idx, idx + len);
    var after = text.slice(idx + len, end);
    return prefix + escapeHtml(before) + "<mark>" + escapeHtml(match) + "</mark>" + escapeHtml(after) + suffix;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Plain-text cleanup for anything shown in the assistant panel: no literal
  // markdown ("**bold**", "- bullet") and no emoji glyphs - the ruleset text
  // itself never has these, this is just a defensive final pass.
  var EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{FE0F}]/gu;
  function sanitizeDisplay(s) {
    return String(s)
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/^[ \t]*[-*\u2022]\s+/gm, "")
      .replace(EMOJI_RE, "")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }

  var index = null;
  var basePath = (function () {
    // assets/search.js is always one level below the site root
    var scripts = document.getElementsByTagName("script");
    for (var i = 0; i < scripts.length; i++) {
      if (scripts[i].src && scripts[i].src.indexOf("assets/search.js") !== -1) {
        return scripts[i].src.replace(/assets\/search\.js.*$/, "");
      }
    }
    return "";
  })();

  function loadIndex() {
    if (index) return Promise.resolve(index);
    return fetch(basePath + "assets/search-index.json")
      .then(function (r) { return r.json(); })
      .then(function (data) { index = data; return data; })
      .catch(function () { index = []; return index; });
  }

  var STOPWORDS = {
    "si": 1, "sa": 1, "la": 1, "de": 1, "pe": 1, "cu": 1, "un": 1, "o": 1, "in": 1, "din": 1,
    "ce": 1, "sau": 1, "este": 1, "sunt": 1, "pot": 1, "poti": 1, "pentru": 1, "care": 1,
    "mai": 1, "nu": 1, "dar": 1, "daca": 1, "ca": 1, "se": 1, "al": 1, "ai": 1, "am": 1,
    "the": 1, "cum": 1, "ce-i": 1, "fac": 1, "am": 1, "imi": 1, "mi": 1, "voie": 1
  };

  function tokenize(q) {
    return norm(q)
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(function (t) { return t.length > 2 && !STOPWORDS[t]; });
  }

  function buildSnippet(e, tokens) {
    for (var k = 0; k < tokens.length; k++) {
      var idx = e.text_norm.indexOf(tokens[k]);
      if (idx !== -1) return snippetAround(e.text, idx, tokens[k].length, 70);
    }
    var head = e.text.slice(0, 160);
    return escapeHtml(head) + (e.text.length > 160 ? "\u2026" : "");
  }

  // Tokenized relevance search, meant for natural-language questions rather
  // than exact-phrase typing (used by the "Ask the ruleset" assistant).
  function answerSearch(query) {
    var tokens = tokenize(query);
    if (!tokens.length) return [];
    var results = [];
    for (var i = 0; i < index.length; i++) {
      var e = index[i];
      var score = 0;
      for (var j = 0; j < tokens.length; j++) {
        var t = tokens[j];
        if (e.title_norm.indexOf(t) !== -1) score += 6;
        var pos = 0, count = 0;
        while (true) {
          var found = e.text_norm.indexOf(t, pos);
          if (found === -1) break;
          count++;
          pos = found + t.length;
          if (count > 30) break;
        }
        score += count;
      }
      if (score > 0) results.push({ entry: e, score: score, tokens: tokens });
    }
    results.sort(function (a, b) { return b.score - a.score; });
    return results.slice(0, 4);
  }

  // Exposed for the floating assistant widget (see PAGE_TEMPLATE's inline
  // script). Resolves to ready-to-render {titleHtml, snippetHtml, href,
  // page, anchor, docLabel} objects.
  window.ntwAnswerSearch = function (query, currentPage) {
    return loadIndex().then(function () {
      return answerSearch(query).map(function (r) {
        var e = r.entry;
        var docLabel = docLabelFor(e, currentPage);
        return {
          titleHtml: escapeHtml(sanitizeDisplay(e.title)),
          snippetHtml: sanitizeDisplay(buildSnippet(e, r.tokens)),
          href: e.page + "#" + e.anchor,
          page: e.page,
          anchor: e.anchor,
          docLabel: docLabel,
          tokens: r.tokens
        };
      });
    });
  };

  function search(query) {
    var q = norm(query).trim();
    if (q.length < 2) return [];
    var results = [];
    for (var i = 0; i < index.length; i++) {
      var e = index[i];
      var score = 0;
      var titleIdx = e.title_norm.indexOf(q);
      var textIdx = -1;
      if (titleIdx !== -1) score += 50;
      var pos = 0, count = 0;
      while (true) {
        var found = e.text_norm.indexOf(q, pos);
        if (found === -1) break;
        if (textIdx === -1) textIdx = found;
        count++;
        pos = found + q.length;
        if (count > 20) break;
      }
      score += count * 3;
      if (score === 0) continue;
      results.push({ entry: e, score: score, titleIdx: titleIdx, textIdx: textIdx, qlen: query.trim().length });
    }
    results.sort(function (a, b) { return b.score - a.score; });
    return results.slice(0, 8);
  }

  function render(results, container, currentPage) {
    if (!results.length) {
      container.innerHTML = '<div class="search-empty">Niciun rezultat.</div>';
      container.classList.add("open");
      return;
    }
    var html = results.map(function (r) {
      var e = r.entry;
      var docLabel = docLabelFor(e, currentPage);
      var titleHtml = escapeHtml(e.title);
      if (r.titleIdx !== -1) {
        titleHtml = snippetAround(e.title, r.titleIdx, r.qlen, 60);
      }
      var snippet = "";
      if (r.textIdx !== -1) {
        snippet = '<div class="search-snippet">' + snippetAround(e.text, r.textIdx, r.qlen, 50) + "</div>";
      }
      var href = e.page + "#" + e.anchor;
      return (
        '<a class="search-result" href="' + href + '">' +
        (docLabel ? '<span class="search-doc-tag">' + docLabel + "</span>" : "") +
        '<div class="search-title">' + titleHtml + "</div>" +
        snippet +
        "</a>"
      );
    }).join("");
    container.innerHTML = html;
    container.classList.add("open");
  }

  document.addEventListener("DOMContentLoaded", function () {
    var input = document.getElementById("siteSearch");
    var container = document.getElementById("searchResults");
    if (!input || !container) return;
    var currentPage = location.pathname.split("/").pop() || "index.html";

    var lastQuery = "";
    input.addEventListener("focus", function () { loadIndex(); });
    input.addEventListener("input", function () {
      var q = input.value;
      lastQuery = q;
      if (!q.trim()) {
        container.classList.remove("open");
        container.innerHTML = "";
        return;
      }
      loadIndex().then(function () {
        render(search(q), container, currentPage);
      });
    });

    container.addEventListener("click", function (ev) {
      var link = ev.target.closest(".search-result");
      if (link) {
        var href = link.getAttribute("href") || "";
        var hashIdx = href.indexOf("#");
        var page = hashIdx === -1 ? href : href.slice(0, hashIdx);
        var anchor = hashIdx === -1 ? "" : href.slice(hashIdx + 1);
        var terms = lastQuery.trim() ? [lastQuery.trim()] : [];
        if (typeof window.ntwClearReturnTrail === "function") { window.ntwClearReturnTrail(); }
        if (page === currentPage && typeof window.ntwGoToAnchor === "function") {
          ev.preventDefault();
          window.ntwGoToAnchor(anchor, { highlight: terms });
        } else {
          // Full page load to the other document: hand the matched term to it
          // via sessionStorage so it can flash-highlight once it's loaded.
          storeHighlightForNextLoad(terms);
        }
      }
      container.classList.remove("open");
      input.value = "";
      document.body.classList.remove("nav-open");
    });

    document.addEventListener("click", function (ev) {
      if (!container.contains(ev.target) && ev.target !== input) {
        container.classList.remove("open");
      }
    });

    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        container.classList.remove("open");
        input.blur();
      }
    });
  });
})();
