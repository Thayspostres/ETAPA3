/* =====================================================
   16. BOOT GUARD — /assets/script/core/boot_guard.js
   TIPO: CORE (INICIO / VALIDACIÓN)
   Responsabilidades:
     1. Cargar desde backend APP_CACHE.CFG_PERFIL y CFG_DATOS_NEGOCIO
     2. Validar que exista AL MENOS un par (perfil + negocio) vinculado
     3. Si NO existe → aplica modo bloqueado + tarjeta central
     4. Si existe → aplica identidad visual (logo, nombre, footer, colores)
   Depende de: state.js (API_URL, APP_CACHE), ui_feedback.js, theme_manager.js
   API pública:
     BootGuard.check()       → re-evalúa desde cache y ajusta UI
     BootGuard.unlock()      → habilita la app (llamado tras el wizard)
     BootGuard.getPerfil()   → objeto perfil activo o null
     BootGuard.getNegocio()  → objeto negocio activo o null
===================================================== */
(function () {

  const BODY_LOCK_CLASS = 'app-locked';

  /* ─────────────────────────────────────────────────
     ESTADO LOCAL
  ───────────────────────────────────────────────── */
  let _perfil  = null;
  let _negocio = null;

  /* ─────────────────────────────────────────────────
     CARGA DESDE BACKEND
  ───────────────────────────────────────────────── */
  async function _fetchCfgFromBackend() {
    try {
      if (typeof API_URL === 'undefined') return;

      const res    = await fetch(API_URL);
      const result = await res.json();

      if (result && result.data && typeof result.data === 'object') {
        window.APP_CACHE = Object.assign(window.APP_CACHE || {}, result.data);
      }
    } catch (e) {
      console.warn('[BOOT_GUARD] No se pudo leer config del backend:', e);
    }
  }

  /* ─────────────────────────────────────────────────
     EVALUAR CACHE
  ───────────────────────────────────────────────── */
  function _evaluate() {
    const perfiles = Array.isArray(window.APP_CACHE?.CFG_PERFIL)
      ? window.APP_CACHE.CFG_PERFIL : [];
    const negocios = Array.isArray(window.APP_CACHE?.CFG_DATOS_NEGOCIO)
      ? window.APP_CACHE.CFG_DATOS_NEGOCIO : [];

    /* Toma el primer perfil activo (ACTIVO = '1' o true), o el primero simplemente */
    _perfil = perfiles.find(p => String(p?.ACTIVO) === '1' || p?.ACTIVO === true)
           || perfiles[0] || null;

    _negocio = null;
    if (_perfil && _perfil.ID_PERFIL) {
      _negocio = negocios.find(n => String(n?.ID_PERFIL) === String(_perfil.ID_PERFIL)) || null;
    }

    return Boolean(_perfil && _negocio);
  }

  /* ─────────────────────────────────────────────────
     BLOQUEAR APP
  ───────────────────────────────────────────────── */
  function _lock() {
    document.body.classList.add(BODY_LOCK_CLASS);

    /* Render tarjeta central */
    const panel = document.getElementById('page-panel');
    if (panel) {
      panel.innerHTML = `
        <div class="welcome-panel">
          <button class="setup-card" id="btnStartSetup" type="button" aria-label="Configurar sistema">
            <div class="setup-card-icon"><i class="fas fa-rocket"></i></div>
            <div class="setup-card-title">Configura tu sistema</div>
            <div class="setup-card-text">
              Para empezar a usar el sistema, primero debes crear un perfil de usuario
              y configurar los datos del negocio.
            </div>
            <div class="setup-card-cta">
              <i class="fas fa-arrow-right"></i> Iniciar configuración
            </div>
          </button>
        </div>`;

      const btn = document.getElementById('btnStartSetup');
      if (btn) {
        btn.addEventListener('click', () => {
          if (typeof openSetupWizard === 'function') openSetupWizard();
          else console.error('[BOOT_GUARD] openSetupWizard() no disponible');
        });
      }
    }

    /* Logo icon en blanco (sin letras ni imagen) */
    _clearIdentity();
  }

  /* ─────────────────────────────────────────────────
     HABILITAR APP (con identidad aplicada)
  ───────────────────────────────────────────────── */
  function _unlock() {
    document.body.classList.remove(BODY_LOCK_CLASS);

    _applyIdentity();

    /* Navega al inicio por defecto si el router está listo */
    if (typeof navigateTo === 'function') {
      const panel = document.getElementById('page-panel');
      if (panel && panel.querySelector('.setup-card')) {
        /* Solo si seguimos con la tarjeta de bienvenida */
        try { navigateTo('inicio', 'Inicio', 'Inicio'); } catch (_) {}
      }
    }
  }

  /* ─────────────────────────────────────────────────
     IDENTIDAD VISUAL (logo, nombre, footer, colores)
  ───────────────────────────────────────────────── */
  function _applyIdentity() {
    if (!_negocio) return;

    /* Colores de marca */
    if (window.ThemeManager) {
      window.ThemeManager.applyBrandColors(
        _negocio.COLOR_PRIMARIO   || '#63b3ed',
        _negocio.COLOR_SECUNDARIO || '#4fd1c5'
      );
    }

    /* Logo */
    const logoIcon = document.querySelector('.logo-icon');
    if (logoIcon) {
      if (_negocio.LOGO) {
        logoIcon.innerHTML = `<img src="${_negocio.LOGO}" alt="Logo" style="width:100%;height:100%;object-fit:cover;border-radius:8px;">`;
        logoIcon.style.background = 'transparent';
      } else {
        logoIcon.innerHTML = 'ERP';
        logoIcon.style.background = '';
      }
    }

    /* Nombre del negocio en sidebar */
    const logoText = document.querySelector('.logo-text');
    if (logoText && _negocio.NOMBRE_NEGOCIO) {
      logoText.innerText = _negocio.NOMBRE_NEGOCIO;
    }

    /* Footer: avatar + nombre + rol */
    if (_perfil) {
      const footerName   = document.querySelector('.footer-name');
      const footerRole   = document.querySelector('.footer-role');
      const footerAvatar = document.querySelector('.footer-avatar');

      if (footerName && _perfil.NOMBRE_RESPONSABLE) footerName.innerText = _perfil.NOMBRE_RESPONSABLE;
      if (footerRole && _perfil.ROL)                footerRole.innerText = _friendlyRol(_perfil.ROL);
      if (footerAvatar && _perfil.NOMBRE_RESPONSABLE) {
        const initials = _perfil.NOMBRE_RESPONSABLE
          .trim().split(/\s+/).slice(0,2).map(w => w[0] || '').join('').toUpperCase() || 'U';
        footerAvatar.innerText = initials;
      }
    }
  }

  function _clearIdentity() {
    /* No hay perfil: logo en blanco (solo placeholder), nombre y footer vacíos */
    const logoText     = document.querySelector('.logo-text');
    const footerName   = document.querySelector('.footer-name');
    const footerRole   = document.querySelector('.footer-role');
    const footerAvatar = document.querySelector('.footer-avatar');
    const logoIcon     = document.querySelector('.logo-icon');

    if (logoText)     logoText.innerText = '';
    if (footerName)   footerName.innerText = '';
    if (footerRole)   footerRole.innerText = '';
    if (footerAvatar) footerAvatar.innerText = '';
    if (logoIcon) {
      logoIcon.innerHTML = '<i class="fas fa-lock" style="font-size:13px;opacity:.5;"></i>';
      logoIcon.style.background = '';
    }
  }

  function _friendlyRol(rol) {
    const map = {
      'USUARIO':       'Usuario',
      'GENERAL':       'General',
      'ADMINISTRADOR': 'Administrador',
      'SUPER_ADMIN':   'Super Admin',
      'SYSTEMS':       'Systems',
    };
    return map[rol] || rol;
  }

  /* ─────────────────────────────────────────────────
     RUTINA PRINCIPAL
  ───────────────────────────────────────────────── */
  async function init() {
    if (typeof showLoader === 'function') showLoader('Verificando configuración...');
    await _fetchCfgFromBackend();
    if (typeof hideLoader === 'function') hideLoader();

    if (_evaluate()) {
      _unlock();
    } else {
      _lock();
    }
  }

  /* ─────────────────────────────────────────────────
     RE-CHECK (llamado tras finalizar el wizard)
  ───────────────────────────────────────────────── */
  function check() {
    if (_evaluate()) _unlock();
    else _lock();
  }

  /* ─────────────────────────────────────────────────
     API PÚBLICA
  ───────────────────────────────────────────────── */
  window.BootGuard = {
    init,
    check,
    unlock: () => { _evaluate(); _unlock(); },
    getPerfil:  () => _perfil,
    getNegocio: () => _negocio,
  };

})();
