/* =====================================================
   10. MÓDULO: LISTAS MAESTRAS — /modules/master_lists.js
   TIPO: MÓDULO (FEATURE)
   Gestión de listas maestras (catálogos base del sistema).
   Depende de: state.js, ui_feedback.js, helpers.js,
               table_engine.js, modal_engine.js, crud.js
===================================================== */

/* ─────────────────────────────────────────────────────
   ENTRY POINT — llamado por router.js
───────────────────────────────────────────────────── */
function renderMasterLists(panel) {

  /* Construir UI */
  panel.insertAdjacentHTML('beforeend', `
    <div class="mod-header">
      <div class="mod-icon"><i class="fas fa-database"></i></div>
      <div>
        <div class="mod-title">Listas Maestras</div>
        <div class="mod-sub">Estados, categorías y catálogos de configuración del sistema</div>
      </div>
    </div>

    <!-- Grid de módulos -->
    <div class="modules-grid" id="lst-grid">
      ${LST_MODULES.map(m => `
        <button class="module-btn" id="lstbtn-${m.key}"
          onclick="lstSwitchModule('${m.key}', this)">
          <i class="fas ${m.icon}"></i>
          <span>${m.label}</span>
          <div class="badge-count" id="badge-${m.key}">⏳</div>
        </button>`).join('')}
    </div>

    <div class="section-divider"></div>

    <!-- Toolbar -->
    <div class="table-toolbar">
      <div class="tbl-title" id="lst-tbl-title">—</div>
      <div class="search-box">
        <i class="fas fa-search"></i>
        <input type="text" id="lst-search" placeholder="Buscar registro..." oninput="lstFiltrar()">
      </div>
      <button class="btn-add" onclick="openModal('add')">
        <i class="fas fa-plus"></i> Agregar Nuevo
      </button>
    </div>

    <!-- Tabla -->
    <div class="tbl-wrap">
      <div class="tbl-scroll">
        <table>
          <thead><tr id="lst-head"></tr></thead>
          <tbody id="lst-body">
            <tr><td class="tbl-empty" colspan="10">Selecciona una lista para comenzar</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `);

  /* Registrar refresh */
  window.CURRENT_MODULE_REFRESH = lstRefresh;

  /* Cargar datos */
  if (!window.lstLoaded) {
    lstCargarDatos();
  } else {
    lstIniciarUI();
  }
}

/* ─────────────────────────────────────────────────────
   CARGA DE DATOS
───────────────────────────────────────────────────── */
async function lstCargarDatos() {
  try {
    showLoader('Cargando Listas Maestras...');

    const res    = await fetch(API_URL);
    const result = await res.json();

    if (!result.data) throw new Error('Respuesta inválida del servidor');

    window.APP_CACHE   = Object.assign(window.APP_CACHE || {}, result.data);
    window.lstLoaded   = true;

    hideLoader();
    lstIniciarUI();

  } catch (e) {
    hideLoader();
    console.error('[LST] carga:', e);
    showToast('❌ Error cargando datos. Verifica conexión.', 'error');
  }
}

/* ─────────────────────────────────────────────────────
   INICIAR UI (post-carga)
───────────────────────────────────────────────────── */
function lstIniciarUI() {
  lstActualizarBadges();

  /* Activar primer módulo */
  const firstKey = LST_MODULES[0]?.key || 'LST_UNIDADES';
  const firstBtn = document.getElementById(`lstbtn-${firstKey}`);
  lstSwitchModule(firstKey, firstBtn);
}

/* ─────────────────────────────────────────────────────
   CAMBIAR SUBMÓDULO LST
───────────────────────────────────────────────────── */
function lstSwitchModule(sheetName, btn) {
  window.currentSheet = sheetName;

  /* Activar botón */
  document.querySelectorAll('#lst-grid .module-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  /* Título */
  const titleEl = document.getElementById('lst-tbl-title');
  if (titleEl) {
    titleEl.innerText = LST_MODULES.find(m => m.key === sheetName)?.label || sheetName;
  }

  /* Limpiar búsqueda */
  const search = document.getElementById('lst-search');
  if (search) search.value = '';

  /* Render tabla */
  _lstRenderTabla(sheetName);
}

function _lstRenderTabla(sheetName) {
  const fields = LST_COLS_VIS[sheetName] || [];
  const allFields = LST_CONFIG[sheetName] || [];
  const data   = Array.isArray(window.APP_CACHE?.[sheetName]) ? window.APP_CACHE[sheetName] : [];
  const idField = allFields[0];

  /* Cabecera */
  renderTableHead('lst-head', fields.map(f => getFriendlyLabel(f)));

  /* Cuerpo */
  renderTableData('lst-body', data, fields, idField);
}

/* ─────────────────────────────────────────────────────
   BADGES
───────────────────────────────────────────────────── */
function lstActualizarBadges() {
  LST_MODULES.forEach(m => {
    const el  = document.getElementById(`badge-${m.key}`);
    if (!el) return;
    const data = Array.isArray(window.APP_CACHE?.[m.key]) ? window.APP_CACHE[m.key] : [];
    const cnt  = data.length;
    el.textContent = cnt > 0 ? `${cnt} reg.` : 'Vacío';
    el.className   = `badge-count ${cnt > 0 ? 'ok' : 'empty'}`;
  });
}

/* ─────────────────────────────────────────────────────
   BÚSQUEDA
───────────────────────────────────────────────────── */
function lstFiltrar() {
  filtrarTabla('lst-search', 'lst-body');
}

/* ─────────────────────────────────────────────────────
   REFRESH (llamado por CRUD después de guardar)
───────────────────────────────────────────────────── */
function lstRefresh() {
  if (!window.currentSheet || !LST_CONFIG[window.currentSheet]) return;
  const activeBtn = document.querySelector('#lst-grid .module-btn.active');
  lstSwitchModule(window.currentSheet, activeBtn);
  lstActualizarBadges();
}
