/* =====================================================
   4. THEME MANAGER — /assets/script/core/theme_manager.js
   TIPO: CORE (UI GLOBAL)
   Controla:
     - Tema del sistema: 'dark' (default actual) / 'light' (nuevo)
     - Colores dinámicos (COLOR_PRIMARIO / COLOR_SECUNDARIO) del negocio
   Persistencia: localStorage ('erp_theme')
   API pública:
     ThemeManager.get()                → 'dark' | 'light'
     ThemeManager.set(mode)            → aplica y guarda
     ThemeManager.toggle()             → alterna
     ThemeManager.applyBrandColors(p,s)→ --accent + --accent-sub
     ThemeManager.resetBrandColors()   → vuelve a los de origen
===================================================== */
(function () {

  const STORAGE_KEY = 'erp_theme';
  const DEFAULT     = 'dark';
  const VALID       = ['dark','light'];

  /* Colores accent originales (se usan como fallback) */
  const ORIGIN_ACCENT     = '#63b3ed';
  const ORIGIN_ACCENT_SUB = '#4fd1c5';

  /* ─────────────────────────────────────────────────
     LECTURA / ESCRITURA DE MODO
  ───────────────────────────────────────────────── */
  function _read() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return VALID.includes(v) ? v : DEFAULT;
    } catch (_) { return DEFAULT; }
  }

  function _write(mode) {
    try { localStorage.setItem(STORAGE_KEY, mode); } catch (_) {}
  }

  /* ─────────────────────────────────────────────────
     APLICAR TEMA
  ───────────────────────────────────────────────── */
  function _apply(mode) {
    if (!VALID.includes(mode)) mode = DEFAULT;
    document.documentElement.setAttribute('data-theme', mode);

    /* Sincroniza el switch visual si existe */
    const sw = document.getElementById('themeSwitch');
    if (sw) sw.checked = (mode === 'light');

    /* Texto auxiliar junto al switch */
    const lbl = document.getElementById('themeSwitchLabel');
    if (lbl) lbl.textContent = (mode === 'light') ? 'Claro' : 'Oscuro';
  }

  /* ─────────────────────────────────────────────────
     COLORES DE MARCA DINÁMICOS
  ───────────────────────────────────────────────── */
  function _applyBrand(primary, secondary) {
    const root = document.documentElement;
    if (primary   && /^#[0-9a-fA-F]{3,8}$/.test(primary))   root.style.setProperty('--accent',     primary);
    if (secondary && /^#[0-9a-fA-F]{3,8}$/.test(secondary)) root.style.setProperty('--accent-sub', secondary);
  }

  function _resetBrand() {
    const root = document.documentElement;
    root.style.setProperty('--accent',     ORIGIN_ACCENT);
    root.style.setProperty('--accent-sub', ORIGIN_ACCENT_SUB);
  }

  /* ─────────────────────────────────────────────────
     API PÚBLICA
  ───────────────────────────────────────────────── */
  window.ThemeManager = {
    get:  () => _read(),
    set:  (mode) => { _apply(mode); _write(mode); },
    toggle: () => {
      const next = _read() === 'dark' ? 'light' : 'dark';
      _apply(next); _write(next);
      return next;
    },
    applyBrandColors: _applyBrand,
    resetBrandColors: _resetBrand,
    ORIGIN_ACCENT,
    ORIGIN_ACCENT_SUB,
  };

  /* ─────────────────────────────────────────────────
     INIT: aplica lo guardado antes del primer render
  ───────────────────────────────────────────────── */
  _apply(_read());

})();
