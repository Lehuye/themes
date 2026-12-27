/* jeminw 文档站轻量交互：移动端导航开关 + 本页目录滚动高亮（无依赖） */
(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    /* ---------- 移动端导航 ---------- */
    var toggle = document.getElementById("docNavToggle");
    var nav = document.getElementById("docHeaderNav");
    if (toggle && nav) {
      toggle.addEventListener("click", function () {
        var open = nav.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute("aria-label", open ? "收起导航菜单" : "展开导航菜单");
      });
      nav.addEventListener("click", function (e) {
        if (e.target.closest("a")) {
          nav.classList.remove("is-open");
          toggle.setAttribute("aria-expanded", "false");
        }
      });
    }

    /* ---------- 本页目录 scrollspy ---------- */
    var tocLinks = Array.prototype.slice.call(
      document.querySelectorAll(".doc-toc__body a[href^='#']")
    );
    if (!tocLinks.length || !("IntersectionObserver" in window)) return;

    var linkByHash = {};
    tocLinks.forEach(function (a) {
      linkByHash[a.getAttribute("href").slice(1)] = a;
    });

    var headings = tocLinks
      .map(function (a) {
        return document.getElementById(a.getAttribute("href").slice(1));
      })
      .filter(Boolean);

    var active = null;
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var id = entry.target.id;
          if (active && linkByHash[active]) {
            linkByHash[active].classList.remove("is-active");
          }
          var link = linkByHash[id];
          if (link) {
            link.classList.add("is-active");
            active = id;
          }
        });
      },
      { rootMargin: "-84px 0px -70% 0px", threshold: 0 }
    );

    headings.forEach(function (h) {
      observer.observe(h);
    });
  });
})();
