// Объём операций за I–III кварталы 2026 года в рублях, 273 календарных дня.
const perSecond = 21_998_971_130 / (273 * 24 * 3600);
const counter = document.getElementById('counter');
const label = document.getElementById('counter-label');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
let visibleFrom = null;
let elapsedMs = 0;
let timer;

function updateEstimate() {
  const currentMs = visibleFrom === null ? 0 : performance.now() - visibleFrom;
  counter.textContent = '≈ ' + number.format(perSecond * (elapsedMs + currentMs) / 1000) + ' ₽';
}

function syncEstimate() {
  clearInterval(timer);
  if (visibleFrom !== null) {
    elapsedMs += performance.now() - visibleFrom;
    visibleFrom = null;
  }
  if (reducedMotion.matches) {
    label.textContent = 'В среднем за секунду мошенники крали';
    counter.textContent = '≈ ' + number.format(perSecond) + ' ₽';
    return;
  }
  label.textContent = 'Пока ты читаешь, мошенники могли украсть';
  if (!document.hidden) {
    visibleFrom = performance.now();
    timer = setInterval(updateEstimate, 1000);
  }
  updateEstimate();
}

reducedMotion.addEventListener('change', syncEstimate);
document.addEventListener('visibilitychange', syncEstimate);
syncEstimate();
