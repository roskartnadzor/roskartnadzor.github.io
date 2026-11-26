// === Catalogue filters ===
const tabs = document.querySelectorAll('.tab');
const grid = document.getElementById('cards-grid');
const cardLinks = grid.querySelectorAll('.card-link');
const sectionLinkBar = document.getElementById('section-link-bar');
const sectionLinkButton = document.getElementById('section-link-btn');

const sectionColors = {
  'all': 'rgba(255,255,255, 0.55)',
  'razrezy': 'var(--rkn-section-razrezy)',
  'slepaya-zona': 'var(--rkn-section-slepaya)',
  'nahodki': 'var(--rkn-section-nahodki)'
};

function applyFilter(filter) {
  grid.dataset.activeSection = filter;
  cardLinks.forEach(link => {
    link.hidden = filter !== 'all' && link.dataset.section !== filter;
    const leadFor = (link.dataset.leadFor || '').split(' ');
    link.classList.toggle('is-featured', leadFor.includes(filter));
  });
}

function updateSectionLink(tab) {
  const sectionUrl = tab.getAttribute('href');
  if (sectionUrl) {
    sectionLinkButton.textContent = 'Открыть раздел «' + tab.textContent.trim() + '» →';
    sectionLinkButton.setAttribute('href', sectionUrl);
    sectionLinkBar.classList.add('visible');
  } else {
    sectionLinkBar.classList.remove('visible');
  }
}

function activateTab(tab, navigate = true) {
  tabs.forEach(t => {
    t.classList.remove('active');
    t.style.borderBottomColor = '';
    t.style.color = '';
    t.setAttribute('aria-selected', 'false');
    t.setAttribute('tabindex', '-1');
  });
  tab.classList.add('active');
  tab.setAttribute('aria-selected', 'true');
  tab.setAttribute('tabindex', '0');
  if (navigate) tab.focus();
  const filter = tab.dataset.filter;
  tab.style.borderBottomColor = sectionColors[filter] || 'rgba(255,255,255, 0.55)';
  if (navigate) {
    const params = new URLSearchParams(location.search);
    if (filter === 'all') params.delete('section');
    else params.set('section', filter);
    const search = params.size ? '?' + params.toString() : '';
    if (search !== location.search) history.pushState(null, '', location.pathname + search + location.hash);
  }
  applyFilter(filter);
  updateSectionLink(tab);
}

function restoreFilter() {
  const section = new URLSearchParams(location.search).get('section');
  activateTab(Array.from(tabs).find(tab => tab.dataset.filter === section) || tabs[0], false);
}
restoreFilter();
window.addEventListener('popstate', restoreFilter);

tabs.forEach(tab => {
  tab.addEventListener('click', (event) => {
    event.preventDefault();
    activateTab(tab);
  });
  tab.addEventListener('keydown', (e) => {
    const tabArr = Array.from(tabs);
    const idx = tabArr.indexOf(tab);
    let target = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      target = tabArr[(idx + 1) % tabArr.length];
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      target = tabArr[(idx - 1 + tabArr.length) % tabArr.length];
    } else if (e.key === 'Home') {
      target = tabArr[0];
    } else if (e.key === 'End') {
      target = tabArr[tabArr.length - 1];
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      activateTab(tab);
      return;
    }
    if (target) {
      e.preventDefault();
      activateTab(target);
    }
  });
});
