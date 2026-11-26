    (() => {
      'use strict';
      const desktopQuery = window.matchMedia('(min-width: 1180px) and (min-height: 700px) and (hover: hover) and (pointer: fine)');
      const assets = {
        'find-01-note': {
          src: 'assets/items/01-note.webp',
          canvas: [1536, 1024],
          crop: [335, 16, 906, 991],
          mobile: '90%',
          clip: 'polygon(0% 100%, 34% 10%, 58% 0%, 64% 18%, 67% 18%, 91% 17%, 100% 48%)',
          alt: 'Бумажный самолётик из клетчатого тетрадного листа'
        },
        'find-02-questionnaire': {
          src: 'assets/items/02-questionnaire.webp',
          canvas: [1448, 1086],
          crop: [359, 45, 783, 953],
          mobile: '68%'
        },
        'find-03-diary': {
          src: 'assets/items/03-diary.webp',
          canvas: [1536, 1024],
          crop: [324, 13, 970, 998],
          mobile: '66%'
        },
        'find-04-reader-form': {
          src: 'assets/items/04-reader-form.webp',
          canvas: [1537, 1023],
          crop: [198, 35, 1194, 893],
          mobile: '88%'
        },
        'find-05-eraser': {
          src: 'assets/items/05-eraser.webp',
          canvas: [800, 478],
          crop: [0, 0, 800, 478],
          mobile: '88%',
          photo: true
        },
        'find-06-correction-fluid': {
          src: 'assets/items/06-correction.webp',
          canvas: [1323, 1189],
          crop: [291, 143, 785, 854],
          mobile: '56%'
        },
        'find-07-elastic': {
          src: 'assets/items/07-elastic.webp',
          canvas: [1672, 941],
          crop: [44, 134, 1588, 613],
          mobile: '94%',
          alt: 'Длинная зелёная резинка для прыжков, сложенная вытянутой петлёй'
        },
        'find-08-pogs': {
          src: 'assets/items/08-caps.webp',
          canvas: [1254, 1254],
          crop: [103, 261, 1073, 798],
          mobile: '76%'
        },
        'find-09-tamagotchi': {
          src: 'assets/items/09-tamagotchi.webp',
          canvas: [1536, 1024],
          crop: [62, 16, 1435, 997],
          mobile: '86%'
        },
        'find-10-usb': {
          src: 'assets/items/10-usb.webp',
          canvas: [2032, 774],
          crop: [47, 102, 1911, 631],
          mobile: '92%'
        },
        'find-11-mp3': {
          src: 'assets/items/11-mp3.webp',
          canvas: [1536, 1024],
          crop: [25, 102, 1493, 818],
          mobile: '94%'
        },
        'find-12-infrared': {
          src: 'assets/items/12-infrared.webp',
          canvas: [1263, 1245],
          crop: [113, 20, 1097, 1208],
          mobile: '68%'
        }
      };

      const wall = document.getElementById('v8-wall');
      const main = document.getElementById('v8-main');
      const story = document.getElementById('v8-story');
      const storyNumber = document.getElementById('v8-story-number');
      const storyTitle = document.getElementById('v8-story-title');
      const storyCopy = document.getElementById('v8-story-copy');
      const storyContent = story && story.querySelector('.v8-story-content');
      const storyClose = document.getElementById('v8-story-close');
      const packButton = document.getElementById('v8-pack');
      const bagDesktop = document.getElementById('v8-bag-desktop');
      const bagMobile = document.getElementById('v8-bag-mobile');
      const bagCountDesktop = document.getElementById('v8-bag-count-desktop');
      const bagCountMobile = document.getElementById('v8-bag-count-mobile');
      const bagHint = document.getElementById('v8-bag-hint');
      const dialog = document.getElementById('v8-dialog');
      const dialogTitle = document.getElementById('v8-dialog-title');
      const dialogList = document.getElementById('v8-dialog-list');
      const dialogEmpty = document.getElementById('v8-dialog-empty');
      const dialogClose = document.getElementById('v8-dialog-close');
      const resetButton = document.getElementById('v8-reset');
      const live = document.getElementById('v8-live');
      const storyLive = document.getElementById('v8-story-live');
      const dialogLive = document.getElementById('v8-dialog-live');
      const allStories = document.getElementById('all-stories');
      const records = new Map();
      const packed = new Set();
      const opened = new Set();
      let currentId = null;
      let pinned = false;
      let storyIsModal = false;
      let closeTimer = 0;
      let lastTrigger = null;
      let bagReturn = null;
      let bagActive = false;
      let suppressFocusPreview = false;

      function track(eventName, parameters) {
        try {
          if (typeof window.rknTrack === 'function') window.rknTrack(eventName, parameters || {});
        } catch (error) {
          // Measurement must never interrupt reading or change the selected items.
        }
      }

      function trackControl(targetId, objectId) {
        const parameters = {
          target_id: targetId,
          item_count: packed.size,
          has_items: packed.size > 0
        };
        if (objectId) parameters.object_id = objectId;
        track('interactive_control', parameters);
      }

      function announce(message) {
        const activeLive = dialog.open ? dialogLive : (story.open ? storyLive : live);
        [live, storyLive, dialogLive].forEach((region) => {
          region.textContent = region === activeLive ? message : '';
        });
      }

      function withoutFocusPreview(action) {
        const wasSuppressed = suppressFocusPreview;
        suppressFocusPreview = true;
        try {
          action();
        } finally {
          suppressFocusPreview = wasSuppressed;
        }
      }

      function focusElement(element, preventScroll = false) {
        if (element && element.isConnected) {
          withoutFocusPreview(() => element.focus({ preventScroll: preventScroll }));
        }
      }

      function itemFor(id) {
        return records.has(id) ? wall.querySelector('[data-id="' + id + '"]') : null;
      }

      function clearScheduledClose() {
        if (closeTimer) window.clearTimeout(closeTimer);
        closeTimer = 0;
      }

      function scheduleClose() {
        clearScheduledClose();
        closeTimer = window.setTimeout(() => {
          const shell = main.querySelector('.v8-shell');
          const active = document.activeElement;
          if (!pinned && !story.contains(active) && !wall.contains(active) &&
              !(shell && shell.matches(':hover'))) closeStory(false);
        }, 300);
      }

      function syncStoryItems() {
        wall.querySelectorAll('.v8-item').forEach((item) => {
          const active = story.open && item.dataset.id === currentId;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-expanded', String(active));
        });
      }

      function syncStoryActions() {
        if (!currentId) return;
        packButton.disabled = false;
        packButton.textContent = packed.has(currentId) ? 'Убрать из портфеля' : 'Положить в портфель';
      }

      function showStory(id, intentional, trigger) {
        const record = records.get(id);
        if (!record || dialog.open) return;
        clearScheduledClose();
        const previousActiveElement = document.activeElement;
        const changedStory = currentId !== id;
        const previousScrollTop = storyContent.scrollTop;
        const modal = !desktopQuery.matches;
        const changingMode = story.open && storyIsModal !== modal;
        currentId = id;
        pinned = Boolean(intentional);
        lastTrigger = trigger || itemFor(id);
        storyNumber.textContent = record.number;
        storyTitle.textContent = record.title;
        storyCopy.replaceChildren(...record.paragraphNodes.map((node) => node.cloneNode(true)));
        main.classList.add('is-story-open');
        main.classList.toggle('is-story-pinned', pinned);
        syncStoryActions();

        if (modal) story.setAttribute('aria-modal', 'true');
        else story.removeAttribute('aria-modal');
        if (story.open && storyIsModal !== modal) {
          withoutFocusPreview(() => story.close());
        }
        storyIsModal = modal;
        if (!story.open) {
          if (modal) {
            story.showModal();
          } else {
            story.show();
          }
        }
        syncStoryItems();
        if (intentional) {
          storyTitle.focus();
          if (!opened.has(id)) {
            opened.add(id);
            track('object_open', { target_id: id });
          }
        } else {
          // Native show() runs its own focusing steps, even for a non-modal preview.
          // Restore the actual trigger after those steps without opening it again.
          if (previousActiveElement === document.body || previousActiveElement === document.documentElement) {
            const focused = document.activeElement;
            if (story.contains(focused) && typeof focused.blur === 'function') focused.blur();
          } else {
            focusElement(previousActiveElement, true);
          }
        }
        if (changedStory) storyContent.scrollTop = 0;
        else if (changingMode) storyContent.scrollTop = previousScrollTop;
      }

      function clearStoryState() {
        currentId = null;
        pinned = false;
        storyIsModal = false;
        main.classList.remove('is-story-open', 'is-story-pinned');
        story.removeAttribute('aria-modal');
        storyLive.textContent = '';
        syncStoryItems();
      }

      function closeStory(restoreFocus) {
        clearScheduledClose();
        const focusTarget = lastTrigger;
        const shouldRestore = restoreFocus && (pinned || story.contains(document.activeElement));
        const returnTo = bagReturn;
        bagReturn = null;
        clearStoryState();
        withoutFocusPreview(() => {
          if (story.open) story.close();
          if (shouldRestore && returnTo) {
            openDialog();
            const previous = dialogList.querySelector('[data-action="view"][data-object-id="' + returnTo.id + '"]');
            (previous || dialogClose).focus({ preventScroll: true });
            dialog.scrollTop = returnTo.scroll;
            dialogList.scrollTop = returnTo.listScroll;
          } else if (shouldRestore) focusElement(focusTarget);
        });
        lastTrigger = null;
      }

      function syncPackedItem(id) {
        const item = itemFor(id);
        const record = records.get(id);
        if (!item || !record) return;
        item.classList.toggle('is-packed', packed.has(id));
        item.setAttribute('aria-label', record.title + '. Открыть историю' + (packed.has(id) ? '. В портфеле' : ''));
      }

      function syncBagCount() {
        bagCountDesktop.textContent = 'Выбрано: ' + packed.size;
        bagCountMobile.textContent = 'Открыть портфель · ' + packed.size;
        const label = 'Портфель. Открыть: выбрано ' + packed.size;
        bagDesktop.setAttribute('aria-label', label);
        bagMobile.setAttribute('aria-label', 'Открыть портфель · ' + packed.size + '. Открыть выбранные вещи');
      }

      function setPacked(id, value) {
        const record = records.get(id);
        if (!record || packed.has(id) === value) return;
        if (value) packed.add(id);
        else packed.delete(id);
        syncPackedItem(id);
        syncBagCount();
        syncStoryActions();
        renderDialog();
        announce(record.title + (value ? ' — в портфеле.' : ' — убрано из портфеля.'));
        trackControl(value ? 'bag-pack' : 'bag-unpack', id);
      }

      function visibleBagButton() {
        return desktopQuery.matches ? bagDesktop : bagMobile;
      }

      function openDialog() {
        clearScheduledClose();
        if (dialog.open) return;
        closeStory(false);
        renderDialog();
        bagActive = true;
        dialog.showModal();
        dialogClose.focus({ preventScroll: true });
        trackControl('bag-open');
      }

      function closeDialog(restoreFocus) {
        bagActive = false;
        dialogLive.textContent = '';
        withoutFocusPreview(() => {
          if (dialog.open) dialog.close();
          if (restoreFocus) focusElement(visibleBagButton());
        });
      }

      function renderDialog() {
        const active = document.activeElement;
        const wasInList = dialogList.contains(active);
        const oldIds = Array.from(dialogList.children).map((li) => li.dataset.id);
        const focusedId = wasInList ? active.dataset.objectId : null;
        const focusedAction = wasInList ? active.dataset.action : null;
        const oldIndex = oldIds.indexOf(focusedId);
        const ids = Array.from(packed);
        const fragment = document.createDocumentFragment();

        ids.forEach((id) => {
          const record = records.get(id);
          const li = document.createElement('li');
          li.dataset.id = id;
          const asset = assets[id];
          const [cropX, cropY, cropWidth, cropHeight] = asset.crop;
          const thumb = document.createElement('span');
          thumb.className = 'v8-dialog-item-thumb';
          if (asset.photo) thumb.classList.add('is-photo');
          thumb.setAttribute('aria-hidden', 'true');
          thumb.style.setProperty('--art-ratio', cropWidth + ' / ' + cropHeight);
          thumb.style.setProperty('--thumb-art-width', (Math.min(1, cropWidth / cropHeight) * 100).toFixed(3) + '%');
          thumb.style.setProperty('--img-width', (asset.canvas[0] / cropWidth * 100).toFixed(3) + '%');
          thumb.style.setProperty('--img-left', (-cropX / cropWidth * 100).toFixed(3) + '%');
          thumb.style.setProperty('--img-top', (-cropY / cropHeight * 100).toFixed(3) + '%');
          thumb.style.setProperty('--item-clip', asset.photo ?
            'polygon(0 48%, 9% 24%, 84% 0, 98% 9%, 100% 28%, 91% 66%, 8% 100%, 0 83%)' : (asset.clip || 'none'));
          const art = document.createElement('span');
          art.className = 'v8-dialog-item-art';
          const crop = document.createElement('span');
          crop.className = 'v8-crop';
          const image = document.createElement('img');
          image.src = asset.src;
          image.alt = '';
          image.width = asset.canvas[0];
          image.height = asset.canvas[1];
          image.draggable = false;
          image.decoding = 'async';
          crop.append(image);
          art.append(crop);
          thumb.append(art);
          const name = document.createElement('span');
          name.className = 'v8-dialog-item-name';
          name.textContent = record.title;
          const view = document.createElement('button');
          view.className = 'v8-list-action v8-list-view';
          view.type = 'button';
          view.textContent = 'Прочитать историю';
          view.setAttribute('aria-label', 'Прочитать историю «' + record.title + '»');
          view.dataset.objectId = id;
          view.dataset.action = 'view';
          view.addEventListener('click', safe(() => {
            bagReturn = { id, scroll: dialog.scrollTop, listScroll: dialogList.scrollTop };
            closeDialog(false);
            showStory(id, true, itemFor(id));
          }));
          const remove = document.createElement('button');
          remove.className = 'v8-list-action';
          remove.type = 'button';
          remove.textContent = 'Убрать';
          remove.setAttribute('aria-label', 'Убрать из портфеля: ' + record.title);
          remove.dataset.objectId = id;
          remove.dataset.action = 'remove';
          remove.addEventListener('click', safe(() => setPacked(id, false)));
          li.append(thumb, name, view, remove);
          fragment.append(li);
        });
        dialogList.replaceChildren(fragment);
        dialogTitle.textContent = packed.size ? 'Ваш портфель' : 'Портфель пока пуст';
        dialogEmpty.hidden = packed.size > 0;
        if (dialogEmpty.hidden) dialog.removeAttribute('aria-describedby');
        else dialog.setAttribute('aria-describedby', dialogEmpty.id);
        resetButton.hidden = packed.size === 0;

        if (dialog.open && wasInList) {
          const nextId = packed.has(focusedId) ? focusedId : ids[Math.min(Math.max(oldIndex, 0), ids.length - 1)];
          const next = nextId && dialogList.querySelector('[data-object-id="' + nextId + '"][data-action="' + focusedAction + '"]');
          focusElement(next || dialogClose);
        } else if (dialog.open && active === resetButton && resetButton.hidden) {
          focusElement(dialogClose);
        }
      }

      function resetBag() {
        if (!packed.size) return;
        const ids = Array.from(packed);
        packed.clear();
        ids.forEach(syncPackedItem);
        syncBagCount();
        syncStoryActions();
        renderDialog();
        announce('Портфель пуст. Все вещи разложены обратно.');
        trackControl('bag-reset');
      }

      function failOpen(error) {
        clearScheduledClose();
        bagActive = false;
        currentId = null;
        pinned = false;
        withoutFocusPreview(() => {
          if (dialog && dialog.open && typeof dialog.close === 'function') dialog.close();
          if (story && story.open && typeof story.close === 'function') story.close();
        });
        if (main) main.classList.remove('is-story-open', 'is-story-pinned');
        document.documentElement.classList.remove('js');
        document.documentElement.classList.add('no-js');
        if (window.console && typeof window.console.error === 'function') console.error('Бюро находок: доступна текстовая версия.', error);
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

      function bindItem(item, id) {
        item.addEventListener('pointerenter', safe(() => {
          clearScheduledClose();
          if (desktopQuery.matches && !pinned && !dialog.open) showStory(id, false, item);
        }));
        item.addEventListener('pointerleave', scheduleClose);
        item.addEventListener('focus', safe(() => {
          clearScheduledClose();
          if (!suppressFocusPreview && desktopQuery.matches && !pinned && !dialog.open) showStory(id, false, item);
        }));
        item.addEventListener('blur', scheduleClose);
        item.addEventListener('click', safe(() => showStory(id, true, item)));
        item.addEventListener('dragstart', safe((event) => {
          if (!desktopQuery.matches || !event.dataTransfer) {
            event.preventDefault();
            return;
          }
          event.dataTransfer.setData('text/plain', id);
          event.dataTransfer.effectAllowed = 'move';
          item.classList.add('is-dragging');
        }));
        item.addEventListener('dragend', () => {
          item.classList.remove('is-dragging');
          bagDesktop.classList.remove('is-drop-target');
          bagHint.textContent = 'Нажмите на портфель, чтобы посмотреть, что внутри';
        });
      }

      function bindBackdrop(surface, close) {
        let pressedOutside = false;
        function outside(event) {
          const rect = surface.getBoundingClientRect();
          return event.target === surface && (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom);
        }
        surface.addEventListener('pointerdown', (event) => { pressedOutside = outside(event); });
        surface.addEventListener('click', safe((event) => {
          if (pressedOutside && outside(event)) close(true);
          pressedOutside = false;
        }));
      }

      try {
        const required = [wall, main, story, storyNumber, storyTitle, storyCopy, storyContent, storyClose, packButton,
          bagDesktop, bagMobile, bagCountDesktop, bagCountMobile, bagHint, dialog, dialogTitle,
          dialogList, dialogEmpty, dialogClose, resetButton, live, storyLive, dialogLive, allStories];
        if (required.some((element) => !element)) throw new Error('Неполная разметка интерактива.');
        if (story.tagName !== 'DIALOG' || dialog.tagName !== 'DIALOG' ||
            typeof story.show !== 'function' || typeof story.showModal !== 'function' ||
            typeof dialog.showModal !== 'function') return;

        const sourceItems = Array.from(document.querySelectorAll('#v8-asset-manifest [data-id]'));
        if (sourceItems.length !== 12) throw new Error('Ожидалось 12 предметов.');
        const fragment = document.createDocumentFragment();
        sourceItems.forEach((sourceItem, index) => {
          const id = sourceItem.dataset.id;
          const article = document.getElementById(id);
          const sourceImage = sourceItem.querySelector('img');
          const asset = assets[id];
          if (!article || !sourceImage || !asset || records.has(id)) throw new Error('Некорректный предмет: ' + id);
          const heading = article.querySelector('h2');
          const number = article.querySelector('.lf-story-number');
          if (!heading || !number) throw new Error('Неполная история: ' + id);
          const record = {
            id: id,
            title: heading.textContent.trim(),
            number: number.textContent.trim(),
            paragraphNodes: Array.from(article.children)
              .filter((node) => node.tagName === 'P' && !node.classList.contains('lf-story-number'))
              .map((node) => node.cloneNode(true))
          };
          records.set(id, record);
          const item = document.createElement('button');
          item.className = 'v8-item';
          if (asset.photo) item.classList.add('is-photo');
          item.type = 'button';
          item.dataset.id = id;
          item.draggable = desktopQuery.matches;
          item.setAttribute('aria-label', record.title + '. Открыть историю');
          item.setAttribute('aria-controls', 'v8-story');
          item.setAttribute('aria-expanded', 'false');
          item.setAttribute('aria-haspopup', 'dialog');
          const [cropX, cropY, cropWidth, cropHeight] = asset.crop;
          item.style.setProperty('--art-ratio', cropWidth + ' / ' + cropHeight);
          item.style.setProperty('--mobile-art-width', asset.mobile);
          item.style.setProperty('--img-width', (asset.canvas[0] / cropWidth * 100).toFixed(3) + '%');
          item.style.setProperty('--img-left', (-cropX / cropWidth * 100).toFixed(3) + '%');
          item.style.setProperty('--img-top', (-cropY / cropHeight * 100).toFixed(3) + '%');
          item.style.setProperty('--item-clip', asset.clip || 'none');
          const art = document.createElement('span');
          art.className = 'v8-art';
          const crop = document.createElement('span');
          crop.className = 'v8-crop';
          const image = document.createElement('img');
          image.src = asset.src;
          image.alt = asset.alt || sourceImage.getAttribute('alt') || '';
          image.width = asset.canvas[0];
          image.height = asset.canvas[1];
          image.draggable = false;
          image.decoding = 'async';
          image.loading = index < 4 ? 'eager' : 'lazy';
          crop.append(image);
          art.append(crop);
          const label = document.createElement('span');
          label.className = 'v8-item-label';
          const itemIndex = document.createElement('span');
          itemIndex.className = 'v8-item-index';
          itemIndex.textContent = String(index + 1).padStart(2, '0');
          const itemName = document.createElement('span');
          itemName.className = 'v8-item-name';
          itemName.textContent = record.title;
          label.append(itemIndex, itemName);
          const packedMark = document.createElement('span');
          packedMark.className = 'v8-packed-mark';
          packedMark.setAttribute('aria-hidden', 'true');
          packedMark.textContent = '✓';
          item.append(art, label, packedMark);
          bindItem(item, id);
          fragment.append(item);
        });
        wall.replaceChildren(fragment);
        storyTitle.tabIndex = -1;
        story.addEventListener('pointerenter', clearScheduledClose);
        story.addEventListener('pointerleave', scheduleClose);
        story.addEventListener('focusin', clearScheduledClose);
        story.addEventListener('focusout', scheduleClose);
        main.querySelector('.v8-shell').addEventListener('pointerleave', scheduleClose);
        storyClose.addEventListener('click', safe(() => closeStory(true)));
        story.addEventListener('cancel', safe((event) => {
          event.preventDefault();
          closeStory(true);
        }));
        story.addEventListener('close', safe(() => {
          // A close event may arrive after a breakpoint change reopened this dialog.
          if (!story.open && currentId) closeStory(true);
        }));
        bindBackdrop(story, closeStory);
        packButton.addEventListener('click', safe(() => {
          if (currentId) setPacked(currentId, !packed.has(currentId));
        }));
        main.addEventListener('click', safe((event) => {
          if (!desktopQuery.matches || !pinned || dialog.open) return;
          if (event.target.closest('.v8-story, .v8-item, .v8-bag-desktop, .v8-bag-mobile')) return;
          closeStory(true);
        }));
        bagDesktop.addEventListener('click', safe(openDialog));
        bagMobile.addEventListener('click', safe(openDialog));
        dialogClose.addEventListener('click', safe(() => closeDialog(true)));
        dialog.addEventListener('cancel', safe((event) => {
          event.preventDefault();
          closeDialog(true);
        }));
        dialog.addEventListener('close', safe(() => {
          if (!dialog.open && bagActive) closeDialog(true);
        }));
        bindBackdrop(dialog, closeDialog);
        resetButton.addEventListener('click', safe(resetBag));
        bagDesktop.addEventListener('dragover', (event) => {
          if (!desktopQuery.matches) return;
          event.preventDefault();
          bagDesktop.classList.add('is-drop-target');
          bagHint.textContent = 'Отпустите, чтобы добавить';
        });
        bagDesktop.addEventListener('dragleave', () => {
          bagDesktop.classList.remove('is-drop-target');
          bagHint.textContent = 'Нажмите на портфель, чтобы посмотреть, что внутри';
        });
        bagDesktop.addEventListener('drop', safe((event) => {
          event.preventDefault();
          bagDesktop.classList.remove('is-drop-target');
          bagHint.textContent = 'Нажмите на портфель, чтобы посмотреть, что внутри';
          if (desktopQuery.matches && event.dataTransfer) setPacked(event.dataTransfer.getData('text/plain'), true);
        }));
        desktopQuery.addEventListener('change', safe(() => {
          clearScheduledClose();
          wall.querySelectorAll('.v8-item').forEach((item) => { item.draggable = desktopQuery.matches; });
          if (story.open) {
            const id = currentId;
            const wasPinned = pinned;
            const trigger = lastTrigger;
            const previousFocus = document.activeElement;
            const focusWasInside = story.contains(previousFocus);
            if (wasPinned) {
              showStory(id, true, trigger);
              // Preserve action focus across a modal/non-modal transition.
              if (focusWasInside && previousFocus.isConnected) focusElement(previousFocus, true);
            } else {
              closeStory(focusWasInside);
            }
          } else if (!dialog.open && (document.activeElement === bagDesktop || document.activeElement === bagMobile)) {
            focusElement(visibleBagButton());
          }
          syncBagCount();
        }));
        document.addEventListener('keydown', safe((event) => {
          // Non-modal dialog does not get a native cancel event in every browser.
          if (event.key === 'Escape' && story.open && !dialog.open) {
            event.preventDefault();
            closeStory(true);
          }
        }));
        syncBagCount();
        renderDialog();
        document.documentElement.classList.remove('no-js');
        document.documentElement.classList.add('js');
      } catch (error) {
        failOpen(error);
      }
    })();
