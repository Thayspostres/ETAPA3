/* =====================================================
   11. MÓDULO: CATÁLOGOS DE OPERACIÓN
   /modules/catalogos_operacion.js
   TIPO: MÓDULO (FEATURE)
   Gestiona: Materia Prima, Productos, Variantes, Recetas, Relaciones.
   Incluye flujo Maestro-Detalle para Productos y Recetas.
===================================================== */

/* ─────────────────────────────────────────────────────
   ENTRY POINT — llamado por router.js
───────────────────────────────────────────────────── */
function renderCatalogosOperacion(panel) {

  panel.insertAdjacentHTML('beforeend', `
    <div class="mod-header">
      <div class="mod-icon"><i class="fas fa-book-open"></i></div>
      <div>
        <div class="mod-title">Catálogos de Operación</div>
        <div class="mod-sub">Materia Prima, Productos, Variantes y Recetas</div>
      </div>
    </div>

    <!-- Grid de módulos -->
    <div class="modules-grid" id="cat-grid">
      ${CAT_MODULES.map(m => `
        <button class="module-btn" id="catbtn-${m.key}"
          onclick="catSwitchModule('${m.key}', this)">
          <i class="fas ${m.icon}"></i>
          <span>${m.label}</span>
          <div class="badge-count" id="badge-${m.key}">⏳</div>
        </button>`).join('')}
    </div>

    <div class="section-divider"></div>

    <!-- Toolbar -->
    <div class="table-toolbar">
      <div class="tbl-title" id="cat-tbl-title">—</div>
      <div class="search-box">
        <i class="fas fa-search"></i>
        <input type="text" id="cat-search" placeholder="Buscar registro..." oninput="catFiltrar()">
      </div>
      <button class="btn-add" onclick="openModal('add')">
        <i class="fas fa-plus"></i> Agregar Nuevo
      </button>
      <button class="btn-modal btn-cancel" style="height:36px;" onclick="catRefrescarTodo()" title="Sincronizar con servidor">
        <i class="fas fa-sync-alt"></i>
      </button>
    </div>

    <!-- Tabla -->
    <div class="tbl-wrap">
      <div class="tbl-scroll">
        <table>
          <thead><tr id="cat-head"></tr></thead>
          <tbody id="cat-body">
            <tr><td class="tbl-empty" colspan="10">Selecciona un catálogo para comenzar</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `);

  /* Registrar refresh */
  window.CURRENT_MODULE_REFRESH = catRefresh;

  /* Cargar datos */
  if (!window.catLoaded) {
    catCargarDatos();
  } else {
    catIniciarUI();
  }
}

/* ─────────────────────────────────────────────────────
   CARGA DE DATOS
───────────────────────────────────────────────────── */
async function catCargarDatos() {
  try {
    showLoader('Cargando Catálogos de Operación...');

    const res    = await fetch(API_URL);
    const result = await res.json();

    if (!result.data) throw new Error('Respuesta inválida del servidor');

    window.APP_CACHE = Object.assign(window.APP_CACHE || {}, result.data);
    window.catLoaded = true;

    /* También marca lstLoaded pues el endpoint devuelve todo */
    window.lstLoaded = true;

    hideLoader();
    catIniciarUI();

  } catch (e) {
    hideLoader();
    console.error('[CAT] carga:', e);
    showToast('❌ Error cargando datos. Verifica conexión.', 'error');
  }
}

/* ─────────────────────────────────────────────────────
   INICIAR UI
───────────────────────────────────────────────────── */
function catIniciarUI() {
  catActualizarBadges();
  const firstKey = CAT_MODULES[0]?.key || 'CAT_MATERIA_PRIMA';
  const firstBtn = document.getElementById(`catbtn-${firstKey}`);
  catSwitchModule(firstKey, firstBtn);
}

