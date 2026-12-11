const progress = document.querySelector('.reading-progress');
const year = document.querySelector('#year');

if (year) year.textContent = new Date().getFullYear();

if (progress) {
  let scheduled = false;
  const updateProgress = () => {
    const distance = document.documentElement.scrollHeight - window.innerHeight;
    const amount = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
    progress.style.transform = 'scaleX(' + amount + ')';
    scheduled = false;
  };
  window.addEventListener('scroll', () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(updateProgress);
    }
  }, { passive: true });
  updateProgress();
}

document.querySelectorAll('.mobile-nav a').forEach((link) => {
  link.addEventListener('click', () => {
    const menu = link.closest('details');
    if (menu) menu.open = false;
  });
});

// Thematic filter for publications.html
const filterBar = document.querySelector('[data-pub-filters]');
if (filterBar) {
  const buttons = Array.from(filterBar.querySelectorAll('button[data-filter]'));
  const sections = Array.from(document.querySelectorAll('.publication-section'));
  const entries = Array.from(document.querySelectorAll('.publication-entry'));
  const status = document.querySelector('[data-filter-status]');

  const applyFilter = (category) => {
    let visibleCount = 0;
    entries.forEach((entry) => {
      const tags = (entry.getAttribute('data-tags') || '').split(/\s+/).filter(Boolean);
      const match = category === 'all' || tags.includes(category);
      entry.hidden = !match;
      if (match) visibleCount += 1;
    });

    sections.forEach((section) => {
      const anyVisible = Array.from(section.querySelectorAll('.publication-entry')).some((el) => !el.hidden);
      section.hidden = !anyVisible;
    });

    buttons.forEach((btn) => {
      const active = btn.getAttribute('data-filter') === category;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (status) {
      status.textContent = 'Showing ' + visibleCount + ' of ' + entries.length + ' selected publications.';
    }
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => applyFilter(btn.getAttribute('data-filter') || 'all'));
  });
}

// Print / Save as PDF trigger on CV page
document.querySelectorAll('[data-print-cv]').forEach((btn) => {
  btn.addEventListener('click', () => window.print());
});
