(function () {
  var menu = document.querySelector(".menu-btn");
  var nav = document.getElementById("nav-links");
  if (menu && nav) {
    menu.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      menu.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        nav.classList.remove("open");
        menu.setAttribute("aria-expanded", "false");
      });
    });
  }

  document.querySelectorAll("[data-switch]").forEach(function (group) {
    var tabs = group.querySelectorAll("[data-tab]");
    var panels = group.querySelectorAll("[data-panel]");
    function show(id) {
      tabs.forEach(function (tab) {
        var on = tab.getAttribute("data-tab") === id;
        tab.classList.toggle("is-on", on);
        tab.setAttribute("aria-selected", on ? "true" : "false");
      });
      panels.forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-panel") !== id;
      });
      if (group.id === "cycle") {
        var fill = document.getElementById("cycle-fill");
        var n = parseInt(id.replace("s", ""), 10);
        if (fill && n) fill.style.width = (n / 6 * 100) + "%";
      }
    }
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        show(tab.getAttribute("data-tab"));
      });
    });
  });

  document.querySelectorAll("[data-jump]").forEach(function (button) {
    button.addEventListener("click", function () {
      var select = button.getAttribute("data-select");
      var target = document.getElementById(button.getAttribute("data-jump"));
      if (select) {
        var tab = document.querySelector('#words [data-tab="' + select + '"]');
        if (tab) tab.click();
      }
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  document.querySelectorAll("[data-carousel]").forEach(function (carousel) {
    var slides = carousel.querySelectorAll(".cslide");
    var count = carousel.querySelector("[data-count]");
    var index = 0;
    function go(next) {
      index = (next + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        slide.classList.toggle("is-on", i === index);
      });
      if (count) count.textContent = String(index + 1);
    }
    carousel.querySelector("[data-prev]").addEventListener("click", function () { go(index - 1); });
    carousel.querySelector("[data-next]").addEventListener("click", function () { go(index + 1); });
  });

  document.querySelectorAll("[data-slider]").forEach(function (slider) {
    var figures = slider.querySelectorAll("figure");
    var dots = slider.querySelector("[data-dots]");
    var index = 0;
    function go(next) {
      index = (next + figures.length) % figures.length;
      figures.forEach(function (figure, i) {
        figure.classList.toggle("is-on", i === index);
      });
      dots.querySelectorAll("button").forEach(function (dot, i) {
        dot.classList.toggle("is-on", i === index);
        dot.setAttribute("aria-current", i === index ? "true" : "false");
      });
    }
    figures.forEach(function (_, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("aria-label", "Picture " + (i + 1));
      if (i === 0) dot.classList.add("is-on");
      dot.addEventListener("click", function () { go(i); });
      dots.appendChild(dot);
    });
    slider.querySelector("[data-prev]").addEventListener("click", function () { go(index - 1); });
    slider.querySelector("[data-next]").addEventListener("click", function () { go(index + 1); });
  });
})();
