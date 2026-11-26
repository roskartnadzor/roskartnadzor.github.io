const strip = document.getElementById('case-strip');
const controls = document.querySelector('.case-controls');
const [previousCase, nextCase] = controls.querySelectorAll('button');
function syncCaseControls() {
  previousCase.disabled = strip.scrollLeft < 2;
  nextCase.disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
}
function scrollCase(direction) {
  const distance = strip.children[1].offsetLeft - strip.children[0].offsetLeft;
  strip.scrollBy({ left: direction * distance, behavior: 'instant' });
}
previousCase.addEventListener('click', () => scrollCase(-1));
nextCase.addEventListener('click', () => scrollCase(1));
strip.addEventListener('scroll', syncCaseControls);
window.addEventListener('resize', syncCaseControls);
controls.hidden = false;
syncCaseControls();
