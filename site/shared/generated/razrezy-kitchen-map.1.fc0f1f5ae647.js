(function() {
  'use strict';

  document.body.classList.add('js-scrolly');

  const scrollHint = document.querySelector('.scroll-hint');
  const intro = document.querySelector('.intro');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const steps = document.querySelectorAll('.step[data-chapter][data-step]');
  const firstSteps = document.querySelectorAll('.step[data-step="0"]');
  const displayedSteps = new Map();
  const trackedMilestones = new Set();
  let activeStep = null;
  let framePending = false;

  if (scrollHint && intro) {
    scrollHint.addEventListener('click', () => {
      intro.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  }

  function syncActiveStep() {
    framePending = false;
    const center = window.innerHeight / 2;
    // On narrow screens the illustration precedes the first text card.
    for (const first of firstSteps) {
      const section = first.closest('.scroll-section').getBoundingClientRect();
      if (section.top < window.innerHeight && section.bottom > 0 && first.getBoundingClientRect().top > center) {
        updateVis(first.dataset.chapter, 0);
      }
    }
    let nearest = null;
    let nearestDistance = Infinity;
    for (const step of steps) {
      const rect = step.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue;
      const distance = Math.max(rect.top - center, center - rect.bottom, 0);
      if (distance < nearestDistance) {
        nearest = step;
        nearestDistance = distance;
      }
    }
    if (nearest === activeStep) return;
    if (activeStep) activeStep.classList.remove('active');
    activeStep = nearest;
    if (!activeStep) return;

    activeStep.classList.add('active');
    const { chapter, step } = activeStep.dataset;
    updateVis(chapter, Number(step));
    const milestone = chapter + '_' + step;
    if (!trackedMilestones.has(milestone) && typeof window.rknTrack === 'function') {
      trackedMilestones.add(milestone);
      window.rknTrack('content_milestone', { target_id: milestone });
    }
  }

  function scheduleStepUpdate() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(syncActiveStep);
  }

  function isVisible(el, stepIdx, isReplace) {
      const showAt = parseInt(el.dataset.show);
      const exclusive = el.hasAttribute('data-exclusive');
      const hideAfter = el.dataset.hideAfter != null ? parseInt(el.dataset.hideAfter) : Infinity;
      if (isReplace || exclusive) return showAt === stepIdx;
      return showAt <= stepIdx && stepIdx <= hideAfter;
    }

  // Keep one readable frame with each paragraph when the two columns stack.
  for (const step of steps) {
    const chapter = step.dataset.chapter;
    const index = Number(step.dataset.step);
    if (chapter === 'people' && index === 1) continue; // Already has its own training graphic.
    const source = chapter === 'people' && index === 0
      ? document.querySelector('.recruit-chat')
      : document.getElementById('vis-' + chapter);
    if (!source) continue;
    const frame = source.cloneNode(true);
    frame.removeAttribute('id');
    frame.classList.add('inline-frame');
    if (frame.matches('svg')) {
      frame.setAttribute('aria-hidden', 'true');
      for (const element of frame.querySelectorAll('[data-show]')) {
        if (isVisible(element, index, source.hasAttribute('data-replace'))) element.classList.add('show');
        else element.remove();
      }
      for (const marker of frame.querySelectorAll('marker[id]')) {
        const oldId = marker.id;
        marker.id = oldId + '-' + chapter + '-' + index;
        for (const edge of frame.querySelectorAll('[marker-end="url(#' + oldId + ')"]')) {
          edge.setAttribute('marker-end', 'url(#' + marker.id + ')');
        }
      }
    }
    step.append(frame);
  }

  firstSteps.forEach(step => updateVis(step.dataset.chapter, 0));
  window.addEventListener('scroll', scheduleStepUpdate, { passive: true });
  window.addEventListener('resize', scheduleStepUpdate);
  window.addEventListener('load', scheduleStepUpdate);
  scheduleStepUpdate();

  function updateVis(chapter, stepIdx) {
    if (displayedSteps.get(chapter) === stepIdx) return;
    displayedSteps.set(chapter, stepIdx);
    const svgId = 'vis-' + chapter;
    const svg = document.getElementById(svgId);
    const peopleSection = document.querySelector('.people-section');
    if (chapter === 'people' && peopleSection) {
      peopleSection.classList.toggle('training-focus', stepIdx === 1);
      peopleSection.toggleAttribute('data-recruitment', stepIdx === 0);
    }
    if (!svg) return;

    // «replace» SVGs: each step replaces the previous (not accumulative)
    const isReplace = svg.hasAttribute('data-replace');

    svg.querySelectorAll('.vis-node').forEach(n => {
      const showAt = parseInt(n.dataset.show);
      n.classList.toggle('show', isVisible(n, stepIdx, isReplace));
      n.classList.toggle('highlight', showAt === stepIdx);
    });
    svg.querySelectorAll('.vis-edge').forEach(e => {
      e.classList.toggle('show', isVisible(e, stepIdx, isReplace));
    });
    svg.querySelectorAll('.vis-edge-label').forEach(l => {
      l.classList.toggle('show', isVisible(l, stepIdx, isReplace));
    });
  }
})();
