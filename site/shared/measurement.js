// First-party measurement adapter. Kept provider-neutral and safe without a counter ID.
(function () {
  'use strict';

  var body = document.body;
  var context = {
    page_slug: body.dataset.rknPage || 'unknown',
    section: body.dataset.rknSection || 'unknown',
    format: body.dataset.rknFormat || 'none',
    content_type: body.dataset.rknContentType || 'none'
  };
  var queue = window.rknAnalyticsQueue = window.rknAnalyticsQueue || [];
  var counterMeta = document.querySelector('meta[name="rkn:yandex-counter"]');
  var counterId = counterMeta && /^\d+$/.test(counterMeta.content) ? Number(counterMeta.content) : null;
  document.documentElement.dataset.rknMeasurement = 'ready';

  window.rknTrack = function (eventName, parameters) {
    if (!/^[a-z][a-z0-9_]{1,63}$/.test(eventName)) return;
    var eventData = Object.assign({}, context, sanitize(parameters || {}));
    queue.push({ event: eventName, parameters: eventData, timestamp: Date.now() });
    window.dispatchEvent(new CustomEvent('rkn:analytics', {
      detail: { event: eventName, parameters: eventData }
    }));

    if (counterId && typeof window.ym === 'function') {
      window.ym(counterId, 'reachGoal', eventName, eventData);
    }
  };

  document.addEventListener('click', function (event) {
    var target = event.target.closest('[data-rkn-event]');
    if (!target) return;
    window.rknTrack(target.dataset.rknEvent, {
      placement: target.dataset.rknPlacement,
      target_id: target.dataset.rknTarget,
      channel: target.dataset.rknChannel
    });
  });

  if (counterId) loadYandexMetrika(counterId);

  window.rknTrack('content_view', {});
  var query = new URLSearchParams(window.location.search);
  if (query.get('utm_medium') === 'share') {
    window.rknTrack('share_referral_view', {
      channel: safeIdentifier(query.get('utm_source'))
    });
  }

  function sanitize(input) {
    var output = {};
    Object.keys(input).slice(0, 16).forEach(function (key) {
      if (!/^[a-z][a-z0-9_]{0,31}$/.test(key)) return;
      var value = input[key];
      if (value == null || value === '') return;
      if (typeof value === 'number' || typeof value === 'boolean') output[key] = value;
      else output[key] = safeIdentifier(String(value));
    });
    return output;
  }

  function safeIdentifier(value) {
    if (!value) return 'unknown';
    return String(value).toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 80);
  }

  function loadYandexMetrika(id) {
    window.ym = window.ym || function () {
      (window.ym.a = window.ym.a || []).push(arguments);
    };
    window.ym.l = Date.now();
    window.ym(id, 'init', {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: false
    });
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.appendChild(script);
  }
})();
