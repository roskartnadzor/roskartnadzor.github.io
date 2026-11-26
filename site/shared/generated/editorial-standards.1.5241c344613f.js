const toc = document.getElementById('editorial-toc');
    const compactLayout = window.matchMedia('(max-width: 760px)');
    const syncTocLayout = () => { toc.open = !compactLayout.matches; };
    syncTocLayout();
    compactLayout.addEventListener('change', syncTocLayout);
