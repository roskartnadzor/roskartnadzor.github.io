// One selection and rendering contract for the static build and source preview.
export function selectRecommendation(card, cards) {
  if (!card || card.status !== 'published') return null;
  const candidates = [...cards].filter((item) => item.status === 'published' && item.slug !== card.slug);
  const bySlug = new Map(candidates.map((item) => [item.slug, item]));
  for (const slug of card.related || []) {
    if (bySlug.has(slug)) return bySlug.get(slug);
  }

  return candidates.sort((a, b) => relevance(card, b) - relevance(card, a)
    || (b.publishedAt || '').localeCompare(a.publishedAt || '')
    || a.slug.localeCompare(b.slug))[0] || null;
}

function relevance(card, candidate) {
  let score = card.topic && card.topic === candidate.topic ? 20 : 0;
  score += overlap(card.tags, candidate.tags) * 4;
  for (const field of ['attackChannel', 'psychologyType', 'riskType', 'geo']) {
    score += overlap(card.taxonomy?.[field], candidate.taxonomy?.[field]) * 2;
  }
  score += overlap(card.taxonomy?.targetAudience, candidate.taxonomy?.targetAudience, ['general']);
  return score + (card.section === candidate.section ? 1 : 0);
}

function overlap(left = [], right = [], excluded = []) {
  const values = new Set(right);
  return [...new Set(left)].filter((value) => values.has(value) && !excluded.includes(value)).length;
}

export function articleTheme(html) {
  const body = html.match(/<body\b[^>]*>/i)?.[0] || '';
  return /\bdata-rkn-theme\s*=\s*["']light["']/i.test(body) ? 'light' : 'dark';
}

export function renderRecommendation(item, root = '', { theme = 'dark', sectionColor = '#8C8C8C' } = {}) {
  if (!item) return '';
  return `<section class="rkn-see-also" aria-labelledby="rkn-see-also-heading"><a href="${escapeHtml(root)}/${escapeHtml(item.slug)}/" class="rkn-see-also-card" data-rkn-theme="${theme === 'light' ? 'light' : 'dark'}" data-rkn-section="${escapeHtml(item.section)}" style="--rkn-section-color:${escapeHtml(sectionColor)}" data-rkn-event="related_material_open" data-rkn-placement="footer_related" data-rkn-target="${escapeHtml(item.slug)}"><div class="rkn-see-also-copy"><h2 class="rkn-see-also-heading" id="rkn-see-also-heading">Почитать ещё</h2><div class="rkn-see-also-title">${escapeHtml(item.title)}</div><p class="rkn-see-also-description">${escapeHtml(item.description)}</p></div><span class="rkn-see-also-arrow" aria-hidden="true">→</span></a></section>`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}
