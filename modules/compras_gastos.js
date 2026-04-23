/* =====================================================
   MÓDULO: COMPRAS Y GASTOS — /modules/compras_gastos.js
   TIPO: MÓDULO TRANSACCIONAL (ET2)
   
   Gestiona: Órdenes de Compra, Registro de Gastos,
             Historial, Proveedores, Reportes, Pro-Planeación.
   
   Depende de: state.js, ui_feedback.js, helpers.js,
               table_engine.js, crud.js
   ===================================================== */

/* ═══════════════════════════════════════════════════
   ESTADO DEL MÓDULO
═══════════════════════════════════════════════════ */
window._CG = {
  panel: null,
  section: null,
  sub: null,
  ordenTemp: null,      /* cabecera temporal de OC */
  detItems: [],         /* items temporales de detalle OC */
  provModal: null,      /* modo del modal de proveedores: 'add' | 'edit' */
  provEditing: null,    /* proveedor en edición */
  IVA_DEFAULT: 0.16,
};

/* ═══════════════════════════════════════════════════
   ENTRY POINT — llamado por router.js
═══════════════════════════════════════════════════ */
async function renderComprasGastos(panel, section = null, sub = null) {
  window._CG.panel   = panel;
  window._CG.section = section;
  window._CG.sub     = sub;

  /* Cargar datos si no están en cache */
  if (!window.APP_CACHE.CAT_PROVEEDORES || !window.APP_CACHE.TRX_ORDEN_COMPRA) {
    await _cgCargarDatos();
  }

  /* Restaurar temp de localStorage */
  _cgRestaurarTemp();

  /* Renderizar estructura base */
  _cgRenderShell();

  /* Navegar a sección inicial */
  if (section) {
    _cgNavigateTo(section, sub);
  } else {
    _cgRenderInfoView();
  }

  /* Registrar refresh handler */
  window.CURRENT_MODULE_REFRESH = () => _cgNavigateTo(window._CG.section || 'info');
}

