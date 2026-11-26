(function () {
  'use strict';

  var root = document.getElementById('blind-dial-preview');
  if (!root) return;

  var labels = {
    cyber: 'Киберсемья',
    roulette: 'Фрод-рулетка',
    daisy: 'Daisy',
    cut: 'Разрыв Билайна'
  };
  var objectTargets = {
    cyber: 'call-cyberfamily',
    roulette: 'call-fraud-roulette',
    daisy: 'call-daisy',
    cut: 'call-interrupt'
  };
  var history = [];
  var openedObjects = Object.create(null);
  var sceneRecords = Object.create(null);
  var phase = 'intro';
  var currentButton = null;
  var syncMotion = function () {};

  var fallback = root.querySelector('[data-bd-fallback]');
  var module = root.querySelector('[data-bd-module]');
  var intro = root.querySelector('[data-bd-intro]');
  var start = root.querySelector('[data-bd-start]');
  var grid = root.querySelector('[data-bd-grid]');
  var fieldset = root.querySelector('[data-bd-fieldset]');
  var question = root.querySelector('[data-bd-question]');
  var choiceStatus = root.querySelector('[data-bd-choice-status]');
  var sceneStatus = root.querySelector('[data-bd-scene-status]');
  var empty = root.querySelector('[data-bd-empty]');
  var final = root.querySelector('[data-bd-final]');
  var finalTitle = root.querySelector('#bd-final-title');
  var scenes = Array.prototype.slice.call(root.querySelectorAll('[data-bd-scene]'));
  var numberButtons = Array.prototype.slice.call(root.querySelectorAll('[data-bd-case]'));
  var nextButtons = Array.prototype.slice.call(root.querySelectorAll('[data-bd-next]'));
  var left = root.querySelector('[data-bd-left]');
  var live = root.querySelector('[data-bd-live]');
  var post = root.querySelector('[data-bd-post]');
  var postLive = root.querySelector('[data-bd-post-live]');
  var moneyHeld = root.querySelector('[data-bd-money-held]');
  var reader = root.querySelector('[data-bd-reader]');
  var readerIncoming = root.querySelector('[data-bd-reader-incoming]');
  var hangUp = root.querySelector('[data-bd-hang-up]');
  var readerEnded = root.querySelector('[data-bd-reader-ended]');

  function track(eventName, placement, targetId) {
    try {
      if (typeof window.rknTrack === 'function') {
        window.rknTrack(eventName, { placement: placement, target_id: targetId });
      }
    } catch (error) {
      // Reading and controls must remain usable when measurement fails.
    }
  }

  function trackObject(targetId) {
    if (openedObjects[targetId]) return;
    openedObjects[targetId] = true;
    track('object_open', 'call_simulator', targetId);
  }

  function trackControl(placement, targetId) {
    track('interactive_control', placement, targetId);
  }

  function failOpen(error) {
    var restoreReadingFocus = root.hasAttribute('data-enhanced') &&
      root.contains(document.activeElement);
    if (fallback) fallback.hidden = false;
    if (module) module.hidden = true;
    root.removeAttribute('data-enhanced');
    syncMotion();
    if (restoreReadingFocus && fallback) {
      var heading = fallback.querySelector('h2');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus();
      }
    }
    if (window.console && typeof window.console.error === 'function') {
      window.console.error('Плохая смена мошенника: доступна полная текстовая версия.', error);
    }
  }

  function safe(handler) {
    return function (event) {
      try {
        handler.call(this, event);
      } catch (error) {
        failOpen(error);
      }
    };
  }

  function updateProgress() {
    var remaining = numberButtons.length - history.length;
    left.textContent = String(history.length);
    choiceStatus.textContent = 'Открыто эпизодов: ' + history.length +
      '. Остальные разделы доступны без звонков.';
    return remaining;
  }

  function hideStageContent() {
    empty.hidden = true;
    final.hidden = true;
    scenes.forEach(function (scene) {
      scene.hidden = true;
      scene.inert = true;
      scene.setAttribute('aria-hidden', 'true');
      scene.querySelectorAll('details').forEach(function (detail) { detail.open = false; });
    });
  }

  function focusContent(element, bringIntoView) {
    element.focus({ preventScroll: true });
    if (!bringIntoView) return;
    var rect = element.getBoundingClientRect();
    if (rect.top < 72 || rect.bottom > window.innerHeight) {
      element.scrollIntoView({ block: 'start' });
    }
  }

  function setUsedButtonExpanded(button, expanded) {
    var id = button.getAttribute('data-bd-case');
    var action = expanded ? 'Свернуть эпизод.' : 'Открыть повторно.';
    button.setAttribute('aria-expanded', String(expanded));
    button.setAttribute('aria-label', sceneRecords[id].number + '. ' + labels[id] +
      '. Уже набран. Неполный номер. ' + action);
  }

  function collapseExpandedButtons() {
    numberButtons.forEach(function (button) {
      if (button.getAttribute('aria-expanded') === 'true') setUsedButtonExpanded(button, false);
    });
  }

  function setupCallMotion() {
    var phone = readerIncoming.querySelector('.bd-phone-visual');
    if (!phone || !window.IntersectionObserver || !window.matchMedia) return;
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var startVisible = false;
    var choicesVisible = false;
    var phoneVisible = false;
    var motionChoiceCount = -1;

    syncMotion = function () {
      var enabled = root.hasAttribute('data-enhanced') && !document.hidden && !reducedMotion.matches;
      if (motionChoiceCount !== history.length) {
        var restartScan = fieldset.hasAttribute('data-bd-pulse');
        fieldset.removeAttribute('data-bd-pulse');
        var order = 0;
        numberButtons.forEach(function (button) {
          if (!button.classList.contains('is-used') && !button.disabled) {
            button.style.setProperty('--bd-scan-delay', (order * 1.05) + 's');
            order += 1;
          } else {
            button.style.removeProperty('--bd-scan-delay');
          }
        });
        // Commit the old scan's removal once per new choice before restarting it.
        if (restartScan) void fieldset.offsetWidth;
        motionChoiceCount = history.length;
      }
      start.toggleAttribute('data-bd-start-pulse', enabled && startVisible && phase === 'intro');
      fieldset.toggleAttribute('data-bd-pulse', enabled && choicesVisible &&
        (phase === 'choice' || phase === 'scene') && history.length < numberButtons.length);
      readerIncoming.toggleAttribute('data-bd-ringing', enabled && phoneVisible && !readerIncoming.hidden);
    };

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var visible = entry.isIntersecting && entry.intersectionRatio >= .25;
        if (entry.target === start) startVisible = visible;
        if (entry.target === fieldset) choicesVisible = visible;
        if (entry.target === phone) phoneVisible = visible;
      });
      syncMotion();
    }, { threshold: [0, .25] });
    observer.observe(start);
    observer.observe(fieldset);
    observer.observe(phone);
    document.addEventListener('visibilitychange', syncMotion);
    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', syncMotion);
    else reducedMotion.addListener(syncMotion);
    syncMotion();
  }

  function openScene(button, bringIntoView) {
    if (phase === 'intro') return;
    if (phase === 'scene' && currentButton === button) {
      leaveScene(false);
      return;
    }
    var id = button.getAttribute('data-bd-case');
    var record = sceneRecords[id];
    if (!record) throw new Error('Неизвестный эпизод: ' + id);
    var isNew = history.indexOf(id) === -1;
    if (isNew) {
      history.push(id);
      button.classList.add('is-used');
      record.buttonNote.textContent = labels[id];
    }
    phase = 'scene';
    syncMotion();
    currentButton = button;
    var remaining = updateProgress();
    question.textContent = remaining ? 'Куда он позвонит дальше?' : 'Какой звонок повторить?';
    collapseExpandedButtons();
    hideStageContent();
    setUsedButtonExpanded(button, true);
    grid.classList.remove('is-final');
    grid.classList.add('is-scene-open');
    record.next.textContent = remaining ? 'Следующий звонок' : 'Закончить смену';
    sceneStatus.textContent = isNew
      ? 'Открыто эпизодов: ' + history.length + '.'
      : 'Повторный просмотр. Открыто эпизодов: ' + history.length + '.';
    record.scene.hidden = false;
    record.scene.inert = false;
    record.scene.removeAttribute('aria-hidden');
    live.textContent = '';
    focusContent(record.heading, bringIntoView);
    trackObject(objectTargets[id]);
  }

  function leaveScene(showFinal) {
    if (phase !== 'scene' || !currentButton) return;
    var previousButton = currentButton;
    currentButton = null;
    collapseExpandedButtons();
    hideStageContent();
    grid.classList.remove('is-scene-open');
    sceneStatus.textContent = '';
    var allOpened = history.length === numberButtons.length;
    phase = allOpened ? 'calls-final' : 'choice';
    syncMotion();
    grid.classList.toggle('is-final', allOpened);
    final.hidden = !allOpened;
    empty.hidden = allOpened;
    question.textContent = allOpened ? 'Какой звонок повторить?' : 'Куда он позвонит дальше?';
    live.textContent = allOpened
      ? 'Открыты все четыре эпизода. Их можно просмотреть повторно.'
      : 'Выбор номера снова доступен. ' + choiceStatus.textContent;

    if (showFinal && allOpened) {
      focusContent(finalTitle, true);
    } else {
      focusContent(previousButton, true);
    }
    trackControl('call_simulator', allOpened ? 'calls-result' : 'calls-back-to-numbers');
  }

  function nextCall() {
    if (phase !== 'scene' || !currentButton) return;
    var currentIndex = numberButtons.indexOf(currentButton);
    for (var offset = 1; offset <= numberButtons.length; offset += 1) {
      var nextButton = numberButtons[(currentIndex + offset) % numberButtons.length];
      if (history.indexOf(nextButton.getAttribute('data-bd-case')) === -1) {
        trackControl('call_simulator', 'calls-next');
        openScene(nextButton, true);
        return;
      }
    }
    leaveScene(true);
  }

  try {
    if (!fallback || !module || !intro || !start || !grid || !fieldset || !question ||
        !choiceStatus || !sceneStatus || !empty || !final || !finalTitle || !left ||
        !live || !post || !postLive || !moneyHeld || !reader || !readerIncoming ||
        !hangUp || !readerEnded ||
        scenes.length !== 4 || numberButtons.length !== 4 || nextButtons.length !== 4) {
      throw new Error('Неполная разметка интерактива.');
    }

    numberButtons.forEach(function (button) {
      var id = button.getAttribute('data-bd-case');
      var scene = scenes.filter(function (entry) { return entry.getAttribute('data-bd-scene') === id; })[0];
      if (!labels[id] || !scene || sceneRecords[id]) throw new Error('Некорректное соответствие номера и эпизода: ' + id);
      var record = {
        scene: scene,
        number: button.querySelector('strong').textContent.trim(),
        heading: scene.querySelector('h2'),
        next: scene.querySelector('[data-bd-next]'),
        buttonNote: button.querySelector('small')
      };
      if (!record.heading || !record.next || !record.buttonNote ||
          button.getAttribute('aria-controls') !== scene.id) {
        throw new Error('Неполный эпизод: ' + id);
      }
      record.heading.tabIndex = -1;
      sceneRecords[id] = record;
    });
    hideStageContent();
    finalTitle.tabIndex = -1;
    question.tabIndex = -1;
    readerEnded.tabIndex = -1;
    readerEnded.inert = true;
    readerEnded.setAttribute('aria-hidden', 'true');

    start.addEventListener('click', safe(function () {
      if (phase !== 'intro') return;
      phase = 'choice';
      intro.hidden = true;
      grid.hidden = false;
      empty.hidden = false;
      syncMotion();
      updateProgress();
      focusContent(question, true);
      trackControl('call_simulator', 'calls-start');
    }));
    numberButtons.forEach(function (button) {
      button.addEventListener('click', safe(function (event) { openScene(button, event.detail === 0); }));
    });
    nextButtons.forEach(function (button) {
      button.addEventListener('click', safe(nextCall));
    });
    module.addEventListener('keydown', safe(function (event) {
      if (event.key === 'Escape' && phase === 'scene') {
        event.preventDefault();
        leaveScene(false);
      }
    }));
    hangUp.addEventListener('click', safe(function () {
      if (readerIncoming.hidden) return;
      readerIncoming.hidden = true;
      syncMotion();
      readerIncoming.inert = true;
      readerIncoming.setAttribute('aria-hidden', 'true');
      readerEnded.hidden = false;
      readerEnded.inert = false;
      readerEnded.removeAttribute('aria-hidden');
      postLive.textContent = 'Вы положили трубку.';
      focusContent(readerEnded, true);
      trackControl('reader_demo', 'reader-hang-up-demo');
    }));

    // Only the optional call exercise changes stages. Reading never depends on its progress.
    [post, moneyHeld, reader].forEach(function (section) { section.hidden = false; });
    updateProgress();
    fallback.hidden = true;
    module.hidden = false;
    root.setAttribute('data-enhanced', 'true');
    // Motion is optional: a decoration failure must never hide the interactive article.
    try { setupCallMotion(); } catch (error) {
      start.removeAttribute('data-bd-start-pulse');
      fieldset.removeAttribute('data-bd-pulse');
      readerIncoming.removeAttribute('data-bd-ringing');
      syncMotion = function () {};
    }
  } catch (error) {
    failOpen(error);
  }
}());
