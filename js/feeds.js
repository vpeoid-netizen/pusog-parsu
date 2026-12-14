(function () {
  var LANES = {
    puso: ["scholarship", "tes", "tulong", "student", "learner", "graduate", "teacher", "lept", "licensure", "incentive", "career", "employ", "extension", "community", "farmer", "cooperative", "blood", "well-being", "guidance", "scholar", "livelihood", "trainee", "health"],
    kusog: ["accredit", "aaccup", "iso 9001", "surveillance", "prime-hrm", "prime hrm", "audit", "quality", "copc", "compliance", "certification", "procurement", "commission on audit", "civil service", "human resource", "level iii", "level iv", "re-accredited"],
    isog: ["wuri", "international", "germany", "partnership", "memorandum", "deed", "land", "lifelong", "micro-credential", "riser", "resilience", "disaster", "climate", "global", "taiwan", "nursing", "innovation", "digital", "continuity", "conference"],
    results: ["award", "recognition", "topnotcher", "champion", "medal", "scuaa", "ranked", "congratulat", "plaque", "bronze", "passer", "funding", "receives", "incentive", "level iii", "level iv", "showcase"]
  };

  function plain(value) {
    return Array.from(value || "").map(function (ch) {
      var c = ch.codePointAt(0);
      if (c >= 0x1D400 && c <= 0x1D419) return String.fromCharCode(65 + c - 0x1D400);
      if (c >= 0x1D41A && c <= 0x1D433) return String.fromCharCode(97 + c - 0x1D41A);
      if (c >= 0x1D7CE && c <= 0x1D7D7) return String.fromCharCode(48 + c - 0x1D7CE);
      if (c >= 0x1D5D4 && c <= 0x1D5ED) return String.fromCharCode(65 + c - 0x1D5D4);
      if (c >= 0x1D5EE && c <= 0x1D607) return String.fromCharCode(97 + c - 0x1D5EE);
      if (c >= 0x1D7EC && c <= 0x1D7F5) return String.fromCharCode(48 + c - 0x1D7EC);
      return ch;
    }).join("").replace(/\s+/g, " ").trim();
  }

  function score(text, words) {
    var n = 0;
    words.forEach(function (word) {
      if (text.indexOf(word) !== -1) n += 1;
    });
    return n;
  }

  function unique(articles) {
    var seen = {};
    return articles.filter(function (article) {
      var key = plain(article.title).toLowerCase();
      if (!key || seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  function assign(articles) {
    articles = unique(articles);
    var buckets = { puso: [], kusog: [], isog: [], results: [] };
    var rows = articles.map(function (article) {
      var blob = plain(article.title + " " + article.summary).toLowerCase();
      var scores = {};
      Object.keys(LANES).forEach(function (key) {
        scores[key] = score(blob, LANES[key]);
      });
      return { article: article, scores: scores };
    });
    rows.forEach(function (row) {
      var best = "";
      var bestN = 0;
      Object.keys(row.scores).forEach(function (key) {
        if (row.scores[key] > bestN) {
          bestN = row.scores[key];
          best = key;
        }
      });
      if (best && buckets[best].length < 10) buckets[best].push(row.article);
    });
    Object.keys(buckets).forEach(function (key) {
      rows.forEach(function (row) {
        if (buckets[key].length >= 10) return;
        if (row.scores[key] > 0 && buckets[key].indexOf(row.article) === -1) buckets[key].push(row.article);
      });
    });
    Object.keys(buckets).forEach(function (key) {
      articles.forEach(function (article) {
        if (buckets[key].length >= 10) return;
        if (buckets[key].indexOf(article) === -1) buckets[key].push(article);
      });
    });
    return buckets;
  }

  function endpoint() {
    if (location.protocol === "file:") return "http://127.0.0.1:8765/api/news";
    return "/api/news";
  }

  function slide(article) {
    var node = document.createElement("article");
    node.className = "live-slide";
    var copy = document.createElement("div");
    copy.className = "live-copy";
    var when = document.createElement("time");
    when.textContent = article.date || "";
    var title = document.createElement("h3");
    title.textContent = plain(article.title);
    var text = document.createElement("p");
    text.textContent = plain(article.summary);
    var link = document.createElement("a");
    link.href = article.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Read the report";
    copy.appendChild(when);
    copy.appendChild(title);
    copy.appendChild(text);
    copy.appendChild(link);
    if (article.image) {
      var img = document.createElement("img");
      var base = location.protocol === "file:" ? "http://127.0.0.1:8765" : "";
      img.src = base + "/api/image?u=" + encodeURIComponent(article.image);
      img.alt = "";
      node.appendChild(img);
    }
    node.appendChild(copy);
    return node;
  }

  function mount(host, items) {
    host.innerHTML = "";
    var view = document.createElement("div");
    view.className = "live-view";
    items.forEach(function (item, index) {
      var node = slide(item);
      if (index === 0) node.classList.add("is-on");
      view.appendChild(node);
    });
    var prev = document.createElement("button");
    prev.className = "slide-btn prev";
    prev.type = "button";
    prev.setAttribute("aria-label", "Previous report");
    prev.textContent = "\u2039";
    var next = document.createElement("button");
    next.className = "slide-btn next";
    next.type = "button";
    next.setAttribute("aria-label", "Next report");
    next.textContent = "\u203A";
    var count = document.createElement("p");
    count.className = "live-count";
    var slides = view.querySelectorAll(".live-slide");
    var index = 0;
    var timer = 0;
    function show(nextIndex) {
      index = (nextIndex + slides.length) % slides.length;
      slides.forEach(function (node, i) {
        node.classList.toggle("is-on", i === index);
      });
      count.textContent = (index + 1) + " / " + slides.length;
    }
    function arm() {
      window.clearInterval(timer);
      timer = window.setInterval(function () { show(index + 1); }, 6500);
    }
    prev.addEventListener("click", function () { show(index - 1); arm(); });
    next.addEventListener("click", function () { show(index + 1); arm(); });
    host.addEventListener("mouseenter", function () { window.clearInterval(timer); });
    host.addEventListener("mouseleave", arm);
    show(0);
    arm();
    host.appendChild(view);
    host.appendChild(prev);
    host.appendChild(next);
    host.appendChild(count);
  }

  function render(payload) {
    var buckets = assign(payload.articles || []);
    document.querySelectorAll("[data-live]").forEach(function (host) {
      var key = host.getAttribute("data-live");
      var items = (buckets[key] || []).slice(0, 10);
      if (!items.length) {
        host.innerHTML = "<p class='live-status'>No reports are available for this section yet.</p>";
        return;
      }
      mount(host, items);
    });
  }

  function fail(message) {
    document.querySelectorAll("[data-live]").forEach(function (host) {
      if (!host.querySelector(".live-slide")) {
        host.innerHTML = "<p class='live-status'>" + message + "</p>";
      }
    });
  }

  function load() {
    document.querySelectorAll("[data-live]").forEach(function (host) {
      if (!host.querySelector(".live-slide")) {
        host.innerHTML = "<p class='live-status'>Loading the latest University reports...</p>";
      }
    });
    fetch(endpoint(), { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("status");
        return response.json();
      })
      .then(function (payload) {
        try { localStorage.setItem("pusog-news", JSON.stringify(payload)); } catch (err) {}
        render(payload);
      })
      .catch(function () {
        return fetch("news-cache.json", { cache: "no-store" })
          .then(function (response) {
            if (!response.ok) throw new Error("cache");
            return response.json();
          })
          .then(function (payload) {
            if (payload && payload.articles) render(payload);
            else throw new Error("cache");
          })
          .catch(function () {
            var cached = null;
            try { cached = JSON.parse(localStorage.getItem("pusog-news") || "null"); } catch (err) {}
            if (cached && cached.articles) render(cached);
            else fail("The University reports could not be loaded. Refresh the page.");
          });
      });
  }

  load();
  window.setInterval(load, 10 * 60 * 1000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) load();
  });
})();
