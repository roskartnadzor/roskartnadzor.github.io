/* Shared shell behavior. Built pages already contain their header, footer and related cards. */
(function () {
  'use strict';

  var scriptSrc = document.currentScript && document.currentScript.src;
  var toRoot = '.';
  if (scriptSrc) {
    var sharedDir = scriptSrc.substring(0, scriptSrc.lastIndexOf('/'));
    toRoot = sharedDir.replace(/\/shared$/, '');
  }

  // The public build is static: never fetch configuration or connections, and never replace its shell.
  if (document.body.dataset.rknShell === 'built') {
    bindShare();
    return;
  }

  // Source-tree fallback when docs/ is served over HTTP before build-site.mjs renders the shell.
  // Direct file:// preview cannot load the shared JSON registry and is intentionally unsupported.
  if (window.location.protocol === 'file:') {
    console.warn('Роскартнадзор: для предпросмотра запустите локальный HTTP-сервер вместо file://.');
    bindShare();
    return;
  }
  loadJson(toRoot + '/shared/sections.json')
    .then(function (registry) {
      var sections = normalizeSections(registry);
      var context = detectContext(sections);
      renderHeader(sections, context);
      renderFooter(context, '');
      if (!context.cardSlug || context.isSuspended) return;
      return Promise.all([
        loadJson(toRoot + '/' + context.cardSlug + '/data.json'),
        import(toRoot + '/shared/recommendations.js')
      ]).then(function (loaded) {
        var current = loaded[0];
        var recommendations = loaded[1];
        return loadSourceCards(current).then(function (cards) {
          var next = recommendations.selectRecommendation(current, cards.filter(Boolean));
          if (!next) return;
          return fetch(toRoot + '/' + next.slug + '/index.html').then(function (response) {
            if (!response.ok) throw new Error('recommendation page unavailable');
            return response.text();
          }).then(function (html) {
            renderFooter(context, recommendations.renderRecommendation(next, toRoot, {
              theme: recommendations.articleTheme(html),
              sectionColor: sections[next.section].color
            }));
          });
        });
      });
    })
    .catch(function () {
      // Keep authored HTML intact when opened through file:// or when fallback data is unavailable.
      bindShare();
    });

  function loadJson(url) {
    return fetch(url).then(function (response) {
      if (!response.ok) throw new Error('resource unavailable');
      return response.json();
    });
  }

  function loadSourceCards(current) {
    // The curated homepage includes every published card (enforced by the build).
    // Read only its slugs; each card's data.json remains authoritative for status.
    return fetch(toRoot + '/index.html').then(function (response) {
      if (!response.ok) throw new Error('source catalogue unavailable');
      return response.text();
    }).then(function (html) {
      var homepage = new DOMParser().parseFromString(html, 'text/html');
      return Array.from(homepage.querySelectorAll('[data-rkn-slug]')).map(function (node) {
        return node.getAttribute('data-rkn-slug');
      });
    }).catch(function () {
      return [];
    }).then(function (slugs) {
      var candidates = Array.from(new Set(slugs.concat(current.related || [])));
      return Promise.all(candidates.filter(function (slug) {
        return /^[a-z0-9-]+\/[a-z0-9-]+$/.test(slug) && slug !== current.slug;
      }).map(function (slug) {
        return loadJson(toRoot + '/' + slug + '/data.json').catch(function () { return null; });
      }));
    });
  }

  function normalizeSections(registry) {
    var output = {};
    var items = registry && Array.isArray(registry.sections) ? registry.sections : [];
    items.forEach(function (section) {
      if (!section || !section.slug || !section.name || !section.color) return;
      output[section.slug] = section;
    });
    return output;
  }

  function detectContext(sections) {
    var path = window.location.pathname;
    var sectionSlug = document.body.dataset.rknSection || null;
    if (!sectionSlug) {
      Object.keys(sections).some(function (slug) {
        if (path.indexOf('/' + slug + '/') === -1) return false;
        sectionSlug = slug;
        return true;
      });
    }

    var cardSlug = null;
    if (sectionSlug) {
      var afterSection = path.split('/' + sectionSlug + '/')[1];
      var parts = afterSection ? afterSection.split('/').filter(function (part) {
        return part && part !== 'index.html';
      }) : [];
      if (parts.length) cardSlug = sectionSlug + '/' + parts[0];
    }

    return {
      sectionSlug: sectionSlug,
      cardSlug: document.body.dataset.rknPage && document.body.dataset.rknPage.indexOf('/') > 0
        ? document.body.dataset.rknPage
        : cardSlug,
      isHomepage: !sectionSlug,
      isSuspended: document.body.dataset.rknStatus === 'suspended'
    };
  }

  function renderHeader(sections, context) {
    var headerEl = document.getElementById('rkn-header');
    if (!headerEl) return;
    var section = context.isSuspended ? null : sections[context.sectionSlug];
    var sectionTagHtml = '';
    if (section && !context.isHomepage) {
      if (context.cardSlug) {
        sectionTagHtml = '<a href="' + toRoot + '/' + escapeAttr(section.slug) + pageSuffix() + '" class="rkn-section-tag" style="color:' + escapeAttr(section.color) + ';border-color:' + escapeAttr(section.color) + '33">' + escapeHtml(section.name) + '</a>';
      } else {
        sectionTagHtml = '<span class="rkn-section-tag" style="color:' + escapeAttr(section.color) + ';border-color:' + escapeAttr(section.color) + '33;cursor:default">' + escapeHtml(section.name) + '</span>';
      }
    }
    var logoStyle = section ? ' style="color:' + escapeAttr(section.color) + '"' : '';
    headerEl.innerHTML = '<header class="rkn-header" role="banner"><nav class="rkn-header-inner" aria-label="Основная навигация"><a href="' + toRoot + pageSuffix() + '" class="rkn-logo" aria-label="Роскартнадзор — на главную">рос<span' + logoStyle + '>карт</span>надзор</a>' + sectionTagHtml + '</nav></header>';
  }

  function renderFooter(context, relatedHtml) {
    var footerEl = document.getElementById('rkn-footer');
    if (!footerEl || document.body.hasAttribute('data-rkn-no-footer')) return;

    var shareHtml = '';
    if (!context.isSuspended && document.body.dataset.rknShare !== 'off') {
      var telegram = buildTrackedUrl('telegram');
      var vk = buildTrackedUrl('vk');
      var copy = buildTrackedUrl('copy_link');
      shareHtml = '<div class="rkn-share-block"><div class="rkn-share-heading" id="rkn-share-label">Поделиться</div><div class="rkn-share" role="group" aria-labelledby="rkn-share-label"><a class="rkn-share-btn" id="rkn-share-tg" href="https://t.me/share/url?url=' + encodeURIComponent(telegram) + '" target="_blank" rel="noopener noreferrer" aria-label="Поделиться в Telegram">Telegram</a><a class="rkn-share-btn" id="rkn-share-vk" href="https://vk.com/share.php?url=' + encodeURIComponent(vk) + '" target="_blank" rel="noopener noreferrer" aria-label="Поделиться во ВКонтакте">ВКонтакте</a><button class="rkn-share-btn" id="rkn-copy-link" type="button" data-rkn-copy-url="' + escapeAttr(copy) + '" aria-label="Копировать ссылку на страницу" hidden>Копировать ссылку</button></div></div>';
    }

    footerEl.innerHTML = '<footer class="rkn-footer" role="contentinfo"><div class="rkn-footer-inner">' + relatedHtml + shareHtml + '<div class="rkn-subscribe"><a class="rkn-subscribe-btn" href="https://t.me/rosmemsnadzor" target="_blank" rel="noopener noreferrer" aria-label="Подписаться на Telegram-канал Роскартнадзор" data-rkn-event="telegram_cta_click" data-rkn-placement="footer_subscribe" data-rkn-target="telegram_channel">Подписаться на канал в Telegram</a></div><nav class="rkn-footer-links" aria-label="Ссылки в подвале"><a href="' + toRoot + pageSuffix() + '">Главная</a><a href="' + toRoot + '/editorial-standards' + pageSuffix() + '">Редакционные стандарты</a><a href="' + toRoot + '/corrections' + pageSuffix() + '" data-rkn-event="correction_channel_open" data-rkn-placement="footer" data-rkn-target="corrections">Сообщить об ошибке или нарушении</a></nav></div></footer>';
    bindShare();
  }

  function bindShare() {
    var telegramButton = document.getElementById('rkn-share-tg');
    var vkButton = document.getElementById('rkn-share-vk');
    var copyButton = document.getElementById('rkn-copy-link');

    bindExternalShare(telegramButton, 'telegram', function () {
      return 'https://t.me/share/url?url=' + encodeURIComponent(buildTrackedUrl('telegram')) + '&text=' + encodeURIComponent(document.title);
    });
    bindExternalShare(vkButton, 'vk', function () {
      return 'https://vk.com/share.php?url=' + encodeURIComponent(buildTrackedUrl('vk')) + '&title=' + encodeURIComponent(document.title);
    });

    if (copyButton && copyButton.dataset.rknShareBound !== 'true') {
      copyButton.hidden = false;
      copyButton.dataset.rknShareBound = 'true';
      copyButton.addEventListener('click', function () {
        var value = copyButton.dataset.rknCopyUrl || buildTrackedUrl('copy_link');
        track('share_intent', { channel: 'copy_link', placement: 'footer_share' });
        copyText(value).then(function () {
          track('share_copy_success', { channel: 'copy_link', placement: 'footer_share' });
          showToast('Ссылка скопирована');
        }).catch(function () {
          showToast('Не удалось скопировать ссылку');
        });
      });
    }
  }

  function bindExternalShare(button, channel, buildUrl) {
    if (!button || button.dataset.rknShareBound === 'true') return;
    button.dataset.rknShareBound = 'true';
    button.addEventListener('click', function (event) {
      event.preventDefault();
      track('share_intent', { channel: channel, placement: 'footer_share' });
      openExternal(buildUrl());
    });
  }

  function copyText(value) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(value);
    }
    return new Promise(function (resolve, reject) {
      var textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      var copied = false;
      try {
        copied = document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
      if (copied) resolve();
      else reject(new Error('copy failed'));
    });
  }

  function buildTrackedUrl(source) {
    var canonical = document.querySelector('link[rel="canonical"]');
    var cleanBase = canonical && canonical.href
      ? canonical.href
      : window.location.origin + window.location.pathname;
    var url = new URL(cleanBase, window.location.origin);
    var pageId = document.body.dataset.rknPage || 'homepage';
    url.search = '';
    url.hash = '';
    url.searchParams.set('utm_source', source);
    url.searchParams.set('utm_medium', 'share');
    url.searchParams.set('utm_campaign', 'platform_share');
    url.searchParams.set('utm_content', pageId);
    return url.toString();
  }

  function track(eventName, parameters) {
    if (typeof window.rknTrack === 'function') window.rknTrack(eventName, parameters);
  }

  function openExternal(url) {
    var opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (opened) opened.opener = null;
  }

  function showToast(message) {
    var existing = document.querySelector('.rkn-toast');
    if (existing) existing.remove();
    var toast = document.createElement('div');
    toast.className = 'rkn-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(function () { toast.classList.add('visible'); });
    setTimeout(function () {
      toast.classList.remove('visible');
      setTimeout(function () { toast.remove(); }, 300);
    }, 2000);
  }

  function pageSuffix() {
    return '/';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/'/g, '&#39;');
  }
})();
