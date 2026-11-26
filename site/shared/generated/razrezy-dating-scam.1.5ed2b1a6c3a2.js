// Progress bar: at most one DOM update per animation frame
let progressScheduled = false;
window.addEventListener('scroll', () => {
  if (progressScheduled) return;
  progressScheduled = true;
  requestAnimationFrame(() => {
  const h = document.documentElement;
  const maxScroll = h.scrollHeight - h.clientHeight;
  const ratio = maxScroll > 0 ? h.scrollTop / maxScroll : 0;
  document.getElementById('progressBar').style.transform = 'scaleX(' + Math.max(0, Math.min(1, ratio)) + ')';
    progressScheduled = false;
  });
}, { passive: true });
