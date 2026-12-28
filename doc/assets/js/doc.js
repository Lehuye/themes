/* jeminw 文档站轻量交互：导航状态持久化、移动端导航、本页目录滚动高亮（无依赖） */
(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    /* ---------- 顶部移动端导航 ---------- */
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

    /* ---------- 左侧章节导航状态持久化 ---------- */
    var NAV_STORAGE_KEY = "jdoc:docs-nav:state:v1";
    var navState = {
      openChapters: null, // null 表示首次访问；数组表示用户已显式设置过展开状态
      openSections: null, // H2 → H3 手风琴状态，键为章节路径 + 锚点
      mobileOpen: false,
      activeHref: ""
    };

    function loadNavState() {
      try {
        var raw = window.localStorage.getItem(NAV_STORAGE_KEY);
        if (!raw) return;
        var parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return;
        if (Array.isArray(parsed.openChapters)) {
          navState.openChapters = parsed.openChapters.filter(function (key) {
            return typeof key === "string" && key;
          });
        }
        if (Array.isArray(parsed.openSections)) {
          navState.openSections = parsed.openSections.filter(function (key) {
            return typeof key === "string" && key;
          });
        }
        navState.mobileOpen = Boolean(parsed.mobileOpen);
        navState.activeHref = typeof parsed.activeHref === "string" ? parsed.activeHref : "";
      } catch (error) {
        /* localStorage 不可用时静默降级为当前页默认状态 */
      }
    }

    function saveNavState() {
      try {
        window.localStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(navState));
      } catch (error) {
        /* 隐私模式或存储已满时不影响阅读 */
      }
    }

    function normalizeHref(href) {
      try {
        var url = new URL(href, window.location.href);
        return url.pathname + url.search + url.hash;
      } catch (error) {
        return href;
      }
    }

    function decodeHash(hash) {
      var value = (hash || "").replace(/^#/, "");
      try {
        return decodeURIComponent(value);
      } catch (error) {
        return value;
      }
    }

    function localHashFromHref(href) {
      try {
        var url = new URL(href, window.location.href);
        return url.pathname === window.location.pathname ? decodeHash(url.hash) : "";
      } catch (error) {
        return "";
      }
    }

    function rememberActive(href) {
      if (!href) return;
      navState.activeHref = normalizeHref(href);
      saveNavState();
    }

    loadNavState();

    var sidebar = document.querySelector("[data-doc-sidebar]");
    var sidebarToggle = document.querySelector("[data-doc-sidebar-toggle]");
    var mobileNavQuery = window.matchMedia("(max-width: 960px)");
    var navItems = Array.prototype.slice.call(document.querySelectorAll(".doc-nav__item"));
    var navToggles = Array.prototype.slice.call(
      document.querySelectorAll("[data-doc-nav-toggle]")
    );
    var sectionItems = [];

    function sectionKey(item) {
      var link = item.querySelector(
        ":scope > .doc-nav__section-row > a, :scope > a"
      );
      return link ? normalizeHref(link.getAttribute("href")) : "";
    }

    function setSectionOpen(item, open) {
      if (!item) return;
      item.classList.toggle("is-open", open);
      var button = item.querySelector("[data-doc-nav-section-toggle]");
      if (button) {
        button.setAttribute("aria-expanded", open ? "true" : "false");
      }
    }

    function persistOpenSections() {
      navState.openSections = sectionItems
        .filter(function (item) {
          return item.classList.contains("is-open");
        })
        .map(sectionKey)
        .filter(Boolean);
      saveNavState();
    }

    function sectionLinkHash(link) {
      return localHashFromHref(link.getAttribute("href") || "");
    }

    function findSectionByHash(hash) {
      if (!hash) return null;
      for (var i = 0; i < sectionItems.length; i += 1) {
        var item = sectionItems[i];
        var h2Link = item.querySelector(
          ":scope > .doc-nav__section-row > a, :scope > a"
        );
        if (h2Link && sectionLinkHash(h2Link) === hash) return item;
        var h3Links = item.querySelectorAll(".doc-nav__section-sub > li > a");
        for (var j = 0; j < h3Links.length; j += 1) {
          if (sectionLinkHash(h3Links[j]) === hash) return item;
        }
      }
      return null;
    }

    function enhanceSectionToc() {
      var topItems = document.querySelectorAll(
        ".doc-nav__sub-toc nav > ul > li"
      );
      Array.prototype.slice.call(topItems).forEach(function (item, index) {
        var link = item.querySelector(":scope > a");
        var childList = item.querySelector(":scope > ul");
        if (!link) return;

        item.classList.add("doc-nav__section");
        if (!childList) return;

        childList.classList.add("doc-nav__section-sub");
        var row = document.createElement("div");
        row.className = "doc-nav__section-row";
        item.insertBefore(row, link);
        row.appendChild(link);

        var button = document.createElement("button");
        button.type = "button";
        button.className = "doc-nav__section-toggle";
        button.setAttribute("data-doc-nav-section-toggle", "");
        button.setAttribute("aria-expanded", "false");
        var listId = childList.id || "doc-nav-h3-" + index;
        childList.id = listId;
        button.setAttribute("aria-controls", listId);
        button.setAttribute(
          "aria-label",
          "展开或收起「" + link.textContent.trim() + "」的三级标题"
        );
        button.innerHTML =
          '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>';
        row.appendChild(button);

        button.addEventListener("click", function () {
          var open = item.classList.toggle("is-open");
          button.setAttribute("aria-expanded", open ? "true" : "false");
          persistOpenSections();
        });

        sectionItems.push(item);
      });
    }

    function numberTocList(list, chapterNumber) {
      if (!list || !chapterNumber) return;
      var counters = [0, 0, 0];

      function numberList(ul, depth) {
        Array.prototype.slice.call(ul.children).forEach(function (item) {
          if (item.tagName !== "LI") return;

          var link =
            item.querySelector(":scope > a") ||
            item.querySelector(":scope > .doc-nav__section-row > a");
          if (link) {
            counters[depth] += 1;
            for (var i = depth + 1; i < counters.length; i += 1) {
              counters[i] = 0;
            }

            var parts = [chapterNumber];
            for (var j = 0; j <= depth; j += 1) {
              parts.push(counters[j]);
            }
            var number = parts.join(".");
            var numberSpan = link.querySelector(":scope > .doc-toc-num");
            if (!numberSpan) {
              numberSpan = document.createElement("span");
              numberSpan.className = "doc-toc-num";
              link.insertBefore(numberSpan, link.firstChild);
            }
            numberSpan.textContent = number;
            var titleText = link.textContent.replace(/^\s*\d+(?:\.\d+)*\s*/, "").trim();
            link.setAttribute("title", titleText || link.textContent.trim());
          }

          var childList = item.querySelector(":scope > ul");
          if (childList) numberList(childList, depth + 1);
        });
      }

      numberList(list, 0);
    }

    function numberAllTocLinks() {
      var article = document.querySelector(".doc-layout__article");
      var chapterNumber = parseInt(article && article.getAttribute("data-chapter"), 10);
      var rightTocList = document.querySelector(".doc-toc__body nav > ul");
      numberTocList(rightTocList, chapterNumber);

      Array.prototype.slice
        .call(document.querySelectorAll(".doc-nav__item[data-chapter]"))
        .forEach(function (item) {
          var chapter = parseInt(item.getAttribute("data-chapter"), 10);
          var leftTocList = item.querySelector(".doc-nav__sub-toc nav > ul");
          numberTocList(leftTocList, chapter);
        });
    }

    function restoreSectionState() {
      if (Array.isArray(navState.openSections)) {
        sectionItems.forEach(function (item) {
          setSectionOpen(item, navState.openSections.indexOf(sectionKey(item)) !== -1);
        });
        return;
      }

      var activeHash = decodeHash(window.location.hash);
      var target = findSectionByHash(activeHash);
      if (!target) {
        var currentChapter = document.querySelector(".doc-nav__item.is-current");
        if (currentChapter) {
          target = currentChapter.querySelector(".doc-nav__section");
        }
      }
      if (target) setSectionOpen(target, true);
    }

    function chapterKey(item) {
      return item.getAttribute("data-doc-nav-item") || "";
    }

    function setChapterOpen(item, open) {
      if (!item) return;
      item.classList.toggle("is-open", open);
      var button = item.querySelector("[data-doc-nav-toggle]");
      if (button) {
        button.setAttribute("aria-expanded", open ? "true" : "false");
      }
    }

    function persistOpenChapters() {
      navState.openChapters = navItems
        .filter(function (item) {
          return item.classList.contains("is-open");
        })
        .map(chapterKey)
        .filter(Boolean);
      saveNavState();
    }

    function restoreChapterState() {
      var currentChapter = document.querySelector(".doc-nav__item.is-current");
      navItems.forEach(function (item) {
        setChapterOpen(item, item === currentChapter);
      });
      persistOpenChapters();
    }

    function syncSidebarToggle() {
      if (!sidebar || !sidebarToggle) return;
      var isMobile = mobileNavQuery.matches;
      sidebarToggle.disabled = !isMobile;
      if (isMobile) {
        sidebarToggle.setAttribute(
          "aria-expanded",
          sidebar.classList.contains("is-open") ? "true" : "false"
        );
      } else {
        sidebarToggle.setAttribute("aria-expanded", "true");
      }
    }

    function highlightActiveHash(hash) {
      if (!hash) return;
      var activeId = decodeHash(hash);
      var activeSection = findSectionByHash(activeId);
      if (activeSection) setSectionOpen(activeSection, true);

      Array.prototype.slice
        .call(document.querySelectorAll(".doc-nav__sub-toc a[href]"))
        .forEach(function (link) {
          var href = link.getAttribute("href") || "";
          var isActive = localHashFromHref(href) === activeId;
          link.classList.toggle("is-active", isActive);
          if (isActive && activeSection) {
            setSectionOpen(activeSection, true);
          }
        });
      persistOpenSections();
    }

    enhanceSectionToc();
    numberAllTocLinks();
    restoreSectionState();
    restoreChapterState();

    if (sidebar && sidebarToggle) {
      if (mobileNavQuery.matches && navState.mobileOpen) {
        sidebar.classList.add("is-open");
      }

      sidebarToggle.addEventListener("click", function () {
        if (!mobileNavQuery.matches) return;
        var isOpen = sidebar.classList.toggle("is-open");
        sidebarToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
        navState.mobileOpen = isOpen;
        saveNavState();
      });

      sidebar.querySelector(".doc-sidebar__body").addEventListener("click", function (event) {
        var link = event.target.closest("a");
        if (!link) return;

        var item = link.closest(".doc-nav__item");
        if (item) {
          navItems.forEach(function (other) {
            setChapterOpen(other, other === item);
          });
          persistOpenChapters();
        }

        var section = link.closest(".doc-nav__section");
        if (section) {
          setSectionOpen(section, true);
          persistOpenSections();
        }

        rememberActive(link.getAttribute("href"));

        if (mobileNavQuery.matches) {
          sidebar.classList.remove("is-open");
          sidebarToggle.setAttribute("aria-expanded", "false");
          navState.mobileOpen = false;
          saveNavState();
        }
      });

      if (mobileNavQuery.addEventListener) {
        mobileNavQuery.addEventListener("change", syncSidebarToggle);
      } else if (mobileNavQuery.addListener) {
        mobileNavQuery.addListener(syncSidebarToggle);
      }
      syncSidebarToggle();
    }

    navToggles.forEach(function (button) {
      button.addEventListener("click", function () {
        var item = button.closest(".doc-nav__item");
        if (!item) return;
        var shouldOpen = !item.classList.contains("is-open");
        navItems.forEach(function (other) {
          setChapterOpen(other, other === item && shouldOpen);
        });
        persistOpenChapters();
      });
    });

    if (window.location.hash) {
      highlightActiveHash(window.location.hash);
      rememberActive(window.location.pathname + window.location.hash);
    } else if (navState.activeHref && navState.activeHref.indexOf("#") !== -1) {
      var savedHash = navState.activeHref.slice(navState.activeHref.indexOf("#"));
      if (navState.activeHref.indexOf(window.location.pathname) === 0) {
        highlightActiveHash(savedHash);
      }
    }

    window.addEventListener("hashchange", function () {
      var hash = window.location.hash;
      highlightActiveHash(hash);
      rememberActive(window.location.pathname + hash);
    });

    /* ---------- 本页目录 + 左侧 H2 scrollspy ---------- */
    var tocLinks = Array.prototype.slice.call(
      document.querySelectorAll(".doc-toc__body a[href^='#']")
    );
    var leftH2Links = Array.prototype.slice.call(
      document.querySelectorAll(
        ".doc-nav__sub-toc nav > ul > li > a, .doc-nav__section-row > a, .doc-nav__section-sub > li > a"
      )
    );

    var rightLinkByHash = {};
    tocLinks.forEach(function (a) {
      rightLinkByHash[a.getAttribute("href").slice(1)] = a;
    });

    var leftLinkByHash = {};
    leftH2Links.forEach(function (a) {
      var id = localHashFromHref(a.getAttribute("href"));
      if (id) leftLinkByHash[id] = a;
    });

    var headingToLeft = {};
    var currentH2Id = "";
    var currentH3Id = "";
    Array.prototype.slice
      .call(document.querySelectorAll(".doc-content h2, .doc-content h3, .doc-content h4"))
      .forEach(function (heading) {
        if (heading.tagName === "H2") {
          currentH2Id = heading.id;
          currentH3Id = "";
          headingToLeft[heading.id] = heading.id;
        } else if (heading.tagName === "H3") {
          currentH3Id = heading.id;
          headingToLeft[heading.id] = heading.id;
        } else if (heading.tagName === "H4") {
          headingToLeft[heading.id] = currentH3Id || currentH2Id;
        }
      });

    function renderActiveHeading(id) {
      Object.keys(rightLinkByHash).forEach(function (hash) {
        rightLinkByHash[hash].classList.toggle("is-active", hash === id);
      });

      var leftId = headingToLeft[id] || id;
      Object.keys(leftLinkByHash).forEach(function (hash) {
        leftLinkByHash[hash].classList.toggle("is-active", hash === leftId);
      });
    }

    if (!tocLinks.length) {
      if (window.location.hash) {
        renderActiveHeading(window.location.hash.slice(1));
      }
      return;
    }

    var headings = tocLinks
      .map(function (a) {
        return document.getElementById(a.getAttribute("href").slice(1));
      })
      .filter(Boolean);

    var active = null;

    function updateActiveHeadingByScroll() {
      if (!headings.length) return;

      var activationOffset = 120;
      var currentId = headings[0].id;

      for (var i = 0; i < headings.length; i += 1) {
        if (headings[i].getBoundingClientRect().top <= activationOffset) {
          currentId = headings[i].id;
        } else {
          break;
        }
      }

      var atPageBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 8;
      if (atPageBottom) {
        currentId = headings[headings.length - 1].id;
      }

      if (currentId !== active) {
        active = currentId;
        renderActiveHeading(active);
      }
    }

    window.addEventListener("scroll", updateActiveHeadingByScroll, { passive: true });
    window.addEventListener("resize", updateActiveHeadingByScroll);
    window.addEventListener("load", updateActiveHeadingByScroll);
    window.requestAnimationFrame(updateActiveHeadingByScroll);
    setTimeout(updateActiveHeadingByScroll, 300);
  });
})();
