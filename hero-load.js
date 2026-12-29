(() => {
  const view = new URLSearchParams(location.search).get('view');
  let savedView;
  try {
    savedView = localStorage.getItem('ouali-digital.menu-view:' + new URL('.', location.href).pathname);
  } catch {
    // A blocked storage preference does not prevent loading the hero.
  }
  if (view === 'text' || (view !== 'photos' && savedView === 'text')) {
    document.documentElement.classList.add('text-view');
    return;
  }

  const { desktop, mobile } = document.currentScript.dataset;
  const path = matchMedia('(max-width: 700px)').matches ? mobile || desktop : desktop;
  if (!path) return;
  const preload = document.createElement('link');
  preload.rel = 'preload';
  preload.as = 'image';
  preload.href = path;
  preload.fetchPriority = 'high';
  document.head.append(preload);
})();