/* ─────────────────────────────────────────────────────
   CAMBIAR SUBMÓDULO CAT
───────────────────────────────────────────────────── */
function catSwitchModule(sheetName, btn) {
  window.currentSheet = sheetName;

  document.querySelectorAll('#cat-grid .module-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  const titleEl = document.getElementById('cat-tbl-title');
  if (titleEl) {
    titleEl.innerText = CAT_MODULES.find(m => m.key === sheetName)?.label || sheetName;
  }

  const search = document.getElementById('cat-search');
  if (search) search.value = '';

  _catRenderTabla(sheetName);
}

function _catRenderTabla(sheetName) {
  const config    = CAT_CONFIG[sheetName] || [];
  const visFields = CAT_COLS_VIS[sheetName] || [];
  const idField   = config[0]?.field;
  const data      = Array.isArray(window.APP_CACHE?.[sheetName]) ? window.APP_CACHE[sheetName] : [];

  /* Mapa de configs para resolución de selects en tabla */
  const configMap = {};
  config.forEach(f => { if (f?.field) configMap[f.field] = f; });

  renderTableHead('cat-head', visFields.map(f => getFriendlyLabel(f)));
  renderTableData('cat-body', data, visFields, idField, configMap);
}

/* ─────────────────────────────────────────────────────
   BADGES
───────────────────────────────────────────────────── */
function catActualizarBadges() {
  CAT_MODULES.forEach(m => {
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
function catFiltrar() {
  filtrarTabla('cat-search', 'cat-body');
}

/* ─────────────────────────────────────────────────────
   REFRESH
───────────────────────────────────────────────────── */
function catRefresh() {
  if (!window.currentSheet || !CAT_CONFIG[window.currentSheet]) return;
  const activeBtn = document.querySelector('#cat-grid .module-btn.active');
  catSwitchModule(window.currentSheet, activeBtn);
  catActualizarBadges();
}

async function catRefrescarTodo() {
  try {
    showLoader('Sincronizando sistema...');
    const res    = await fetch(API_URL + '?v=' + Date.now());
    const result = await res.json();
    window.APP_CACHE = Object.assign(window.APP_CACHE || {}, result.data || {});
    catRefresh();
    showToast('✅ Datos sincronizados');
  } catch (e) {
    showToast('❌ Error al sincronizar', 'error');
  } finally {
    hideLoader();
  }
}

/* ═══════════════════════════════════════════════════════
   MAESTRO PRODUCTOS — Flujo especial multi-paso
═══════════════════════════════════════════════════════ */

function abrirModalMaestroProductos() {
  /* Reset */
  const nombre = document.getElementById('nombre_bp');
  if (nombre) nombre.value = '';

  const lstBody = document.getElementById('lista-variantes-body');
  if (lstBody) lstBody.innerHTML = '<tr><td colspan="4" class="mini-tbl-empty">Sin variantes agregadas</td></tr>';

  const secVariantes = document.getElementById('section-variantes');
  if (secVariantes) secVariantes.classList.add('hidden');

  const btnVariante = document.getElementById('container-btn-variante');
  if (btnVariante) btnVariante.classList.add('hidden');

  const btnFin = document.getElementById('btnFinalizar');
  if (btnFin) btnFin.disabled = true;

  window.variantesTemporales  = [];
  window.imagenTemporalBase64 = '';

  /* Poblar selects */
  poblarSelect('id_categoria', 'LST_CATEGORIAS',  'ID_CATEGORIA',  'NOMBRE');
  poblarSelect('id_sabor',     'LST_SABORES',      'ID_SABOR',      'NOMBRE');

  document.getElementById('formModalProducto')?.classList.add('open');
}

function validarCamposBase() {
  const n = (document.getElementById('nombre_bp')?.value || '').trim();
  const c = document.getElementById('id_categoria')?.value || '';
  const s = document.getElementById('id_sabor')?.value || '';

  const btn = document.getElementById('container-btn-variante');
  if (btn) btn.classList.toggle('hidden', !(n && c && s));
}

function activarSeccionVariantes() {
  const sec = document.getElementById('section-variantes');
  if (sec) sec.classList.remove('hidden');
  poblarSelect('id_presentacion', 'LST_PRESENTACIONES', 'ID_PRESENTACION', 'NOMBRE');
}

function convertirImagenABase64() {
  const input = document.getElementById('input_foto_variante');
  const file  = input?.files?.[0];
  if (!file) { window.imagenTemporalBase64 = ''; return; }

  const reader = new FileReader();
  reader.onloadend = () => { window.imagenTemporalBase64 = reader.result || ''; };
  reader.readAsDataURL(file);
}

function agregarVarianteALista() {
  const selPres = document.getElementById('id_presentacion');
  const vidaUtil = document.getElementById('vida_util')?.value;

  if (!selPres?.value || !vidaUtil) {
    showToast('Completa la presentación y vida útil', 'error');
    return;
  }

  window.variantesTemporales.push({
    ID_PRESENTACION:   selPres.value,
    NOMBRE_PRESENTACION: selPres.options[selPres.selectedIndex]?.text || '',
    VIDA_UTIL:         vidaUtil,
    IMAGEN_BASE64:     window.imagenTemporalBase64 || '',
  });

  _renderVariantesList();

  /* Reset campos variante */
  document.getElementById('input_foto_variante').value = '';
  window.imagenTemporalBase64 = '';
}

function _renderVariantesList() {
  const tbody = document.getElementById('lista-variantes-body');
  if (!tbody) return;

  if (window.variantesTemporales.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="mini-tbl-empty">Sin variantes agregadas</td></tr>';
    document.getElementById('btnFinalizar').disabled = true;
    return;
  }

  tbody.innerHTML = window.variantesTemporales.map((item, i) => `
    <tr>
      <td style="font-weight:600; color:var(--text-primary);">${item.NOMBRE_PRESENTACION}</td>
      <td style="color:var(--text-secondary);">${item.VIDA_UTIL} días</td>
      <td>
        ${item.IMAGEN_BASE64
          ? `<img src="${item.IMAGEN_BASE64}" style="width:36px;height:36px;object-fit:cover;border-radius:6px;">`
          : '<span style="color:var(--text-desc);font-size:11px;">Sin imagen</span>'}
      </td>
      <td>
        <button class="btn-tbl btn-tbl-del" title="Quitar" onclick="eliminarVariante(${i})">
          <i class="fas fa-times"></i>
        </button>
      </td>
    </tr>`).join('');

  const btnFin = document.getElementById('btnFinalizar');
  if (btnFin) btnFin.disabled = false;
}

function eliminarVariante(i) {
  window.variantesTemporales.splice(i, 1);
  _renderVariantesList();
}

async function guardarTodoMaestro() {
  const lista = window.variantesTemporales || [];
  if (lista.length === 0) { showToast('Agrega al menos una variante', 'error'); return; }

  const nombre = (document.getElementById('nombre_bp')?.value || '').trim();
  const cat    = document.getElementById('id_categoria')?.value || '';
  const sabor  = document.getElementById('id_sabor')?.value || '';
  const activo = document.getElementById('activo_bp')?.value || '1';

  if (!nombre || !cat || !sabor) {
    showToast('Completa los datos base del producto', 'error');
    return;
  }

  const payload = {
    action:   'insertar_maestro_producto',
    NOMBRE:   nombre,
    ID_CATEGORIA: cat,
    ID_SABOR:     sabor,
    ACTIVO:       activo,
    variantes:    lista,
    tablas_a_refrescar: ['CAT_PRODUCTOS','CAT_VARIANTES_PRODUCTO'],
  };

  try {
    closeModal();
    showLoader('Guardando producto y variantes...');

    const res    = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
    const result = await res.json();

    if (result.status !== 'success') throw new Error(result.message);

    if (result.multiTablas) {
      Object.entries(result.multiTablas).forEach(([t,d]) => { window.APP_CACHE[t] = d; });
    }

    window.currentSheet = 'CAT_PRODUCTOS';
    catRefresh();
    showToast('✅ Producto y variantes guardados');

  } catch (e) {
    console.error('[CAT] guardarTodoMaestro:', e);
    showToast('❌ Error al guardar: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ═══════════════════════════════════════════════════════
   MAESTRO RECETAS — Flujo especial multi-paso
═══════════════════════════════════════════════════════ */

function abrirModalMaestroReceta() {
  /* Reset estado temporal */
  window.recetaBaseTemp           = {};
  window.relacionRecetaTemporales = [];

  /* Reset UI */
  const ingredBody = document.getElementById('ingredientes-body');
  if (ingredBody) ingredBody.innerHTML = '<tr><td colspan="5" class="mini-tbl-empty">Sin ingredientes configurados</td></tr>';

  const section = document.getElementById('section-relacionReceta');
  if (section) section.classList.add('hidden');

  const btnFin = document.getElementById('btnFinalizarReceta');
  if (btnFin) btnFin.disabled = true;

  const costoEl = document.getElementById('receta_costo_total');
  if (costoEl) costoEl.value = '$0.00';

  /* Poblar selects */
  poblarSelect('receta_id_bp', 'CAT_PRODUCTOS', 'ID_BP', 'NOMBRE');

  const selVar = document.getElementById('receta_id_variante');
  if (selVar) selVar.innerHTML = '<option value="">Seleccione producto primero</option>';

  document.getElementById('formModalReceta')?.classList.add('open');
}

function filtrarVariantesPorBP() {
  const bp       = document.getElementById('receta_id_bp')?.value || '';
  const variantes = Array.isArray(window.APP_CACHE?.CAT_VARIANTES_PRODUCTO)
    ? window.APP_CACHE.CAT_VARIANTES_PRODUCTO
    : [];

  const filtradas = variantes.filter(v => String(v.ID_BP) === String(bp));
  const sel = document.getElementById('receta_id_variante');
  if (!sel) return;

  sel.innerHTML = `<option value="">Seleccione variante...</option>` +
    filtradas.map(v => {
      const label = v.NOMBRE_PRESENTACION || v.ID_VARIANTE || '';
      return `<option value="${v.ID_VARIANTE}">${v.ID_VARIANTE} — ${label}</option>`;
    }).join('');
}

function validarBaseReceta() {
  const bp       = document.getElementById('receta_id_bp')?.value || '';
  const variante = document.getElementById('receta_id_variante')?.value || '';
  const porciones = parseFloat(document.getElementById('receta_porciones')?.value || 0);
  const section  = document.getElementById('section-relacionReceta');

  if (!bp || !variante || porciones <= 0) {
    if (section) section.classList.add('hidden');
    window.recetaBaseTemp = {};
    return;
  }

  window.recetaBaseTemp = { bp, variante, porciones };

  if (section) section.classList.remove('hidden');

  _renderTablaMPSelector();
}

function _renderTablaMPSelector() {
  const container = document.getElementById('tabla-mp-container');
  if (!container) return;

  const data = Array.isArray(window.APP_CACHE?.CAT_MATERIA_PRIMA)
    ? window.APP_CACHE.CAT_MATERIA_PRIMA
    : [];

  if (data.length === 0) {
    container.innerHTML = '<div style="padding:20px; color:var(--text-desc); text-align:center;">Sin materia prima registrada</div>';
    return;
  }

  container.innerHTML = data.map(mp => {
    const activo = String(mp.ACTIVO) === '1';
    const enLista = window.relacionRecetaTemporales.some(r => String(r.ID_MP) === String(mp.ID_MP));
    const checkedAttr = enLista ? 'checked' : '';
    const disabledAttr = !activo ? 'disabled' : '';

    return `
      <div class="mp-row" id="mp-row-${mp.ID_MP}" style="${!activo ? 'opacity:.4;' : ''}">
        <input type="checkbox" ${checkedAttr} ${disabledAttr}
          onchange="toggleIngrediente('${mp.ID_MP}')">
        <span class="mp-row-name">${mp.NOMBRE || '—'}</span>
        <div class="mp-row-actions">
          <button class="btn-tbl btn-tbl-edit" title="Ver detalle"
            onclick="verDetalleMP('${mp.ID_MP}')">
            <i class="fas fa-eye"></i>
          </button>
          <button class="btn-tbl btn-tbl-edit" title="Configurar cantidad" id="btnCfg-${mp.ID_MP}"
            style="${enLista ? 'color:var(--accent-success);' : ''}"
            ${!activo ? 'disabled' : ''}
            onclick="abrirModalCantidad('${mp.ID_MP}','${(mp.NOMBRE||'').replace(/'/g,'')}')">
            <i class="fas fa-sliders-h"></i>
          </button>
        </div>
      </div>`;
  }).join('');
}

function filtrarMP() {
  const val = (document.getElementById('buscador-mp')?.value || '').toLowerCase();
  document.querySelectorAll('.mp-row').forEach(row => {
    row.style.display = row.textContent.toLowerCase().includes(val) ? '' : 'none';
  });
}

function toggleIngrediente(id_mp) {
  const checkbox = document.querySelector(`#mp-row-${id_mp} input[type="checkbox"]`);
  if (!checkbox) return;

  if (checkbox.checked) {
    abrirModalCantidad(id_mp, document.querySelector(`#mp-row-${id_mp} .mp-row-name`)?.innerText || '');
  } else {
    quitarIngrediente(id_mp);
  }
}

function quitarIngrediente(id_mp) {
  window.relacionRecetaTemporales = window.relacionRecetaTemporales.filter(
    i => String(i.ID_MP) !== String(id_mp)
  );

  /* Desmarcar checkbox */
  const cb = document.querySelector(`#mp-row-${id_mp} input[type="checkbox"]`);
  if (cb) cb.checked = false;

  /* Reset botón config */
  const btnCfg = document.getElementById(`btnCfg-${id_mp}`);
  if (btnCfg) btnCfg.style.color = '';

  _renderListaIngredientes();
  recalcularCostoTotal();
  _validarRecetaCompleta();
}

function verDetalleMP(id_mp) {
  const data = Array.isArray(window.APP_CACHE?.CAT_MATERIA_PRIMA)
    ? window.APP_CACHE.CAT_MATERIA_PRIMA
    : [];
  const row = data.find(x => String(x.ID_MP) === String(id_mp));
  if (!row) return;

  window.currentSheet = 'CAT_MATERIA_PRIMA';
  openModal('edit', row);
}

/* ─── SubModal Cantidad ─── */
function abrirModalCantidad(id_mp, nombre) {
  const subModal = document.getElementById('modalCantidadMP');
  if (!subModal) return;

  document.getElementById('mp_nombre_label').innerText = nombre || 'Ingrediente';
  document.getElementById('mp_id').value = id_mp;

  poblarSelect('mp_unidad', 'LST_UNIDADES', 'ID_UNIDAD', 'ABREVIATURA');

  /* Precargar si ya existe */
  const existente = window.relacionRecetaTemporales.find(r => String(r.ID_MP) === String(id_mp));
  const cantEl  = document.getElementById('mp_cantidad');
  const uniEl   = document.getElementById('mp_unidad');
  const instEl  = document.getElementById('mp_instrucciones');

  if (existente) {
    if (cantEl) cantEl.value = existente.CANTIDAD;
    if (uniEl)  uniEl.value  = existente.ID_UNIDAD;
    if (instEl) instEl.value = existente.INSTRUCCIONES || '';
  } else {
    if (cantEl) cantEl.value = '';
    if (uniEl)  uniEl.value  = '';
    if (instEl) instEl.value = '';
  }

  subModal.classList.add('open');
}

function cerrarModalCantidad() {
  const sub = document.getElementById('modalCantidadMP');
  if (sub) sub.classList.remove('open');
}

function confirmarIngrediente() {
  const id_mp   = document.getElementById('mp_id')?.value || '';
  const unidad  = document.getElementById('mp_unidad')?.value || '';
  const cantidad = parseFloat(document.getElementById('mp_cantidad')?.value || 0);
  const instruc  = document.getElementById('mp_instrucciones')?.value || '';

  if (!id_mp || !unidad || !isFinite(cantidad) || cantidad <= 0) {
    showToast('Completa unidad y cantidad', 'error');
    return;
  }

  const mpList = Array.isArray(window.APP_CACHE?.CAT_MATERIA_PRIMA)
    ? window.APP_CACHE.CAT_MATERIA_PRIMA
    : [];
  const mp = mpList.find(x => String(x.ID_MP) === String(id_mp));
  if (!mp) { showToast('Ingrediente no encontrado', 'error'); return; }

  const costoUnitario = parseFloat(mp.COSTO_CALCULADO || 0);
  const costoUsado    = costoUnitario * cantidad;

  const idx = window.relacionRecetaTemporales.findIndex(r => String(r.ID_MP) === String(id_mp));
  const item = {
    ID_MP:         id_mp,
    NOMBRE:        mp.NOMBRE || '',
    ID_UNIDAD:     unidad,
    CANTIDAD:      cantidad,
    INSTRUCCIONES: instruc,
    COSTO_IMP_USADO: isNaN(costoUsado) ? 0 : costoUsado,
  };

  if (idx !== -1) {
    window.relacionRecetaTemporales[idx] = item;
  } else {
    window.relacionRecetaTemporales.push(item);
  }

  cerrarModalCantidad();

  /* Marcar checkbox y botón */
  const cb = document.querySelector(`#mp-row-${id_mp} input[type="checkbox"]`);
  if (cb) cb.checked = true;
  const btnCfg = document.getElementById(`btnCfg-${id_mp}`);
  if (btnCfg) btnCfg.style.color = 'var(--accent-success)';

  _renderListaIngredientes();
  recalcularCostoTotal();
  _validarRecetaCompleta();
}

function _renderListaIngredientes() {
  const tbody = document.getElementById('ingredientes-body');
  if (!tbody) return;

  const lista = window.relacionRecetaTemporales || [];

  if (lista.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="mini-tbl-empty">Sin ingredientes configurados</td></tr>';
    return;
  }

  tbody.innerHTML = lista.map((item, i) => `
    <tr>
      <td style="font-weight:600; color:var(--text-primary);">${item.NOMBRE}</td>
      <td style="font-family:var(--mono); color:#60a5fa;">${item.CANTIDAD}</td>
      <td style="color:var(--text-secondary);">${item.ID_UNIDAD}</td>
      <td style="font-family:var(--mono); color:#60a5fa;">${formatCurrency(item.COSTO_IMP_USADO)}</td>
      <td>
        <button class="btn-tbl btn-tbl-del" onclick="eliminarRelacionIngrediente(${i})" title="Quitar">
          <i class="fas fa-times"></i>
        </button>
      </td>
    </tr>`).join('');
}

function eliminarRelacionIngrediente(i) {
  const item = window.relacionRecetaTemporales[i];
  if (item) quitarIngrediente(item.ID_MP);
}

function recalcularCostoTotal() {
  const total = (window.relacionRecetaTemporales || [])
    .reduce((acc, r) => acc + (parseFloat(r.COSTO_IMP_USADO) || 0), 0);

  const el = document.getElementById('receta_costo_total');
  if (el) el.value = formatCurrency(total);
}

function _validarRecetaCompleta() {
  const lista = window.relacionRecetaTemporales || [];
  const btn   = document.getElementById('btnFinalizarReceta');
  if (btn) btn.disabled = lista.length === 0;
}

async function guardarRecetaCompleta() {
  const base   = window.recetaBaseTemp || {};
  const detalle = window.relacionRecetaTemporales || [];

  if (!base.bp || !base.variante || detalle.length === 0) {
    showToast('⚠️ Faltan datos base o ingredientes', 'error');
    return;
  }

  const activo = document.getElementById('receta_activo')?.value || '1';

  const payload = {
    action: 'save_receta_completa',
    tablas_a_refrescar: ['CAT_RECETAS','REL_RECETA_MP'],
    header: {
      ID_BP:      base.bp,
      ID_VARIANTE: base.variante,
      PORCIONES:  base.porciones,
      ACTIVO:     activo,
    },
    items: detalle.map(i => ({
      ID_MP:         i.ID_MP,
      ID_UNIDAD:     i.ID_UNIDAD,
      CANTIDAD:      i.CANTIDAD,
      INSTRUCCIONES: i.INSTRUCCIONES || '',
      COSTO_IMP_USADO: i.COSTO_IMP_USADO,
    })),
  };

  try {
    closeModal();
    showLoader('Guardando receta completa...');

    const res    = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
    const result = await res.json();

    if (result.status !== 'success') throw new Error(result.message);

    if (result.multiTablas) {
      Object.entries(result.multiTablas).forEach(([t,d]) => { window.APP_CACHE[t] = d; });
    }

    window.recetaBaseTemp           = {};
    window.relacionRecetaTemporales = [];

    window.currentSheet = 'CAT_RECETAS';
    catRefresh();
    showToast('✅ Receta guardada correctamente');

  } catch (e) {
    console.error('[CAT] guardarRecetaCompleta:', e);
    showToast('❌ Error al guardar receta: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}
