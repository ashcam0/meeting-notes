(function () {
  'use strict';

  // 1. Light / Dark Mode Toggle
  var themeToggle = document.getElementById('theme-toggle');
  var themeLabel = document.getElementById('theme-toggle-label');

  function getCurrentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) {
      try {
        localStorage.setItem('theme', theme);
      } catch (e) {}
    }
    if (themeToggle) {
      var isDark = theme === 'dark';
      themeToggle.setAttribute('aria-pressed', String(isDark));
      themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      if (themeLabel) {
        themeLabel.textContent = isDark ? 'Light' : 'Dark';
      }
    }
  }

  applyTheme(getCurrentTheme(), false);

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
    });
  }

  if (window.matchMedia) {
    var mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    var onSystemChange = function (event) {
      try {
        if (!localStorage.getItem('theme')) {
          applyTheme(event.matches ? 'dark' : 'light', false);
        }
      } catch (e) {}
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', onSystemChange);
    }
  }

  // 2. Copy Link Buttons
  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.pointerEvents = 'none';
        document.body.appendChild(textarea);
        textarea.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (ok) resolve();
        else reject(new Error('Copy command failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  var copyButtons = document.querySelectorAll('[data-copy-link]');
  copyButtons.forEach(function (btn) {
    var resetTimer = null;
    btn.addEventListener('click', function () {
      var url = window.location.href;
      var label = btn.querySelector('.copy-link-label');
      copyTextToClipboard(url)
        .then(function () {
          btn.classList.add('is-copied');
          if (label) label.textContent = 'Copied!';
          if (resetTimer) clearTimeout(resetTimer);
          resetTimer = setTimeout(function () {
            btn.classList.remove('is-copied');
            if (label) label.textContent = 'Copy link';
          }, 2000);
        })
        .catch(function () {
          if (label) label.textContent = 'Copy failed';
          if (resetTimer) clearTimeout(resetTimer);
          resetTimer = setTimeout(function () {
            if (label) label.textContent = 'Copy link';
          }, 2000);
        });
    });
  });

  // 3. Table of Contents + Scroll Spy
  var article = document.getElementById('note-content');
  var sidebar = document.getElementById('toc-sidebar');
  var sidebarList = document.getElementById('toc-sidebar-list');
  var mobileToc = document.getElementById('toc-mobile');
  var mobileList = document.getElementById('toc-mobile-list');

  if (article && sidebarList && mobileList) {
    var headings = Array.prototype.slice.call(article.querySelectorAll('h2, h3'));

    if (headings.length > 0) {
      var usedIds = {};
      headings.forEach(function (heading, index) {
        var id = heading.id;
        if (!id) {
          id = (heading.textContent || 'section-' + index)
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-') || 'section-' + index;
        }
        var uniqueId = id;
        var suffix = 2;
        while (usedIds[uniqueId]) {
          uniqueId = id + '-' + suffix;
          suffix += 1;
        }
        usedIds[uniqueId] = true;
        heading.id = uniqueId;
      });

      var sidebarLinksById = {};

      function createTocItem(heading, isMobile) {
        var li = document.createElement('li');
        var level = heading.tagName.toLowerCase();
        li.className = 'toc-item toc-item--' + level;

        var link = document.createElement('a');
        link.className = 'toc-link';
        link.href = '#' + heading.id;
        link.textContent = heading.textContent.trim();

        if (isMobile && mobileToc) {
          link.addEventListener('click', function () {
            mobileToc.open = false;
          });
        } else {
          sidebarLinksById[heading.id] = link;
        }

        li.appendChild(link);
        return li;
      }

      var sidebarFrag = document.createDocumentFragment();
      var mobileFrag = document.createDocumentFragment();

      headings.forEach(function (heading) {
        sidebarFrag.appendChild(createTocItem(heading, false));
        mobileFrag.appendChild(createTocItem(heading, true));
      });

      sidebarList.appendChild(sidebarFrag);
      mobileList.appendChild(mobileFrag);

      if (sidebar) sidebar.hidden = false;
      if (mobileToc) mobileToc.hidden = false;

      var activeId = null;

      var sidebarScroll = sidebar ? sidebar.querySelector('.toc-sidebar-inner') : null;

      function setActiveHeading(id) {
        if (!id || id === activeId) return;
        if (activeId && sidebarLinksById[activeId]) {
          sidebarLinksById[activeId].classList.remove('is-active');
        }
        activeId = id;
        var activeLink = sidebarLinksById[id];
        if (activeLink) {
          activeLink.classList.add('is-active');
          if (sidebarScroll && sidebarScroll.scrollHeight > sidebarScroll.clientHeight) {
            var linkTop = activeLink.offsetTop;
            var linkBottom = linkTop + activeLink.offsetHeight;
            if (linkTop < sidebarScroll.scrollTop + 24) {
              sidebarScroll.scrollTop = Math.max(0, linkTop - 24);
            } else if (linkBottom > sidebarScroll.scrollTop + sidebarScroll.clientHeight - 24) {
              sidebarScroll.scrollTop = linkBottom - sidebarScroll.clientHeight + 24;
            }
          }
        }
      }

      function updateActiveOnScroll() {
        var offset = 110;
        var current = headings[0];
        for (var i = 0; i < headings.length; i++) {
          if (headings[i].getBoundingClientRect().top <= offset) {
            current = headings[i];
          } else {
            break;
          }
        }
        if (current) {
          setActiveHeading(current.id);
        }
      }

      var ticking = false;
      window.addEventListener(
        'scroll',
        function () {
          if (!ticking) {
            window.requestAnimationFrame(function () {
              updateActiveOnScroll();
              ticking = false;
            });
            ticking = true;
          }
        },
        { passive: true }
      );

      updateActiveOnScroll();
    }
  }
})();