/* ─────────────────────────────────────────────────────
   CARGA DE DATOS
───────────────────────────────────────────────────── */
async function _cgCargarDatos() {
  try {
    showLoader('Cargando módulo de Compras y Gastos…');
    const res    = await fetch(API_URL + '?v=' + Date.now());
    const result = await res.json();
    if (!result.data) throw new Error('Respuesta inválida');
    window.APP_CACHE = Object.assign(window.APP_CACHE || {}, result.data);
    window.cgLoaded  = true;
    window.catLoaded = true;
    window.lstLoaded = true;
  } catch (e) {
    showToast('❌ Error cargando datos: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ─────────────────────────────────────────────────────
   RESTAURAR TEMP DESDE LOCALSTORAGE
───────────────────────────────────────────────────── */
function _cgRestaurarTemp() {
  try {
    const saved = localStorage.getItem(window.OC_TEMP_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      window._CG.ordenTemp = parsed.header || null;
      window._CG.detItems  = parsed.items  || [];
    }
  } catch(_) {
    window._CG.ordenTemp = null;
    window._CG.detItems  = [];
  }
}

function _cgGuardarTemp() {
  try {
    localStorage.setItem(window.OC_TEMP_KEY, JSON.stringify({
      header: window._CG.ordenTemp,
      items:  window._CG.detItems,
      ts: Date.now()
    }));
  } catch(_) {}
}

function _cgLimpiarTemp() {
  window._CG.ordenTemp = null;
  window._CG.detItems  = [];
  try { localStorage.removeItem(window.OC_TEMP_KEY); } catch(_) {}
}

/* ─────────────────────────────────────────────────────
   SHELL — estructura base del panel
───────────────────────────────────────────────────── */
function _cgRenderShell() {
  window._CG.panel.insertAdjacentHTML('beforeend', `
    <div class="cg-wrap" id="cg-wrap">
      <div class="cg-module-header">
        <div class="cg-module-icon">
          <i class="fas fa-shopping-cart"></i>
        </div>
        <div class="cg-module-titles">
          <div class="cg-module-title">Compras y Gastos</div>
          <div class="cg-module-sub">Gestión de compras de insumos y gastos operativos del negocio</div>
        </div>
        <div class="cg-header-actions" id="cg-header-actions"></div>
      </div>

      <!-- Alerta de pendientes -->
      <div class="cg-alert-pending" id="cg-alert-pending" style="display:none">
        <i class="fas fa-exclamation-triangle"></i>
        <span id="cg-alert-text">Tienes 1 orden de compra sin terminar</span>
        <button onclick="_cgNavigateTo('orden_compra','pendientes')">Ver pendientes</button>
      </div>

      <!-- Área dinámica (info o sección activa) -->
      <div id="cg-dynamic-area"></div>

      <!-- Subnav principal -->
      <div class="cg-subnav" id="cg-subnav"></div>

      <!-- Contenido de la sección -->
      <div class="cg-content" id="cg-content"></div>
    </div>
  `);

  /* Renderizar subnav */
  _cgRenderSubnav();

  /* Mostrar alerta si hay pendiente */
  _cgCheckPendientes();
}

/* ─────────────────────────────────────────────────────
   SUBNAV — 6 opciones principales
───────────────────────────────────────────────────── */
const CG_SECTIONS = [
  { id:'orden_compra', icon:'fa-cart-plus',       label:'Orden de Compra',    badge: null },
  { id:'gasto',        icon:'fa-receipt',          label:'Registrar Gasto',    badge: null },
  { id:'historial',    icon:'fa-history',          label:'Historial OC y RG',  badge: null },
  { id:'proveedores',  icon:'fa-truck',            label:'Proveedores',         badge: null },
  { id:'reportes',     icon:'fa-chart-bar',        label:'Reportes',            badge: null },
  { id:'pro',          icon:'fa-wand-magic-sparkles', label:'PRO ✨',          badge: 'soon' },
];

function _cgRenderSubnav() {
  const el = document.getElementById('cg-subnav');
  if (!el) return;

  /* Contar pendiente para badge */
  const hasPending = !!window._CG.ordenTemp;

  el.innerHTML = CG_SECTIONS.map(s => `
    <button class="cg-nav-btn ${s.badge === 'soon' ? 'cg-nav-soon' : ''}"
            data-section="${s.id}"
            onclick="_cgNavigateTo('${s.id}')">
      <i class="fas ${s.icon}"></i>
      <span>${s.label}</span>
      ${s.id === 'orden_compra' && hasPending ? '<span class="cg-nav-badge">!</span>' : ''}
      ${s.badge === 'soon' ? '<span class="cg-nav-tag">Próx.</span>' : ''}
    </button>
  `).join('');
}

/* ─────────────────────────────────────────────────────
   NAVIGATE TO SECTION
───────────────────────────────────────────────────── */
function _cgNavigateTo(section, sub = null) {
  window._CG.section = section;
  window._CG.sub     = sub;

  /* Actualizar active en subnav */
  document.querySelectorAll('.cg-nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.section === section);
  });

  /* Ocultar area dinámica (info) */
  const dynArea = document.getElementById('cg-dynamic-area');
  if (dynArea) dynArea.innerHTML = '';

  /* Limpiar y renderizar contenido */
  const content = document.getElementById('cg-content');
  if (!content) return;
  content.innerHTML = '';

  switch (section) {
    case 'orden_compra': _cgRenderOrdenCompraSection(content, sub); break;
    case 'gasto':        _cgRenderGastoSection(content);            break;
    case 'historial':    _cgRenderHistorialSection(content);         break;
    case 'proveedores':  _cgRenderProveedoresSection(content);       break;
    case 'reportes':     _cgRenderReportesSection(content);          break;
    case 'pro':          _cgRenderProSection(content);               break;
    default:             _cgRenderInfoView();                        break;
  }
}

/* ═══════════════════════════════════════════════════
   INFO VIEW — Tarjetas informativas del módulo
═══════════════════════════════════════════════════ */
function _cgRenderInfoView() {
  const dynArea = document.getElementById('cg-dynamic-area');
  if (!dynArea) return;

  dynArea.innerHTML = `
    <div class="cg-info-grid">
      <!-- CARD 1: Orden de Compra -->
      <div class="cg-info-card cg-info-card--compra">
        <div class="cg-info-card-header">
          <div class="cg-info-card-icon"><i class="fas fa-cart-plus"></i></div>
          <div>
            <div class="cg-info-card-title">Orden de Compra</div>
            <div class="cg-info-card-subtitle">Entrada de Activos</div>
          </div>
        </div>
        <div class="cg-info-card-body">
          <div class="cg-info-section">
            <div class="cg-info-label">DEFINICIÓN</div>
            <div class="cg-info-text">Transacción de <strong>incremento patrimonial</strong>. Afecta el balance general antes que el estado de resultados.</div>
          </div>
          <div class="cg-info-section">
            <div class="cg-info-label">IDENTIFICADOR</div>
            <div class="cg-info-text">Entrada <strong>física de bienes</strong> al almacén.</div>
          </div>
          <div class="cg-info-section">
            <div class="cg-info-label">AFECTACIÓN CONTABLE</div>
            <ul class="cg-info-list">
              <li><strong>Inventario:</strong> MP para venta o materia prima (harina, azúcar)</li>
              <li><strong>Activo Fijo:</strong> Uso del negocio (maquinaria, equipo)</li>
            </ul>
          </div>
          <div class="cg-info-section">
            <div class="cg-info-label">CONTROL DE STOCK</div>
            <ul class="cg-info-list">
              <li>✔ Unidad de medida</li>
              <li>✔ Cantidad</li>
              <li>✔ Almacén destino (obligatorio)</li>
            </ul>
          </div>
        </div>
        <button class="cg-info-card-action" onclick="_cgNavigateTo('orden_compra')">
          <i class="fas fa-arrow-right"></i> Ir a Orden de Compra
        </button>
      </div>

      <!-- CARD 2: Registro de Gasto -->
      <div class="cg-info-card cg-info-card--gasto">
        <div class="cg-info-card-header">
          <div class="cg-info-card-icon cg-info-card-icon--gasto"><i class="fas fa-receipt"></i></div>
          <div>
            <div class="cg-info-card-title">Registro de Gasto</div>
            <div class="cg-info-card-subtitle">Salida Operativa</div>
          </div>
        </div>
        <div class="cg-info-card-body">
          <div class="cg-info-section">
            <div class="cg-info-label">DEFINICIÓN</div>
            <div class="cg-info-text">Transacción de <strong>consumo inmediato</strong>. No hay recuperación del bien, solo la prestación de un servicio o pago necesario.</div>
          </div>
          <div class="cg-info-section">
            <div class="cg-info-label">IDENTIFICADOR</div>
            <div class="cg-info-text">Desembolso <strong>sin contrapartida física</strong> almacenable.</div>
          </div>
          <div class="cg-info-section">
            <div class="cg-info-label">AFECTACIÓN CONTABLE</div>
            <div class="cg-info-text">Directo a cuentas de <strong>egresos/gastos</strong> (Costo de ventas o Gastos administrativos).</div>
          </div>
          <div class="cg-info-section">
            <div class="cg-info-label">CONTROL DE STOCK</div>
            <div class="cg-info-text" style="color:var(--accent-danger)">
              ✘ No existe. No usa productos ni almacenes.
            </div>
          </div>
        </div>
        <button class="cg-info-card-action cg-info-card-action--gasto" onclick="_cgNavigateTo('gasto')">
          <i class="fas fa-arrow-right"></i> Ir a Registrar Gasto
        </button>
      </div>
    </div>

    <!-- TABLA COMPARATIVA -->
    <div class="cg-comparison-wrap">
      <div class="cg-comparison-title">
        <i class="fas fa-table"></i> Cuadro Comparativo
      </div>
      <div class="tbl-wrap cg-comparison-table">
        <div class="tbl-scroll">
          <table>
            <thead>
              <tr>
                <th>Característica</th>
                <th><i class="fas fa-cart-plus"></i> Orden de Compra</th>
                <th><i class="fas fa-receipt"></i> Registro de Gasto</th>
              </tr>
            </thead>
            <tbody>
              ${[
                ['Resultado físico',   'Entrada al almacén',        'Consumo de servicio'],
                ['Destino',           'Inventario / Activo fijo',   'Gasto (resultado)'],
                ['Valorización',      'Costo + impuestos',          'Valor del pago'],
                ['Control de stock',  '✔ Sí',                       '✘ No'],
                ['Uso de productos',  '✔ Sí (materia prima)',        '✘ No'],
                ['Ejemplo',           'Compra de harina',           'Pago de renta'],
                ['Tipo de transacción','Estructurada (cabecera+detalle)','Simple (registro único)'],
              ].map(([car, oc, rg]) => `
                <tr>
                  <td><strong>${car}</strong></td>
                  <td>${oc}</td>
                  <td>${rg}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- IMPORTANCIA ARQUITECTÓNICA -->
    <div class="cg-arch-note">
      <i class="fas fa-info-circle"></i>
      <div>
        <strong>Importancia Arquitectónica:</strong> Esta separación es vital para que el sistema sepa si debe llamar
        al <em>Módulo de Inventarios</em> (Orden de Compra) o al <em>Módulo de Tesorería/Cuentas por Pagar</em> (Gasto).
        El inventario solo se mueve al finalizar una Orden de Compra — los gastos nunca tocan el stock.
      </div>
    </div>
  `;
}

/* ═══════════════════════════════════════════════════
   CHECK PENDIENTES
═══════════════════════════════════════════════════ */
function _cgCheckPendientes() {
  const alertEl = document.getElementById('cg-alert-pending');
  const textEl  = document.getElementById('cg-alert-text');
  if (!alertEl) return;

  if (window._CG.ordenTemp) {
    const prov = window._CG.ordenTemp.NOMBRE_PROVEEDOR || 'Sin proveedor';
    alertEl.style.display = 'flex';
    if (textEl) textEl.textContent = `⚠️ Tienes una orden de compra sin finalizar (${prov})`;
  } else {
    alertEl.style.display = 'none';
  }
}

/* ═══════════════════════════════════════════════════
   SECCIÓN 1 — ORDEN DE COMPRA
═══════════════════════════════════════════════════ */
function _cgRenderOrdenCompraSection(container, sub) {
  if (sub === 'nueva') {
    _cgRenderNuevaCompra(container);
    return;
  }
  if (sub === 'pendientes') {
    _cgRenderPendientes(container);
    return;
  }

  /* Sub-opciones de Orden de Compra */
  const hasPending = !!window._CG.ordenTemp;

  container.innerHTML = `
    <div class="cg-section-header">
      <div class="cg-section-icon"><i class="fas fa-cart-plus"></i></div>
      <div>
        <div class="cg-section-title">Orden de Compra</div>
        <div class="cg-section-desc">Registra la entrada de materia prima y activos al inventario</div>
      </div>
    </div>

    <div class="cg-sub-options">
      <div class="cg-sub-option" onclick="_cgNavigateTo('orden_compra','nueva')">
        <div class="cg-sub-opt-icon cg-sub-opt-icon--blue">
          <i class="fas fa-plus-circle"></i>
        </div>
        <div class="cg-sub-opt-body">
          <div class="cg-sub-opt-title">Nueva Compra</div>
          <div class="cg-sub-opt-desc">Registra una nueva orden de compra con detalle de insumos</div>
        </div>
        <div class="cg-sub-opt-arrow"><i class="fas fa-chevron-right"></i></div>
      </div>

      <div class="cg-sub-option ${hasPending ? 'cg-sub-option--warn' : ''}" onclick="_cgNavigateTo('orden_compra','pendientes')">
        <div class="cg-sub-opt-icon cg-sub-opt-icon--amber">
          <i class="fas fa-clock"></i>
          ${hasPending ? '<span class="cg-opt-badge">1</span>' : ''}
        </div>
        <div class="cg-sub-opt-body">
          <div class="cg-sub-opt-title">
            Compras Pendientes
            ${hasPending ? '<span class="cg-warn-chip">Sin finalizar</span>' : ''}
          </div>
          <div class="cg-sub-opt-desc">
            ${hasPending
              ? 'Tienes órdenes iniciadas sin terminar — retoma desde aquí'
              : 'No hay órdenes pendientes en este momento'}
          </div>
        </div>
        <div class="cg-sub-opt-arrow"><i class="fas fa-chevron-right"></i></div>
      </div>
    </div>

    <!-- Últimas órdenes (resumen rápido) -->
    <div class="cg-recent-wrap">
      <div class="cg-recent-title">Últimas órdenes de compra</div>
      ${_cgRenderRecentOC()}
    </div>
  `;
}

function _cgRenderRecentOC() {
  const ocs = (window.APP_CACHE.TRX_ORDEN_COMPRA || []).slice(-5).reverse();
  if (!ocs.length) return '<div class="cg-empty-hint">Aún no hay órdenes de compra registradas.</div>';

  return `
    <div class="tbl-wrap" style="margin-top:0">
      <div class="tbl-scroll">
        <table>
          <thead><tr>
            <th>Folio</th><th>Proveedor</th><th>Almacén</th><th>Total</th><th>Estado</th><th>Fecha</th>
          </tr></thead>
          <tbody>
            ${ocs.map(oc => {
              const prov = _cgGetProvName(oc.ID_PROVEEDOR);
              const alm  = _cgGetAlmName(oc.ID_ALMACEN);
              const est  = oc.ID_ESTADOPRO || 'PROCESADO';
              return `<tr>
                <td><code>${oc.ID_OCOMPRA || '—'}</code></td>
                <td>${prov}</td>
                <td>${alm}</td>
                <td>${_cgFmt(oc.TOTAL_OC)}</td>
                <td><span class="cg-estado-chip" style="${_cgEstadoStyle(est)}">${est}</span></td>
                <td>${_cgFmtDate(oc.FECHA_ALTA)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/* ─────────────────────────────────────────────────────
   NUEVA COMPRA — Formulario multi-paso
───────────────────────────────────────────────────── */
function _cgRenderNuevaCompra(container) {
  const step = window._CG.ordenTemp ? 2 : 1;

  container.innerHTML = `
    <!-- Breadcrumb interno -->
    <div class="cg-back-bar">
      <button class="cg-back-btn" onclick="_cgNavigateTo('orden_compra')">
        <i class="fas fa-arrow-left"></i> Orden de Compra
      </button>
      <span class="cg-back-sep">/</span>
      <span>Nueva Compra</span>
    </div>

    <!-- Step indicator -->
    <div class="cg-steps">
      <div class="cg-step ${step >= 1 ? 'active' : ''} ${step > 1 ? 'done' : ''}">
        <div class="cg-step-num">${step > 1 ? '<i class="fas fa-check"></i>' : '1'}</div>
        <div class="cg-step-label">Datos de la Orden</div>
      </div>
      <div class="cg-step-line ${step > 1 ? 'done' : ''}"></div>
      <div class="cg-step ${step >= 2 ? 'active' : ''}">
        <div class="cg-step-num">2</div>
        <div class="cg-step-label">Detalle de Insumos</div>
      </div>
    </div>

    <div id="cg-oc-form-area"></div>
  `;

  if (step === 1) {
    _cgRenderOCStep1();
  } else {
    _cgRenderOCStep2();
  }
}

function _cgRenderOCStep1() {
  const area  = document.getElementById('cg-oc-form-area');
  if (!area) return;

  const provs = (window.APP_CACHE.CAT_PROVEEDORES || []).filter(p => p.ACTIVO == 1 || p.ACTIVO === '1' || p.ACTIVO === true);
  const gastos = (window.APP_CACHE.LST_TIPO_GASTO || []).filter(g => g.ACTIVO == 1 || g.ACTIVO === '1' || g.ACTIVO === true);
  const alms   = (window.APP_CACHE.LST_ALMACENES  || []).filter(a => a.ACTIVO == 1 || a.ACTIVO === '1' || a.ACTIVO === true);

  area.innerHTML = `
    <div class="cg-form-card">
      <div class="cg-form-card-title">
        <i class="fas fa-clipboard-list"></i> Paso 1 — Datos de la Orden
      </div>
      <div class="cg-form-grid">

        <div class="field-group">
          <label class="field-label">Proveedor</label>
          <select class="field-input" id="oc-proveedor">
            <option value="">General / Sin proveedor</option>
            ${provs.map(p => `<option value="${p.ID_PROVEEDOR}">${p.NOMBRE}</option>`).join('')}
          </select>
          <div class="field-hint">Opcional — deja en blanco si es compra directa</div>
        </div>

        <div class="field-group required">
          <label class="field-label">Tipo de Gasto <span class="req-star">*</span></label>
          <select class="field-input" id="oc-tipo-gasto" onchange="_cgValidarStep1()">
            <option value="">Seleccione tipo…</option>
            ${gastos.map(g => `<option value="${g.ID_TP_GASTO}">${g.NOMBRE}</option>`).join('')}
          </select>
        </div>

        <div class="field-group required">
          <label class="field-label">Almacén Destino <span class="req-star">*</span></label>
          <select class="field-input" id="oc-almacen" onchange="_cgValidarStep1()">
            <option value="">Seleccione almacén…</option>
            ${alms.map(a => `<option value="${a.ID_ALMACEN}">${a.NOMBRE}</option>`).join('')}
          </select>
        </div>

        <div class="field-group full">
          <label class="field-label">Comentarios</label>
          <textarea class="field-input" id="oc-comentario" rows="2" placeholder="Observaciones opcionales sobre esta compra…"></textarea>
        </div>

      </div>

      <div class="cg-form-actions">
        <button class="btn-modal btn-cancel" onclick="_cgNavigateTo('orden_compra')">
          Cancelar
        </button>
        <button class="btn-modal btn-save" id="oc-btn-continuar"
                onclick="_cgContinuarPaso2()" disabled>
          Continuar — Agregar insumos <i class="fas fa-arrow-right"></i>
        </button>
      </div>
    </div>
  `;

  _cgValidarStep1();
}

function _cgValidarStep1() {
  const tipoGasto = document.getElementById('oc-tipo-gasto');
  const almacen   = document.getElementById('oc-almacen');
  const btn       = document.getElementById('oc-btn-continuar');
  if (!btn) return;
  btn.disabled = !(tipoGasto?.value && almacen?.value);
}

function _cgContinuarPaso2() {
  const idProv    = document.getElementById('oc-proveedor')?.value    || '';
  const idTpGasto = document.getElementById('oc-tipo-gasto')?.value   || '';
  const idAlmacen = document.getElementById('oc-almacen')?.value      || '';
  const comentario= document.getElementById('oc-comentario')?.value   || '';

  if (!idTpGasto || !idAlmacen) {
    showToast('Completa los campos requeridos', 'error');
    return;
  }

  /* Resolver nombres para display */
  const provObj = (window.APP_CACHE.CAT_PROVEEDORES || []).find(p => p.ID_PROVEEDOR == idProv);
  const gstObj  = (window.APP_CACHE.LST_TIPO_GASTO  || []).find(g => g.ID_TP_GASTO  == idTpGasto);
  const almObj  = (window.APP_CACHE.LST_ALMACENES   || []).find(a => a.ID_ALMACEN   == idAlmacen);

  window._CG.ordenTemp = {
    ID_PROVEEDOR:     idProv,
    NOMBRE_PROVEEDOR: provObj?.NOMBRE || 'General',
    ID_TP_GASTO:      idTpGasto,
    NOMBRE_TP_GASTO:  gstObj?.NOMBRE  || idTpGasto,
    ID_ALMACEN:       idAlmacen,
    NOMBRE_ALMACEN:   almObj?.NOMBRE  || idAlmacen,
    COMENTARIO:       comentario,
    TS_INICIO:        Date.now(),
  };
  window._CG.detItems = [];
  _cgGuardarTemp();

  /* Actualizar alerta */
  _cgCheckPendientes();
  _cgRenderSubnav();

  const formArea = document.getElementById('cg-oc-form-area');
  if (formArea) {
    /* Actualizar step indicator */
    document.querySelectorAll('.cg-step').forEach((s, i) => {
      if (i === 0) { s.classList.add('done'); s.querySelector('.cg-step-num').innerHTML = '<i class="fas fa-check"></i>'; }
      if (i === 1) s.classList.add('active');
    });
    document.querySelector('.cg-step-line')?.classList.add('done');
    _cgRenderOCStep2();
  }
}

function _cgRenderOCStep2() {
  const area = document.getElementById('cg-oc-form-area');
  if (!area) return;
  const ord = window._CG.ordenTemp || {};

  const mps = (window.APP_CACHE.CAT_MATERIA_PRIMA || []).filter(m => m.ACTIVO == 1 || m.ACTIVO === '1' || m.ACTIVO === true);

  area.innerHTML = `
    <!-- Resumen cabecera -->
    <div class="cg-oc-summary">
      <div class="cg-oc-summary-item">
        <span class="cg-oc-summary-lbl">Proveedor</span>
        <span class="cg-oc-summary-val">${ord.NOMBRE_PROVEEDOR || 'General'}</span>
      </div>
      <div class="cg-oc-summary-item">
        <span class="cg-oc-summary-lbl">Tipo de Gasto</span>
        <span class="cg-oc-summary-val">${ord.NOMBRE_TP_GASTO || '—'}</span>
      </div>
      <div class="cg-oc-summary-item">
        <span class="cg-oc-summary-lbl">Almacén</span>
        <span class="cg-oc-summary-val">${ord.NOMBRE_ALMACEN || '—'}</span>
      </div>
    </div>

    <div class="cg-form-card">
      <div class="cg-form-card-title">
        <i class="fas fa-list-ul"></i> Paso 2 — Agregar Insumos
      </div>

      <!-- Fila de adición -->
      <div class="cg-det-add-row">
        <div class="field-group" style="flex:2">
          <label class="field-label">Materia Prima</label>
          <select class="field-input" id="det-mp" onchange="_cgAutoFillCosto()">
            <option value="">Seleccione insumo…</option>
            ${mps.map(m => `<option value="${m.ID_MP}" data-costo="${m.COSTO_CALCULADO || 0}">${m.NOMBRE}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Cantidad</label>
          <input type="number" class="field-input" id="det-cantidad" min="0.01" step="0.01"
                 placeholder="0" oninput="_cgRecalcRow()">
        </div>
        <div class="field-group">
          <label class="field-label">Costo Unitario</label>
          <div class="input-with-prefix">
            <span class="input-prefix">$</span>
            <input type="number" class="field-input" id="det-costo" min="0" step="0.01"
                   placeholder="0.00" oninput="_cgRecalcRow()">
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">Subtotal</label>
          <div class="input-with-prefix readonly-wrap">
            <span class="input-prefix">$</span>
            <input type="number" class="field-input" id="det-subtotal" readonly placeholder="0.00">
          </div>
        </div>
        <div class="field-group" style="align-self:flex-end">
          <button class="btn-modal btn-save" onclick="_cgAgregarItem()" style="width:100%">
            <i class="fas fa-plus"></i> Agregar
          </button>
        </div>
      </div>

      <!-- Tabla de detalle -->
      <div class="tbl-wrap" style="margin-top:12px">
        <div class="tbl-scroll">
          <table>
            <thead>
              <tr>
                <th>Materia Prima</th>
                <th>Cantidad</th>
                <th>Costo Unitario</th>
                <th>Subtotal</th>
                <th></th>
              </tr>
            </thead>
            <tbody id="det-tbody">
              <tr><td class="tbl-empty" colspan="5">Agrega al menos un insumo para continuar</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Totales -->
      <div class="cg-totales">
        <div class="cg-total-row">
          <span>Subtotal</span>
          <span id="tot-subtotal">$0.00</span>
        </div>
        <div class="cg-total-row">
          <span>IVA (16%)</span>
          <span id="tot-iva">$0.00</span>
        </div>
        <div class="cg-total-row cg-total-final">
          <span>TOTAL</span>
          <span id="tot-total">$0.00</span>
        </div>
      </div>

      <!-- Imagen de evidencia -->
      <div class="field-group" style="max-width:340px">
        <label class="field-label">Imagen de Evidencia <span class="field-hint">(ticket, factura)</span></label>
        <div class="cg-img-upload" onclick="document.getElementById('oc-img-input').click()">
          <i class="fas fa-camera"></i>
          <span>Tomar foto o seleccionar de galería</span>
        </div>
        <input type="file" id="oc-img-input" accept="image/*" capture="environment"
               style="display:none" onchange="_cgPreviewImg(this,'oc-img-preview')">
        <img id="oc-img-preview" style="display:none;max-width:200px;margin-top:8px;border-radius:8px">
      </div>

      <div class="cg-form-actions">
        <button class="btn-modal btn-cancel" onclick="_cgLimpiarTemp();_cgNavigateTo('orden_compra')">
          <i class="fas fa-trash-alt"></i> Cancelar y descartar
        </button>
        <button class="btn-modal btn-cancel" onclick="_cgGuardarComoGastoPendiente()">
          <i class="fas fa-pause"></i> Guardar como Pendiente
        </button>
        <button class="btn-modal btn-save" id="oc-btn-guardar" onclick="_cgGuardarCompra()" disabled>
          <i class="fas fa-save"></i> Finalizar Compra
        </button>
      </div>
    </div>
  `;

  /* Renderizar items existentes si los hay */
  _cgRenderDetTable();
}

/* Autofill de costo al seleccionar MP */
function _cgAutoFillCosto() {
  const sel  = document.getElementById('det-mp');
  const opt  = sel?.options[sel.selectedIndex];
  const cost = parseFloat(opt?.dataset?.costo || 0);
  const inpC = document.getElementById('det-costo');
  if (inpC && cost > 0) inpC.value = cost.toFixed(2);
  _cgRecalcRow();
}

function _cgRecalcRow() {
  const qty  = parseFloat(document.getElementById('det-cantidad')?.value || 0);
  const cost = parseFloat(document.getElementById('det-costo')?.value     || 0);
  const sub  = qty * cost;
  const inp  = document.getElementById('det-subtotal');
  if (inp) inp.value = sub > 0 ? sub.toFixed(2) : '';
}

function _cgAgregarItem() {
  const sel    = document.getElementById('det-mp');
  const idMP   = sel?.value;
  const mpName = sel?.options[sel.selectedIndex]?.text;
  const qty    = parseFloat(document.getElementById('det-cantidad')?.value || 0);
  const cost   = parseFloat(document.getElementById('det-costo')?.value    || 0);

  if (!idMP || qty <= 0 || cost < 0) {
    showToast('Completa: materia prima, cantidad y costo', 'error');
    return;
  }

  const subtotal = qty * cost;
  window._CG.detItems.push({ ID_MP: idMP, MP_NOMBRE: mpName, CANTIDAD: qty, COSTO_UNITARIO: cost, SUBTOTAL: subtotal });

  /* Reset fila */
  if (sel) sel.value = '';
  const qtyEl  = document.getElementById('det-cantidad');
  const costEl = document.getElementById('det-costo');
  const subEl  = document.getElementById('det-subtotal');
  if (qtyEl)  qtyEl.value  = '';
  if (costEl) costEl.value = '';
  if (subEl)  subEl.value  = '';

  _cgRenderDetTable();
  _cgGuardarTemp();
}

function _cgEliminarItem(idx) {
  window._CG.detItems.splice(idx, 1);
  _cgRenderDetTable();
  _cgGuardarTemp();
}

function _cgRenderDetTable() {
  const tbody = document.getElementById('det-tbody');
  if (!tbody) return;
  const items = window._CG.detItems;

  if (!items.length) {
    tbody.innerHTML = '<tr><td class="tbl-empty" colspan="5">Agrega al menos un insumo para continuar</td></tr>';
    _cgActualizarTotales(0);
    const btn = document.getElementById('oc-btn-guardar');
    if (btn) btn.disabled = true;
    return;
  }

  tbody.innerHTML = items.map((it, i) => `
    <tr>
      <td>${it.MP_NOMBRE}</td>
      <td>${it.CANTIDAD}</td>
      <td>${_cgFmt(it.COSTO_UNITARIO)}</td>
      <td><strong>${_cgFmt(it.SUBTOTAL)}</strong></td>
      <td>
        <button class="btn-tbl-del" onclick="_cgEliminarItem(${i})" title="Quitar">
          <i class="fas fa-times"></i>
        </button>
      </td>
    </tr>
  `).join('');

  const subtotal = items.reduce((s, it) => s + (it.SUBTOTAL || 0), 0);
  _cgActualizarTotales(subtotal);

  const btn = document.getElementById('oc-btn-guardar');
  if (btn) btn.disabled = false;
}

function _cgActualizarTotales(subtotal) {
  const iva   = subtotal * window._CG.IVA_DEFAULT;
  const total = subtotal + iva;

  const elSub   = document.getElementById('tot-subtotal');
  const elIva   = document.getElementById('tot-iva');
  const elTotal = document.getElementById('tot-total');

  if (elSub)   elSub.textContent   = _cgFmt(subtotal);
  if (elIva)   elIva.textContent   = _cgFmt(iva);
  if (elTotal) elTotal.textContent = _cgFmt(total);
}

function _cgPreviewImg(input, previewId) {
  const file    = input?.files?.[0];
  const preview = document.getElementById(previewId);
  if (!file || !preview) return;
  const reader = new FileReader();
  reader.onload = e => { preview.src = e.target.result; preview.style.display = 'block'; };
  reader.readAsDataURL(file);
}

function _cgGuardarComoGastoPendiente() {
  _cgGuardarTemp();
  _cgCheckPendientes();
  _cgRenderSubnav();
  showToast('⏳ Orden guardada como pendiente — puedes retomar desde "Compras Pendientes"', 'info');
  _cgNavigateTo('orden_compra');
}

async function _cgGuardarCompra() {
  const items = window._CG.detItems;
  const ord   = window._CG.ordenTemp;

  if (!items.length || !ord) {
    showToast('Agrega al menos un insumo', 'error');
    return;
  }

  /* Calcular totales */
  const subtotal = items.reduce((s, it) => s + (it.SUBTOTAL || 0), 0);
  const impuesto = subtotal * window._CG.IVA_DEFAULT;
  const total    = subtotal + impuesto;

  /* Imagen opcional */
  let imagenB64 = '';
  const imgInput = document.getElementById('oc-img-input');
  if (imgInput?.files?.[0]) {
    try {
      imagenB64 = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onloadend = () => res(r.result || '');
        r.onerror   = () => rej(new Error('Error leyendo imagen'));
        r.readAsDataURL(imgInput.files[0]);
      });
    } catch(_) {}
  }

  const payload = {
    action:  'insertar_orden_compra',
    header: {
      ID_PROVEEDOR: ord.ID_PROVEEDOR  || '',
      ID_TP_GASTO:  ord.ID_TP_GASTO,
      ID_ALMACEN:   ord.ID_ALMACEN,
      SUBTOTAL:     subtotal.toFixed(2),
      IMPUESTO:     impuesto.toFixed(2),
      TOTAL_OC:     total.toFixed(2),
      COMENTARIO:   ord.COMENTARIO    || '',
      IMAGEN_OC_BASE64: imagenB64,
    },
    items: items.map(it => ({
      ID_MP:         it.ID_MP,
      CANTIDAD:      it.CANTIDAD,
      COSTO_UNITARIO:it.COSTO_UNITARIO,
      SUBTOTAL:      it.SUBTOTAL,
    })),
  };

  try {
    showLoader('Guardando orden de compra y actualizando inventario…');
    const res    = await fetch(API_URL, { method:'POST', body: JSON.stringify(payload) });
    const result = await res.json();
    if (result.status !== 'success') throw new Error(result.message || 'Error desconocido');

    /* Actualizar cache */
    if (result.data) window.APP_CACHE = Object.assign(window.APP_CACHE || {}, result.data);

    _cgLimpiarTemp();
    _cgCheckPendientes();
    _cgRenderSubnav();

    showToast('✅ Orden de compra registrada y stock actualizado', 'success');
    _cgNavigateTo('orden_compra');
  } catch (e) {
    showToast('❌ Error: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ─────────────────────────────────────────────────────
   PENDIENTES — Órdenes sin finalizar (localStorage)
───────────────────────────────────────────────────── */
function _cgRenderPendientes(container) {
  const ord    = window._CG.ordenTemp;
  const items  = window._CG.detItems;
  const hasPending = !!ord;

  container.innerHTML = `
    <div class="cg-back-bar">
      <button class="cg-back-btn" onclick="_cgNavigateTo('orden_compra')">
        <i class="fas fa-arrow-left"></i> Orden de Compra
      </button>
      <span class="cg-back-sep">/</span>
      <span>Compras Pendientes</span>
    </div>

    <div class="cg-section-header">
      <div class="cg-section-icon" style="background:rgba(245,158,11,0.15);color:#f59e0b">
        <i class="fas fa-clock"></i>
      </div>
      <div>
        <div class="cg-section-title">Compras Pendientes</div>
        <div class="cg-section-desc">Órdenes de compra iniciadas y no finalizadas</div>
      </div>
    </div>

    ${hasPending ? `
      <div class="cg-pending-card">
        <div class="cg-pending-card-header">
          <div class="cg-pending-badge"><i class="fas fa-exclamation-triangle"></i> En progreso</div>
          <div class="cg-pending-ts">Iniciada: ${_cgFmtDate(ord.TS_INICIO)}</div>
        </div>
        <div class="cg-pending-detail-grid">
          <div><span class="cg-pd-label">Proveedor</span><span class="cg-pd-val">${ord.NOMBRE_PROVEEDOR || 'General'}</span></div>
          <div><span class="cg-pd-label">Tipo Gasto</span><span class="cg-pd-val">${ord.NOMBRE_TP_GASTO || '—'}</span></div>
          <div><span class="cg-pd-label">Almacén</span><span class="cg-pd-val">${ord.NOMBRE_ALMACEN || '—'}</span></div>
          <div><span class="cg-pd-label">Insumos</span><span class="cg-pd-val">${items.length} capturado(s)</span></div>
        </div>
        ${items.length ? `
          <div class="cg-pending-items">
            ${items.map(it => `<div class="cg-pending-item">
              <span>${it.MP_NOMBRE}</span>
              <span>${it.CANTIDAD} × ${_cgFmt(it.COSTO_UNITARIO)} = <strong>${_cgFmt(it.SUBTOTAL)}</strong></span>
            </div>`).join('')}
          </div>
        ` : '<div class="cg-empty-hint">Aún sin insumos capturados en esta orden</div>'}
        <div class="cg-pending-actions">
          <button class="btn-modal btn-cancel" onclick="_cgLimpiarTemp();_cgCheckPendientes();_cgRenderSubnav();_cgNavigateTo('orden_compra')">
            <i class="fas fa-trash-alt"></i> Descartar
          </button>
          <button class="btn-modal btn-save" onclick="_cgNavigateTo('orden_compra','nueva')">
            <i class="fas fa-play"></i> Reanudar Orden
          </button>
        </div>
      </div>
    ` : `
      <div class="cg-empty-state">
        <i class="fas fa-check-circle"></i>
        <div>No hay órdenes pendientes</div>
        <div class="cg-empty-sub">Todas las órdenes han sido finalizadas correctamente</div>
        <button class="btn-modal btn-save" onclick="_cgNavigateTo('orden_compra','nueva')">
          <i class="fas fa-plus"></i> Nueva Compra
        </button>
      </div>
    `}
  `;
}

/* ═══════════════════════════════════════════════════
   SECCIÓN 2 — REGISTRAR GASTO
═══════════════════════════════════════════════════ */
function _cgRenderGastoSection(container) {
  const gastos = (window.APP_CACHE.LST_TIPO_GASTO  || []).filter(g => g.ACTIVO == 1 || g.ACTIVO === '1' || g.ACTIVO === true);
  const provs  = (window.APP_CACHE.CAT_PROVEEDORES || []).filter(p => p.ACTIVO == 1 || p.ACTIVO === '1' || p.ACTIVO === true);

  container.innerHTML = `
    <div class="cg-section-header">
      <div class="cg-section-icon cg-section-icon--gasto">
        <i class="fas fa-receipt"></i>
      </div>
      <div>
        <div class="cg-section-title">Registrar Gasto</div>
        <div class="cg-section-desc">Registra salidas operativas que no afectan el inventario</div>
      </div>
    </div>

    <div class="cg-form-card">
      <div class="cg-form-card-title">
        <i class="fas fa-edit"></i> Datos del Gasto
      </div>
      <div class="cg-form-grid">

        <div class="field-group required">
          <label class="field-label">Tipo de Gasto <span class="req-star">*</span></label>
          <select class="field-input" id="gasto-tipo" onchange="_cgValidarGasto()">
            <option value="">Seleccione tipo…</option>
            ${gastos.map(g => `<option value="${g.ID_TP_GASTO}">${g.NOMBRE}</option>`).join('')}
          </select>
        </div>

        <div class="field-group required">
          <label class="field-label">Método de Pago <span class="req-star">*</span></label>
          <select class="field-input" id="gasto-metodo" onchange="_cgValidarGasto()">
            <option value="">Seleccione método…</option>
            ${METODOS_PAGO.map(m => `<option value="${m.valor}">${m.label}</option>`).join('')}
          </select>
        </div>

        <div class="field-group required">
          <label class="field-label">Monto <span class="req-star">*</span></label>
          <div class="input-with-prefix">
            <span class="input-prefix">$</span>
            <input type="number" class="field-input" id="gasto-monto" min="0.01" step="0.01"
                   placeholder="0.00" oninput="_cgValidarGasto()">
          </div>
        </div>

        <div class="field-group">
          <label class="field-label">Referencia de Pago</label>
          <input type="text" class="field-input" id="gasto-referencia" placeholder="Folio, ticket, transferencia…">
          <div class="field-hint">Opcional</div>
        </div>

        <div class="field-group full">
          <label class="field-label">Descripción</label>
          <textarea class="field-input" id="gasto-descripcion" rows="2"
                    placeholder="¿En qué se utilizó este gasto?"></textarea>
        </div>

        <div class="field-group">
          <label class="field-label">Proveedor / Acreedor</label>
          <select class="field-input" id="gasto-proveedor">
            <option value="">Sin proveedor específico</option>
            ${provs.map(p => `<option value="${p.ID_PROVEEDOR}">${p.NOMBRE}</option>`).join('')}
          </select>
          <div class="field-hint">Opcional</div>
        </div>

        <div class="field-group">
          <label class="field-label">Imagen de Evidencia</label>
          <div class="cg-img-upload" onclick="document.getElementById('gasto-img-input').click()">
            <i class="fas fa-camera"></i>
            <span>Tomar foto o seleccionar de galería</span>
          </div>
          <input type="file" id="gasto-img-input" accept="image/*" capture="environment"
                 style="display:none" onchange="_cgPreviewImg(this,'gasto-img-preview')">
          <img id="gasto-img-preview" style="display:none;max-width:200px;margin-top:8px;border-radius:8px">
        </div>

      </div>

      <div class="cg-form-actions">
        <button class="btn-modal btn-cancel" onclick="_cgNavigateTo('historial')">
          Ver historial
        </button>
        <button class="btn-modal btn-save" id="gasto-btn-guardar"
                onclick="_cgGuardarGasto()" disabled>
          <i class="fas fa-save"></i> Guardar Gasto
        </button>
      </div>
    </div>
  `;
}

function _cgValidarGasto() {
  const tipo   = document.getElementById('gasto-tipo')?.value;
  const metodo = document.getElementById('gasto-metodo')?.value;
  const monto  = parseFloat(document.getElementById('gasto-monto')?.value || 0);
  const btn    = document.getElementById('gasto-btn-guardar');
  if (btn) btn.disabled = !(tipo && metodo && monto > 0);
}

async function _cgGuardarGasto() {
  const idTipo     = document.getElementById('gasto-tipo')?.value        || '';
  const metodo     = document.getElementById('gasto-metodo')?.value      || '';
  const monto      = parseFloat(document.getElementById('gasto-monto')?.value || 0);
  const referencia = document.getElementById('gasto-referencia')?.value  || '';
  const descripcion= document.getElementById('gasto-descripcion')?.value || '';
  const idProv     = document.getElementById('gasto-proveedor')?.value   || '';

  if (!idTipo || !metodo || monto <= 0) {
    showToast('Completa los campos requeridos', 'error');
    return;
  }

  let imagenB64 = '';
  const imgInput = document.getElementById('gasto-img-input');
  if (imgInput?.files?.[0]) {
    try {
      imagenB64 = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onloadend = () => res(r.result || '');
        r.onerror   = () => rej(new Error('Error'));
        r.readAsDataURL(imgInput.files[0]);
      });
    } catch(_) {}
  }

  const payload = {
    action:           'insertar_gasto',
    tabla:            'TRX_REGISTRO_GASTO',
    ID_TP_GASTO:      idTipo,
    MONTO:            monto.toFixed(2),
    METODO_PAGO:      metodo,
    REFERENCIA_PAGO:  referencia,
    DESCRIPCION:      descripcion,
    ID_PROVEEDOR:     idProv,
    IMAGEN_RG_BASE64: imagenB64,
  };

  try {
    showLoader('Registrando gasto…');
    const res    = await fetch(API_URL, { method:'POST', body: JSON.stringify(payload) });
    const result = await res.json();
    if (result.status !== 'success') throw new Error(result.message || 'Error desconocido');
    if (result.data) window.APP_CACHE = Object.assign(window.APP_CACHE || {}, result.data);
    showToast('✅ Gasto registrado correctamente', 'success');
    _cgNavigateTo('historial');
  } catch(e) {
    showToast('❌ Error: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ═══════════════════════════════════════════════════
   SECCIÓN 3 — HISTORIAL OC y RG
═══════════════════════════════════════════════════ */
function _cgRenderHistorialSection(container) {
  container.innerHTML = `
    <div class="cg-section-header">
      <div class="cg-section-icon" style="background:rgba(99,179,237,0.12);color:var(--accent)">
        <i class="fas fa-history"></i>
      </div>
      <div>
        <div class="cg-section-title">Historial de Compras y Gastos</div>
        <div class="cg-section-desc">Registro completo de órdenes de compra y gastos operativos</div>
      </div>
    </div>

    <!-- Filtros -->
    <div class="cg-filter-bar">
      <div class="field-group">
        <label class="field-label">Tipo</label>
        <select class="field-input" id="hist-tipo" onchange="_cgFiltrarHistorial()">
          <option value="">Todos</option>
          <option value="OC">Orden de Compra</option>
          <option value="RG">Registro de Gasto</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label">Estado</label>
        <select class="field-input" id="hist-estado" onchange="_cgFiltrarHistorial()">
          <option value="">Todos</option>
          <option value="PROCESADO">Procesado</option>
          <option value="PENDIENTE">Pendiente</option>
          <option value="CANCELADO">Cancelado</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label">Buscar</label>
        <div class="search-box" style="background:var(--card-bg)">
          <i class="fas fa-search"></i>
          <input type="text" id="hist-search" placeholder="Proveedor, descripción…" oninput="_cgFiltrarHistorial()">
        </div>
      </div>
    </div>

    <div id="hist-table-wrap">
      ${_cgBuildHistorialTable()}
    </div>
  `;
}

function _cgBuildHistorialTable(filtroTipo = '', filtroEstado = '', busqueda = '') {
  const ocs    = (window.APP_CACHE.TRX_ORDEN_COMPRA    || []).map(r => ({ ...r, _tipo:'OC' }));
  const gastos = (window.APP_CACHE.TRX_REGISTRO_GASTO  || []).map(r => ({ ...r, _tipo:'RG' }));

  let todos = [...ocs, ...gastos].sort((a, b) => {
    return new Date(b.FECHA_ALTA || 0) - new Date(a.FECHA_ALTA || 0);
  });

  if (filtroTipo)   todos = todos.filter(r => r._tipo === filtroTipo);
  if (filtroEstado) todos = todos.filter(r => (r.ID_ESTADOPRO || '').includes(filtroEstado));
  if (busqueda) {
    const q = busqueda.toLowerCase();
    todos = todos.filter(r =>
      (r.DESCRIPCION || '').toLowerCase().includes(q) ||
      _cgGetProvName(r.ID_PROVEEDOR).toLowerCase().includes(q)
    );
  }

  if (!todos.length) return '<div class="cg-empty-state"><i class="fas fa-inbox"></i><div>Sin registros que coincidan</div></div>';

  return `
    <div class="tbl-wrap">
      <div class="tbl-scroll">
        <table>
          <thead>
            <tr>
              <th>Tipo</th>
              <th>Folio</th>
              <th>Proveedor / Descripción</th>
              <th>Total / Monto</th>
              <th>Estado</th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            ${todos.map(r => {
              const isOC = r._tipo === 'OC';
              const folio = isOC ? (r.ID_OCOMPRA || '—') : (r.ID_RGASTO || '—');
              const desc  = isOC ? _cgGetProvName(r.ID_PROVEEDOR) : (r.DESCRIPCION || _cgGetTpGasto(r.ID_TP_GASTO));
              const monto = isOC ? _cgFmt(r.TOTAL_OC) : _cgFmt(r.MONTO);
              const est   = r.ID_ESTADOPRO || 'PROCESADO';
              return `<tr>
                <td><span class="cg-tipo-chip ${isOC ? 'cg-tipo-oc' : 'cg-tipo-rg'}">${isOC ? '🛒 OC' : '💸 RG'}</span></td>
                <td><code>${folio}</code></td>
                <td>${desc}</td>
                <td><strong>${monto}</strong></td>
                <td><span class="cg-estado-chip" style="${_cgEstadoStyle(est)}">${est}</span></td>
                <td>${_cgFmtDate(r.FECHA_ALTA)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function _cgFiltrarHistorial() {
  const tipo    = document.getElementById('hist-tipo')?.value    || '';
  const estado  = document.getElementById('hist-estado')?.value  || '';
  const busqueda= document.getElementById('hist-search')?.value  || '';
  const wrap    = document.getElementById('hist-table-wrap');
  if (wrap) wrap.innerHTML = _cgBuildHistorialTable(tipo, estado, busqueda);
}

/* ═══════════════════════════════════════════════════
   SECCIÓN 4 — PROVEEDORES
═══════════════════════════════════════════════════ */
function _cgRenderProveedoresSection(container) {
  const provs = window.APP_CACHE.CAT_PROVEEDORES || [];

  container.innerHTML = `
    <div class="cg-section-header">
      <div class="cg-section-icon" style="background:rgba(79,209,197,0.12);color:var(--accent-sub)">
        <i class="fas fa-truck"></i>
      </div>
      <div>
        <div class="cg-section-title">Proveedores</div>
        <div class="cg-section-desc">Directorio y datos fiscales de tus proveedores</div>
      </div>
      <div style="margin-left:auto">
        <button class="btn-add" onclick="_cgAbrirProvModal('add')">
          <i class="fas fa-plus"></i> Nuevo Proveedor
        </button>
      </div>
    </div>

    <div class="table-toolbar">
      <div class="search-box">
        <i class="fas fa-search"></i>
        <input type="text" id="prov-search" placeholder="Buscar proveedor…" oninput="_cgFiltrarProveedores()">
      </div>
    </div>

    <div class="tbl-wrap" id="prov-table-wrap">
      ${_cgBuildProvTable(provs)}
    </div>
  `;
}

function _cgBuildProvTable(provs) {
  if (!provs.length) return '<div class="cg-empty-state"><i class="fas fa-truck"></i><div>Sin proveedores registrados</div><div class="cg-empty-sub">Agrega tu primer proveedor</div></div>';

  return `
    <div class="tbl-scroll">
      <table>
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Contacto</th>
            <th>Teléfono</th>
            <th>Email</th>
            <th>Crédito (días)</th>
            <th>Moneda</th>
            <th>Estado</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${provs.map(p => `<tr>
            <td><strong>${p.NOMBRE || '—'}</strong></td>
            <td>${p.CONTACTO || '—'}</td>
            <td>${p.TELEFONO || '—'}</td>
            <td>${p.EMAIL    || '—'}</td>
            <td>${p.DIASCREDITO || 0}</td>
            <td>${p.MONEDA || 'MXN'}</td>
            <td><span class="${(p.ACTIVO == 1 || p.ACTIVO === '1' || p.ACTIVO === true) ? 'chip-on' : 'chip-off'}">${(p.ACTIVO == 1 || p.ACTIVO === '1' || p.ACTIVO === true) ? 'ACTIVO' : 'INACTIVO'}</span></td>
            <td>
              <div class="tbl-actions">
                <button class="btn-tbl-edit" onclick="_cgAbrirProvModal('edit',${JSON.stringify(p).replace(/"/g,'&quot;')})" title="Editar">
                  <i class="fas fa-pencil-alt"></i>
                </button>
                <button class="btn-tbl-del" onclick="_cgEliminarProveedor('${p.ID_PROVEEDOR}')" title="Eliminar">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function _cgFiltrarProveedores() {
  const q     = (document.getElementById('prov-search')?.value || '').toLowerCase();
  const provs = (window.APP_CACHE.CAT_PROVEEDORES || []).filter(p =>
    (p.NOMBRE    || '').toLowerCase().includes(q) ||
    (p.CONTACTO  || '').toLowerCase().includes(q) ||
    (p.EMAIL     || '').toLowerCase().includes(q)
  );
  const wrap = document.getElementById('prov-table-wrap');
  if (wrap) wrap.innerHTML = _cgBuildProvTable(provs);
}

function _cgAbrirProvModal(mode, prov = null) {
  window._CG.provModal   = mode;
  window._CG.provEditing = prov;

  const titulo = mode === 'add' ? 'Nuevo Proveedor' : 'Editar Proveedor';
  const p      = prov || {};

  const modalHead = document.getElementById('modalTitle');
  const modalBody = document.getElementById('formInputs');
  const modalFoot = document.getElementById('modalFooter');
  const modal     = document.getElementById('formModal');
  if (!modal || !modalHead || !modalBody || !modalFoot) return;

  modal.dataset.mode = mode;
  window.currentSheet = 'CAT_PROVEEDORES';
  modalHead.textContent = titulo;

  modalBody.innerHTML = `
    <div class="form-grid-2">
      <div class="field-group full">
        <label class="field-label">Nombre Comercial <span class="req-star">*</span></label>
        <input type="text" class="field-input" name="NOMBRE" value="${p.NOMBRE || ''}" placeholder="Ej. Harinas del Valle">
      </div>
      <div class="field-group">
        <label class="field-label">Contacto</label>
        <input type="text" class="field-input" name="CONTACTO" value="${p.CONTACTO || ''}" placeholder="Nombre del vendedor">
      </div>
      <div class="field-group">
        <label class="field-label">Teléfono</label>
        <input type="text" class="field-input" name="TELEFONO" value="${p.TELEFONO || ''}" placeholder="55 1234 5678">
      </div>
      <div class="field-group">
        <label class="field-label">Email</label>
        <input type="text" class="field-input" name="EMAIL" value="${p.EMAIL || ''}" placeholder="contacto@proveedor.com">
      </div>
      <div class="field-group">
        <label class="field-label">Razón Social</label>
        <input type="text" class="field-input" name="RAZONSOCIAL" value="${p.RAZONSOCIAL || ''}">
      </div>
      <div class="field-group">
        <label class="field-label">RFC</label>
        <input type="text" class="field-input" name="RFC" value="${p.RFC || ''}" style="text-transform:uppercase">
      </div>
      <div class="field-group">
        <label class="field-label">Moneda</label>
        <select class="field-input" name="MONEDA">
          <option value="MXN" ${p.MONEDA==='MXN'?'selected':''}>MXN — Peso Mexicano</option>
          <option value="USD" ${p.MONEDA==='USD'?'selected':''}>USD — Dólar</option>
          <option value="EUR" ${p.MONEDA==='EUR'?'selected':''}>EUR — Euro</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label">Días de Crédito</label>
        <input type="number" class="field-input" name="DIASCREDITO" value="${p.DIASCREDITO || 0}" min="0" max="365">
      </div>
      <div class="field-group full">
        <label class="field-label">Dirección</label>
        <textarea class="field-input" name="DIRECCION" rows="2">${p.DIRECCION || ''}</textarea>
      </div>
      <div class="field-group full">
        <label class="field-label">Google Maps Link</label>
        <input type="text" class="field-input" name="GOOGLE_MAPS_LINK" value="${p.GOOGLE_MAPS_LINK || ''}" placeholder="https://maps.google.com/…">
      </div>
      <div class="field-group full">
        <label class="field-label">Notas</label>
        <textarea class="field-input" name="NOTAS" rows="2">${p.NOTAS || ''}</textarea>
      </div>
      <div class="field-group">
        <label class="field-label">Estado</label>
        <select class="field-input" name="ACTIVO">
          <option value="1" ${(p.ACTIVO == 1 || p.ACTIVO === '1' || p.ACTIVO === true || !p.ID_PROVEEDOR) ? 'selected':''}>Activo</option>
          <option value="0" ${(p.ACTIVO == 0 || p.ACTIVO === '0' || p.ACTIVO === false) ? 'selected':''}>Inactivo</option>
        </select>
      </div>
      ${mode === 'edit' ? `<input type="hidden" name="ID_PROVEEDOR" value="${p.ID_PROVEEDOR}">` : ''}
    </div>
  `;

  modalFoot.innerHTML = `
    <button class="btn-modal btn-cancel" onclick="closeModal()">Cancelar</button>
    <button class="btn-modal btn-save" onclick="_cgGuardarProveedor()">
      <i class="fas fa-save"></i> ${mode === 'add' ? 'Registrar' : 'Actualizar'}
    </button>
  `;

  modal.classList.add('active');
}

async function _cgGuardarProveedor() {
  const modal  = document.getElementById('formModal');
  const inputs = document.getElementById('formInputs');
  if (!modal || !inputs) return;

  const obj = {};
  inputs.querySelectorAll('input,select,textarea').forEach(el => {
    if (el.name) obj[el.name] = el.value?.trim() ?? '';
  });

  if (!obj.NOMBRE) { showToast('El nombre del proveedor es requerido', 'error'); return; }

  obj.tabla  = 'CAT_PROVEEDORES';
  obj.action = window._CG.provModal === 'edit' ? 'update' : 'insertar';
  obj.tablas_a_refrescar = ['CAT_PROVEEDORES'];

  try {
    closeModal();
    showLoader('Guardando proveedor…');
    const res    = await fetch(API_URL, { method:'POST', body: JSON.stringify(obj) });
    const result = await res.json();
    if (result.status !== 'success') throw new Error(result.message || 'Error');
    if (result.data) window.APP_CACHE = Object.assign(window.APP_CACHE || {}, result.data);
    showToast(window._CG.provModal === 'edit' ? '✅ Proveedor actualizado' : '✅ Proveedor registrado');
    _cgNavigateTo('proveedores');
  } catch(e) {
    showToast('❌ Error: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

async function _cgEliminarProveedor(id) {
  if (!confirm('¿Eliminar este proveedor? Esta acción no se puede deshacer.')) return;
  try {
    showLoader('Eliminando…');
    const res    = await fetch(API_URL, { method:'POST', body: JSON.stringify({ action:'delete', tabla:'CAT_PROVEEDORES', ID_PROVEEDOR: id, tablas_a_refrescar:['CAT_PROVEEDORES'] }) });
    const result = await res.json();
    if (result.status !== 'success') throw new Error(result.message || 'Error');
    if (result.data) window.APP_CACHE = Object.assign(window.APP_CACHE || {}, result.data);
    showToast('🗑️ Proveedor eliminado');
    _cgNavigateTo('proveedores');
  } catch(e) {
    showToast('❌ Error: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ═══════════════════════════════════════════════════
   SECCIÓN 5 — REPORTES
═══════════════════════════════════════════════════ */
function _cgRenderReportesSection(container) {
  const ocs    = window.APP_CACHE.TRX_ORDEN_COMPRA   || [];
  const gastos = window.APP_CACHE.TRX_REGISTRO_GASTO || [];

  const totalCompras = ocs.reduce((s,r)    => s + (parseFloat(r.TOTAL_OC) || 0), 0);
  const totalGastos  = gastos.reduce((s,r) => s + (parseFloat(r.MONTO)    || 0), 0);
  const totalEgresos = totalCompras + totalGastos;

  container.innerHTML = `
    <div class="cg-section-header">
      <div class="cg-section-icon" style="background:rgba(139,92,246,0.12);color:#8b5cf6">
        <i class="fas fa-chart-bar"></i>
      </div>
      <div>
        <div class="cg-section-title">Reportes de Compras y Gastos</div>
        <div class="cg-section-desc">Análisis y resumen operativo</div>
      </div>
    </div>

    <!-- KPIs -->
    <div class="cg-report-kpis">
      <div class="cg-report-kpi cg-kpi--blue">
        <div class="cg-kpi-label">Total Compras</div>
        <div class="cg-kpi-value">${_cgFmt(totalCompras)}</div>
        <div class="cg-kpi-sub">${ocs.length} órdenes</div>
      </div>
      <div class="cg-report-kpi cg-kpi--red">
        <div class="cg-kpi-label">Total Gastos Operativos</div>
        <div class="cg-kpi-value">${_cgFmt(totalGastos)}</div>
        <div class="cg-kpi-sub">${gastos.length} registros</div>
      </div>
      <div class="cg-report-kpi cg-kpi--purple">
        <div class="cg-kpi-label">Total Egresos</div>
        <div class="cg-kpi-value">${_cgFmt(totalEgresos)}</div>
        <div class="cg-kpi-sub">Compras + Gastos</div>
      </div>
    </div>

    <!-- Comparativo visual -->
    <div class="cg-bar-chart-wrap">
      <div class="cg-bar-chart-title">Distribución de Egresos</div>
      ${totalEgresos > 0 ? `
        <div class="cg-bar-chart">
          <div class="cg-bar cg-bar--blue" style="width:${(totalCompras/totalEgresos*100).toFixed(1)}%">
            <span>Compras ${(totalCompras/totalEgresos*100).toFixed(1)}%</span>
          </div>
          <div class="cg-bar cg-bar--red" style="width:${(totalGastos/totalEgresos*100).toFixed(1)}%">
            <span>Gastos ${(totalGastos/totalEgresos*100).toFixed(1)}%</span>
          </div>
        </div>
      ` : '<div class="cg-empty-hint">Sin datos suficientes para el gráfico</div>'}
    </div>

    <!-- Últimas transacciones -->
    <div class="cg-comparison-title" style="margin-top:24px">
      <i class="fas fa-list"></i> Últimas transacciones
    </div>
    ${_cgBuildHistorialTable('', '', '')}
  `;
}

/* ═══════════════════════════════════════════════════
   SECCIÓN 6 — PRO PLANEACIÓN
═══════════════════════════════════════════════════ */
function _cgRenderProSection(container) {
  container.innerHTML = `
    <div class="cg-pro-container">
      <div class="cg-pro-badge">✨ Módulo PRO</div>
      <div class="cg-pro-icon"><i class="fas fa-wand-magic-sparkles"></i></div>
      <div class="cg-pro-title">PRO-Planeación Inteligente</div>
      <div class="cg-pro-desc">
        Este módulo está en desarrollo. Incluirá funciones avanzadas de análisis
        predictivo y optimización automática para tu negocio.
      </div>

      <div class="cg-pro-features">
        ${[
          { icon:'fa-brain',          label:'Predicción de Demanda',        desc:'Anticipate a las necesidades de compra basado en histórico' },
          { icon:'fa-bullseye',       label:'Optimización de Compras',       desc:'Recomendaciones automáticas de cantidad y proveedor óptimo' },
          { icon:'fa-bell',           label:'Alertas de Stock Mínimo',       desc:'Notificaciones antes de quedarte sin insumos críticos'     },
          { icon:'fa-chart-line',     label:'Análisis de Tendencias',        desc:'Identifica patrones de consumo y costo a lo largo del tiempo' },
          { icon:'fa-robot',          label:'Sugerencias Automáticas',       desc:'IA que aprende del comportamiento de compra del negocio'   },
          { icon:'fa-file-invoice',   label:'Reportes Avanzados',            desc:'Dashboards ejecutivos con métricas financieras detalladas' },
        ].map(f => `
          <div class="cg-pro-feature">
            <div class="cg-pro-feature-icon"><i class="fas ${f.icon}"></i></div>
            <div>
              <div class="cg-pro-feature-title">${f.label}</div>
              <div class="cg-pro-feature-desc">${f.desc}</div>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="cg-pro-cta">
        <div class="cg-pro-cta-text">🚀 En construcción — Etapa 4</div>
      </div>
    </div>
  `;
}

/* ═══════════════════════════════════════════════════
   UTILIDADES
═══════════════════════════════════════════════════ */
function _cgFmt(n) {
  const num = parseFloat(n) || 0;
  return '$' + num.toLocaleString('es-MX', { minimumFractionDigits:2, maximumFractionDigits:2 });
}

function _cgFmtDate(d) {
  if (!d) return '—';
  try {
    const dt = new Date(d);
    if (isNaN(dt)) return String(d).slice(0,10);
    return dt.toLocaleDateString('es-MX', { year:'numeric', month:'short', day:'2-digit' });
  } catch(_) { return String(d); }
}

function _cgGetProvName(id) {
  if (!id) return 'General';
  const p = (window.APP_CACHE.CAT_PROVEEDORES || []).find(x => x.ID_PROVEEDOR == id);
  return p?.NOMBRE || id;
}

function _cgGetAlmName(id) {
  if (!id) return '—';
  const a = (window.APP_CACHE.LST_ALMACENES || []).find(x => x.ID_ALMACEN == id);
  return a?.NOMBRE || id;
}

function _cgGetTpGasto(id) {
  if (!id) return '—';
  const g = (window.APP_CACHE.LST_TIPO_GASTO || []).find(x => x.ID_TP_GASTO == id);
  return g?.NOMBRE || id;
}

function _cgEstadoStyle(estado) {
  const map = {
    BORRADOR:  'background:rgba(107,114,128,.18);color:#9ca3af',
    PENDIENTE: 'background:rgba(245,158,11,.18);color:#f59e0b',
    PROCESADO: 'background:rgba(59,130,246,.18);color:#3b82f6',
    CERRADO:   'background:rgba(16,185,129,.18);color:#10b981',
    CANCELADO: 'background:rgba(239,68,68,.18);color:#ef4444',
  };
  return map[estado] || 'background:rgba(99,102,241,.18);color:#818cf8';
}
