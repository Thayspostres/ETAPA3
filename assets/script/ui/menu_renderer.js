/* =====================================================
   15. SIDEBAR ENGINE — /assets/script/ui/menu_renderer.js
   VERSIÓN: ET2 — + section param, sticky state, mobile tooltip fix,
                    click-outside collapse, persistent active visual
   ===================================================== */

(function () {
  /* ── Referencias DOM ── */
  const sidebar       = document.getElementById('sidebar');
  const menuContainer = document.getElementById('menu-container');
  const toggleBtn     = document.getElementById('toggle-btn');
  const hamburger     = document.getElementById('hamburger');
  const overlay       = document.getElementById('overlay');

  if (!sidebar)       throw new Error('[MENU] #sidebar no encontrado');
  if (!menuContainer) throw new Error('[MENU] #menu-container no encontrado');
  if (!toggleBtn)     throw new Error('[MENU] #toggle-btn no encontrado');
  if (!hamburger)     throw new Error('[MENU] #hamburger no encontrado');
  if (!overlay)       throw new Error('[MENU] #overlay no encontrado');

  if (typeof MENU_DATA === 'undefined' || !Array.isArray(MENU_DATA))
    throw new Error('[MENU] MENU_DATA no definido');

  if (typeof navigateTo !== 'function')
    throw new Error('[MENU] navigateTo() no definido — verificar orden de scripts');

  const isMobile    = () => window.innerWidth <= 768;
  let _pinned       = false;   /* true = sidebar inmovilizado (click dentro activo) */
  let _activeItemId = null;    /* id del ítem actualmente activo */

  /* ─────────────────────────────────────────────────────
     BUILD MENU
  ───────────────────────────────────────────────────── */
  function buildMenu() {
    menuContainer.innerHTML = '';

    MENU_DATA.forEach(item => {
      if (!item || typeof item !== 'object') return;

      if (item.type === 'sep') {
        const d = document.createElement('div');
        d.className = 'menu-sep';
        menuContainer.appendChild(d);
        return;
      }

      menuContainer.appendChild(_createMenuEl(item));
    });
  }

  /* ─────────────────────────────────────────────────────
     CREATE MENU ELEMENT
  ───────────────────────────────────────────────────── */
  function _createMenuEl(item) {
    if (!item.id || !item.label)
      throw new Error(`[MENU] Item inválido: ${JSON.stringify(item)}`);

    const hasChildren = Array.isArray(item.children) && item.children.length > 0;

    const div = document.createElement('div');
    div.className  = 'menu-item';
    div.dataset.id = item.id;

    div.innerHTML = `
      <div class="menu-row">
        <div class="menu-icon"><i class="${item.icon || 'fas fa-circle'}"></i></div>
        <div class="menu-text-wrap">
          <span class="menu-label">${item.label}</span>
          <span class="menu-desc">${item.desc || ''}</span>
        </div>
        ${hasChildren ? '<span class="menu-chevron"><i class="fas fa-chevron-right"></i></span>' : ''}
      </div>

      <div class="tooltip">${item.label}</div>

      ${hasChildren ? `<div class="submenu">
        ${item.children.map(c => {
          if (!c.id || !c.label || !c.route)
            throw new Error(`[MENU] Subitem inválido en ${item.id}: ${JSON.stringify(c)}`);
          return `
            <div class="submenu-item"
                 data-route="${c.route}"
                 data-id="${c.id}"
                 data-parent="${item.id}"
                 data-label="${c.label}"
                 data-section="${c.section || ''}">
              <span class="sub-label">${c.label}</span>
              <span class="sub-desc">${c.desc || ''}</span>
            </div>`;
        }).join('')}
      </div>` : ''}
    `;

    const row = div.querySelector('.menu-row');

    /* Click en item principal */
    row.addEventListener('click', () => {
      if (!sidebar.classList.contains('expanded') && !isMobile()) {
        _expandSidebar();
      }

      if (hasChildren) {
        const wasOpen = div.classList.contains('open');
        document.querySelectorAll('.menu-item.open').forEach(m => m.classList.remove('open'));
        if (!wasOpen) div.classList.add('open');
        _setActive(div, item.id);

        /* Si el ítem principal también tiene ruta, navegar a ella */
        if (item.route) {
          navigateTo(item.route, item.label, item.label, {});
          _pin();
        }
      } else {
        if (!item.route) throw new Error(`[MENU] Ruta no definida en ${item.id}`);
        navigateTo(item.route, item.label, item.label, {});
        _setActive(div, item.id);
        _pin();
        if (isMobile()) _closeMobile();
      }
    });

    /* Clicks en submenú */
    if (hasChildren) {
      div.querySelectorAll('.submenu-item').forEach(si => {
        si.addEventListener('click', e => {
          e.stopPropagation();

          document.querySelectorAll('.submenu-item.active').forEach(s => s.classList.remove('active'));
          si.classList.add('active');
          _setActive(div, item.id);
          _pin();

          const route     = si.dataset.route;
          const label     = si.dataset.label;
          const section   = si.dataset.section   || null;
          const breadcrumb = `${item.label} → ${label}`;

          navigateTo(route, label, breadcrumb, { section });

          if (isMobile()) _closeMobile();
        });
      });
    }

    return div;
  }

  /* ─────────────────────────────────────────────────────
     ACTIVE STATE — persiste la selección visualmente
  ───────────────────────────────────────────────────── */
  function _setActive(div, id) {
    document.querySelectorAll('.menu-item.active').forEach(m => m.classList.remove('active'));
    div.classList.add('active');
    _activeItemId = id;
  }

  /* ─────────────────────────────────────────────────────
     PIN — evita que el hover-out contraiga el sidebar
             mientras hay un ítem activo (desktop)
  ───────────────────────────────────────────────────── */
  function _pin()   { _pinned = true;  sidebar.classList.add('pinned');    }
  function _unpin() { _pinned = false; sidebar.classList.remove('pinned'); }

  /* ─────────────────────────────────────────────────────
     SIDEBAR CONTROL
  ───────────────────────────────────────────────────── */
  function _expandSidebar() {
    sidebar.classList.add('expanded');
    toggleBtn.innerHTML = '◁';
  }

  function _collapseSidebar() {
    if (_pinned) return;                 /* no colapsar si está pinneado */
    sidebar.classList.remove('expanded');
    document.querySelectorAll('.menu-item.open').forEach(m => m.classList.remove('open'));
    toggleBtn.innerHTML = '▷';
  }

  /* ─────────────────────────────────────────────────────
     EVENTS — Desktop
  ───────────────────────────────────────────────────── */
  toggleBtn.addEventListener('click', () => {
    if (sidebar.classList.contains('expanded')) {
      _unpin();
      _collapseSidebar();
    } else {
      _expandSidebar();
    }
  });

  sidebar.addEventListener('mouseenter', () => {
    if (!isMobile()) _expandSidebar();
  });

  sidebar.addEventListener('mouseleave', () => {
    if (!isMobile() && !_pinned) _collapseSidebar();
  });

  /* Click fuera del sidebar → despin + colapsar */
  document.addEventListener('click', e => {
    if (!sidebar.contains(e.target) && !isMobile()) {
      _unpin();
      _collapseSidebar();
    }
  });

  /* ─────────────────────────────────────────────────────
     EVENTS — Mobile
  ───────────────────────────────────────────────────── */
  hamburger.addEventListener('click', () => {
    sidebar.classList.contains('mobile-open') ? _closeMobile() : _openMobile();
  });

  overlay.addEventListener('click', _closeMobile);

  function _openMobile() {
    sidebar.classList.add('mobile-open');
    overlay.classList.add('vis');
    hamburger.classList.add('open');
  }

  function _closeMobile() {
    sidebar.classList.remove('mobile-open');
    overlay.classList.remove('vis');
    hamburger.classList.remove('open');
  }

  /* ─────────────────────────────────────────────────────
     MOBILE — Deshabilitar tooltips en touch
  ───────────────────────────────────────────────────── */
  if (isMobile() || 'ontouchstart' in window) {
    document.documentElement.classList.add('is-touch');
  }

  window.addEventListener('resize', () => {
    if (isMobile()) {
      document.documentElement.classList.add('is-touch');
    } else {
      document.documentElement.classList.remove('is-touch');
    }
  });

  /* ─────────────────────────────────────────────────────
     RESTORE LAST ROUTE — Retomar última sesión
  ───────────────────────────────────────────────────── */
  function _restoreLastRoute() {
    try {
      const saved = localStorage.getItem('erp_last_route');
      if (!saved) return;
      const { route, title, breadcrumb, params } = JSON.parse(saved);
      if (route) setTimeout(() => navigateTo(route, title, breadcrumb, params || {}), 100);
    } catch(_) { /* ignorar */ }
  }

  /* ─────────────────────────────────────────────────────
     API PÚBLICA — exponer para uso externo
  ───────────────────────────────────────────────────── */
  window.MenuRenderer = {
    setActiveById(id) {
      const el = document.querySelector(`.menu-item[data-id="${id}"]`);
      if (el) _setActive(el, id);
    }
  };

  /* ─────────────────────────────────────────────────────
     INIT
  ───────────────────────────────────────────────────── */
  buildMenu();
  /* Restaurar última ruta solo si el sistema ya está desbloqueado */
  /* Se llama desde boot_guard.js al hacer unlock() */

})();
