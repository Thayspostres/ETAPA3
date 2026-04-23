/* =====================================================
   17. APP BOOT — /assets/script/core/app_boot.js
   TIPO: CORE (INICIALIZACIÓN)
   Punto de arranque final del sistema.
   Se ejecuta ÚLTIMO, cuando todos los módulos están cargados.

   ACTUALIZACIÓN:
     + Integra ThemeManager (aplica tema guardado)
     + Integra BootGuard (valida CFG_PERFIL + CFG_DATOS_NEGOCIO
       al iniciar y bloquea el sistema si no existen)
===================================================== */
(function () {

  /* ── Verificación de dependencias críticas ── */
  const required = [
    { name: 'MENU_DATA',                   val: typeof MENU_DATA !== 'undefined' },
    { name: 'API_URL',                     val: typeof API_URL !== 'undefined' },
    { name: 'APP_CACHE',                   val: typeof window.APP_CACHE !== 'undefined' },
    { name: 'navigateTo()',                val: typeof navigateTo === 'function' },
    { name: 'showLoader()',                val: typeof showLoader === 'function' },
    { name: 'showToast()',                 val: typeof showToast === 'function' },
    { name: 'renderMasterLists()',         val: typeof renderMasterLists === 'function' },
    { name: 'renderCatalogosOperacion()',  val: typeof renderCatalogosOperacion === 'function' },
    { name: 'renderPerfilNegocio()',       val: typeof renderPerfilNegocio === 'function' },
    /* Nuevos */
    { name: 'ThemeManager',                val: typeof window.ThemeManager === 'object' },
    { name: 'BootGuard',                   val: typeof window.BootGuard === 'object' },
    { name: 'openSetupWizard()',           val: typeof openSetupWizard === 'function' },
    { name: 'CFG_PERFIL_SCHEMA',           val: typeof CFG_PERFIL_SCHEMA !== 'undefined' },
    { name: 'CFG_DATOS_NEGOCIO_SCHEMA',    val: typeof CFG_DATOS_NEGOCIO_SCHEMA !== 'undefined' },
  ];

  const missing = required.filter(r => !r.val).map(r => r.name);

  if (missing.length > 0) {
    console.error('[BOOT] Dependencias faltantes:', missing);
    document.body.insertAdjacentHTML('afterbegin', `
      <div style="position:fixed;inset:0;background:#0a0c12;z-index:9999;
                  display:flex;align-items:center;justify-content:center;padding:40px;">
        <div style="background:#161b27;border:1px solid rgba(248,113,113,.4);border-radius:12px;
                    padding:32px;max-width:500px;color:#e2e8f0;text-align:center;">
          <div style="font-size:32px;margin-bottom:16px;">⚠️</div>
          <h2 style="color:#f87171;margin-bottom:12px;">Error de inicialización</h2>
          <p style="color:#718096;font-size:13px;margin-bottom:16px;">
            Faltan las siguientes dependencias:
          </p>
          <code style="display:block;background:#0a0c12;border-radius:8px;padding:16px;
                       font-size:12px;color:#fbbf24;text-align:left;">
            ${missing.join('<br>')}
          </code>
          <p style="color:#4a5568;font-size:11px;margin-top:16px;">
            Verifica el orden de carga de scripts en index.html
          </p>
        </div>
      </div>`);
    return;
  }

  /* ── Switch de tema: conectar input #themeSwitch ── */
  const themeSwitch = document.getElementById('themeSwitch');
  if (themeSwitch) {
    themeSwitch.addEventListener('change', () => {
      window.ThemeManager.set(themeSwitch.checked ? 'light' : 'dark');
    });
  }

  /* ── Arranque del boot guard: valida config y bloquea/desbloquea ── */
  window.BootGuard.init();

  console.info(
    '%c ERP — Sistema iniciado (con Boot Guard + Theme Manager) ',
    'background:#63b3ed;color:#0a0c12;font-weight:700;border-radius:4px;padding:4px 8px;'
  );

})();
