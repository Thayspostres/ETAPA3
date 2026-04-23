/* =====================================================
   MÓDULO: PRODUCCIÓN — /modules/produccion.js
   TIPO: MÓDULO TRANSACCIONAL (ET3)

   Gestiona: Órdenes de Producción (crear, iniciar,
             finalizar, cancelar), historial y reportes.

   Flujo de estados:
     BORRADOR (EP001) → EN_PROCESO (EP010) → FINALIZADO (EP011)
                ↓             ↓
           CANCELADO (EP005)

   Inventario: SOLO se mueve al FINALIZAR.
               CANCELAR nunca requiere reversas.

   Depende de: state.js, ui_feedback.js, helpers.js
   ===================================================== */

/* ── Estado del módulo ──────────────────────────────── */
window._PROD = {
  panel:   null,
  section: null,
  sub:     null,
};



/* ═══════════════════════════════════════════════════
   ENTRY POINT — llamado por router.js
═══════════════════════════════════════════════════ */
async function renderProduccion(panel, section, sub) {
  window._PROD.panel   = panel;
  window._PROD.section = section || null;
  window._PROD.sub     = sub     || null;

  if (!window.APP_CACHE.TRX_ORDEN_PRODUCCION) {
    await _prodCargarDatos();
  }

  _prodRenderShell();

  if (section) {
    _prodNavigateTo(section, sub);
  } else {
    _prodRenderInfoView();
  }

  window.CURRENT_MODULE_REFRESH = () =>
    _prodNavigateTo(window._PROD.section || 'info');
}

/* ─────────────────────────────────────────────────────
   CARGA DE DATOS
───────────────────────────────────────────────────── */
async function _prodCargarDatos() {
  try {
    showLoader('Cargando módulo de Producción…');
    const res    = await fetch(API_URL + '?v=' + Date.now());
    const result = await res.json();
    if (!result.data) throw new Error('Respuesta inválida');
    window.APP_CACHE = Object.assign(window.APP_CACHE || {}, result.data);
  } catch (e) {
    showToast('❌ Error cargando datos: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ─────────────────────────────────────────────────────
   SHELL
───────────────────────────────────────────────────── */
function _prodRenderShell() {
  window._PROD.panel.insertAdjacentHTML('beforeend', `
    <div class="cg-wrap" id="prod-wrap">
      <div class="cg-module-header">
        <div class="cg-module-icon" style="background:linear-gradient(135deg,#8b5cf6,#6d28d9)">
          <i class="fas fa-industry"></i>
        </div>
        <div class="cg-module-titles">
          <div class="cg-module-title">Producción</div>
          <div class="cg-module-sub">Transforma materia prima en productos terminados</div>
        </div>
      </div>

      <div class="cg-alert-pending" id="prod-alert" style="display:none">
        <i class="fas fa-exclamation-triangle"></i>
        <span id="prod-alert-text">Tienes producciones pendientes</span>
        <button onclick="_prodNavigateTo('pendientes')">Ver pendientes</button>
      </div>

      <div id="prod-dynamic-area"></div>
      <div class="cg-subnav" id="prod-subnav"></div>
      <div class="cg-content" id="prod-content"></div>
    </div>
  `);

  _prodRenderSubnav();
  _prodCheckAlertas();
}

/* ─────────────────────────────────────────────────────
   SUBNAV
───────────────────────────────────────────────────── */
const PROD_SECTIONS = [
  { id: 'nueva',      icon: 'fa-plus-circle',  label: 'Nueva Producción' },
  { id: 'pendientes', icon: 'fa-clock',         label: 'Pendientes'       },
  { id: 'historial',  icon: 'fa-history',       label: 'Historial'        },
  { id: 'reportes',   icon: 'fa-chart-bar',     label: 'Reportes'         },
];

function _prodRenderSubnav() {
  const el = document.getElementById('prod-subnav');
  if (!el) return;

  const hasPending = _prodGetPendientes().length > 0;

  el.innerHTML = PROD_SECTIONS.map(s => `
    <button class="cg-nav-btn" data-section="${s.id}" onclick="_prodNavigateTo('${s.id}')">
      <i class="fas ${s.icon}"></i>
      <span>${s.label}</span>
      ${s.id === 'pendientes' && hasPending
        ? '<span class="cg-nav-badge">' + _prodGetPendientes().length + '</span>'
        : ''}
    </button>
  `).join('');
}

/* ─────────────────────────────────────────────────────
   NAVIGATE TO
───────────────────────────────────────────────────── */
function _prodNavigateTo(section, sub) {
  window._PROD.section = section;
  window._PROD.sub     = sub || null;

  document.querySelectorAll('#prod-subnav .cg-nav-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.section === section)
  );

  const dynArea = document.getElementById('prod-dynamic-area');
  if (dynArea) dynArea.innerHTML = '';

  const content = document.getElementById('prod-content');
  if (!content) return;
  content.innerHTML = '';

  switch (section) {
    case 'nueva':      _prodRenderNueva(content, sub);    break;
    case 'pendientes': _prodRenderPendientes(content);    break;
    case 'historial':  _prodRenderHistorial(content);     break;
    case 'reportes':   _prodRenderReportes(content);      break;
    default:           _prodRenderInfoView();              break;
  }
}

/* ─────────────────────────────────────────────────────
   ALERTAS
───────────────────────────────────────────────────── */
function _prodCheckAlertas() {
  const alertEl = document.getElementById('prod-alert');
  const textEl  = document.getElementById('prod-alert-text');
  if (!alertEl) return;

  const pendientes = _prodGetPendientes();
  if (pendientes.length > 0) {
    alertEl.style.display = 'flex';
    if (textEl) textEl.textContent =
      '⚠️ Tienes ' + pendientes.length + ' producción(es) pendiente(s) sin finalizar';
  } else {
    alertEl.style.display = 'none';
  }
}

function _prodGetPendientes() {
  const ops = window.APP_CACHE.TRX_ORDEN_PRODUCCION || [];
  return ops.filter(op =>
    op.ID_ESTADOPRO === 'EP001' || op.ID_ESTADOPRO === 'EP010'
  );
}

/* ═══════════════════════════════════════════════════
   INFO VIEW — tarjetas informativas
═══════════════════════════════════════════════════ */
function _prodRenderInfoView() {
  const dynArea = document.getElementById('prod-dynamic-area');
  if (!dynArea) return;

  dynArea.innerHTML = `
    <div class="cg-info-grid">
      <div class="cg-info-card" style="border-top:3px solid #8b5cf6">
        <div class="cg-info-card-header">
          <div class="cg-info-card-icon" style="background:rgba(139,92,246,.12);color:#8b5cf6">
            <i class="fas fa-industry"></i>
          </div>
          <div>
            <div class="cg-info-card-title">Orden de Producción</div>
            <div class="cg-info-card-subtitle">Transformación de Activos</div>
          </div>
        </div>
        <div class="cg-info-card-body">
          <div class="cg-info-section">
            <div class="cg-info-label">DEFINICIÓN</div>
            <div class="cg-info-text">Proceso que <strong>convierte materia prima</strong> en
              producto terminado listo para venta. Afecta el inventario en dos sentidos.</div>
          </div>
          <div class="cg-info-section">
            <div class="cg-info-label">CUÁNDO USARLO</div>
            <div class="cg-info-text">Cada vez que elabores productos para venta con los
              insumos comprados.</div>
          </div>
          <div class="cg-info-section">
            <div class="cg-info-label">AFECTACIÓN DE INVENTARIO</div>
            <ul class="cg-info-list">
              <li>✘ Consume materia prima (baja MP)</li>
              <li>✔ Genera producto terminado (sube PT)</li>
              <li>Solo ocurre al <strong>Finalizar</strong> la producción</li>
            </ul>
          </div>
        </div>
        <button class="cg-info-card-action" style="border-color:#8b5cf6;color:#8b5cf6"
                onclick="_prodNavigateTo('nueva')"
                onmouseenter="this.style.background='#8b5cf6';this.style.color='#fff'"
                onmouseleave="this.style.background='transparent';this.style.color='#8b5cf6'">
          <i class="fas fa-arrow-right"></i> Nueva Producción
        </button>
      </div>

      <div class="cg-info-card" style="border-top:3px solid var(--accent)">
        <div class="cg-info-card-header">
          <div class="cg-info-card-icon"><i class="fas fa-exchange-alt"></i></div>
          <div>
            <div class="cg-info-card-title">Flujo de Estados</div>
            <div class="cg-info-card-subtitle">Ciclo de vida de una producción</div>
          </div>
        </div>
        <div class="cg-info-card-body">
          ${[
            ['BORRADOR',   '#6b7280', 'Orden creada, sin efecto en inventario'],
            ['EN_PROCESO', '#8b5cf6', 'Producción iniciada, aún sin movimientos'],
            ['FINALIZADO', '#10b981', 'Completa — inventario actualizado'],
            ['CANCELADO',  '#ef4444', 'Anulada — sin efecto en inventario'],
          ].map(([nom, col, desc]) => `
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
              <span class="cg-estado-chip" style="background:${col}22;color:${col};min-width:96px;text-align:center">${nom}</span>
              <span style="font-size:12px;color:var(--text-secondary)">${desc}</span>
            </div>
          `).join('')}
        </div>
        <button class="cg-info-card-action" onclick="_prodNavigateTo('pendientes')">
          <i class="fas fa-arrow-right"></i> Ver Pendientes
        </button>
      </div>
    </div>

    <div class="cg-arch-note">
      <i class="fas fa-info-circle"></i>
      <div>
        <strong>Regla de inventario:</strong> El stock de materia prima y producto terminado
        <em>solo se actualiza al Finalizar</em> la producción. Cancelar desde cualquier estado
        previo no genera reversas — nunca hubo movimientos que revertir.
      </div>
    </div>
  `;
}

/* ═══════════════════════════════════════════════════
   SECCIÓN — NUEVA PRODUCCIÓN
═══════════════════════════════════════════════════ */
function _prodRenderNueva(container, sub) {
  if (sub === 'finalizar' && window._PROD.opEnCurso) {
    _prodRenderFinalizar(container, window._PROD.opEnCurso);
    return;
  }

  const recetas   = (window.APP_CACHE.CAT_RECETAS            || []).filter(r => r.ACTIVO == 1 || r.ACTIVO === '1');
  const variantes = (window.APP_CACHE.CAT_VARIANTES_PRODUCTO  || []).filter(v => v.ACTIVO == 1 || v.ACTIVO === '1');
  const almacenes = (window.APP_CACHE.LST_ALMACENES           || []).filter(a => a.ACTIVO == 1 || a.ACTIVO === '1');
  const productos = (window.APP_CACHE.CAT_PRODUCTOS           || []);

  container.innerHTML = `
    <div class="cg-section-header">
      <div class="cg-section-icon" style="background:rgba(139,92,246,.12);color:#8b5cf6">
        <i class="fas fa-plus-circle"></i>
      </div>
      <div>
        <div class="cg-section-title">Nueva Orden de Producción</div>
        <div class="cg-section-desc">Define qué producir, cuánto y con qué insumos</div>
      </div>
    </div>

    <div class="cg-form-card">
      <div class="cg-form-card-title">
        <i class="fas fa-clipboard-list"></i> Datos de la Orden
      </div>
      <div class="cg-form-grid">

        <div class="field-group required">
          <label class="field-label">Receta <span class="req-star">*</span></label>
          <select class="field-input" id="prod-receta" onchange="_prodOnRecetaChange()">
            <option value="">Seleccione receta…</option>
            ${recetas.map(r => {
              const prod = productos.find(p => p.ID_BP === r.ID_BP);
              return `<option value="${r.ID_RECETA}" data-porciones="${r.PORCIONES}" data-idbp="${r.ID_BP}">
                ${prod ? prod.NOMBRE : r.ID_RECETA} (${r.PORCIONES} porciones/lote)
              </option>`;
            }).join('')}
          </select>
        </div>

        <div class="field-group required">
          <label class="field-label">Variante a Producir <span class="req-star">*</span></label>
          <select class="field-input" id="prod-variante">
            <option value="">Seleccione receta primero…</option>
          </select>
        </div>

        <div class="field-group required">
          <label class="field-label">Cantidad a Producir <span class="req-star">*</span></label>
          <input type="number" class="field-input" id="prod-cantidad"
                 min="1" step="1" placeholder="Ej. 20"
                 oninput="_prodActualizarInsumos()">
        </div>

        <div class="field-group required">
          <label class="field-label">Almacén Origen (MP) <span class="req-star">*</span></label>
          <select class="field-input" id="prod-alm-origen" onchange="_prodActualizarInsumos()">
            <option value="">Seleccione almacén…</option>
            ${almacenes.map(a => `<option value="${a.ID_ALMACEN}">${a.NOMBRE}</option>`).join('')}
          </select>
        </div>

        <div class="field-group required">
          <label class="field-label">Almacén Destino (PT) <span class="req-star">*</span></label>
          <select class="field-input" id="prod-alm-destino">
            <option value="">Seleccione almacén…</option>
            ${almacenes.map(a => `<option value="${a.ID_ALMACEN}">${a.NOMBRE}</option>`).join('')}
          </select>
        </div>

        <div class="field-group full">
          <label class="field-label">Comentario</label>
          <textarea class="field-input" id="prod-comentario" rows="2"
                    placeholder="Observaciones opcionales…"></textarea>
        </div>

      </div>

      <!-- Tabla de insumos calculada -->
      <div id="prod-insumos-wrap" style="margin-top:20px"></div>

      <div class="cg-form-actions">
        <button class="btn-modal btn-cancel" onclick="_prodNavigateTo('pendientes')">
          Ver pendientes
        </button>
        <button class="btn-modal btn-cancel" id="prod-btn-borrador"
                onclick="_prodGuardarBorrador()" disabled>
          <i class="fas fa-save"></i> Guardar Borrador
        </button>
        <button class="btn-modal btn-save" id="prod-btn-iniciar"
                onclick="_prodGuardarEIniciar()" disabled>
          <i class="fas fa-play"></i> Iniciar Producción
        </button>
      </div>
    </div>
  `;
}

function _prodOnRecetaChange() {
  const sel    = document.getElementById('prod-receta');
  const idBP   = sel?.options[sel.selectedIndex]?.dataset?.idbp || '';
  const varSel = document.getElementById('prod-variante');
  if (!varSel) return;

  const variantes = (window.APP_CACHE.CAT_VARIANTES_PRODUCTO || [])
    .filter(v => v.ID_BP === idBP && (v.ACTIVO == 1 || v.ACTIVO === '1'));
  const presentaciones = window.APP_CACHE.LST_PRESENTACIONES || [];

  varSel.innerHTML = '<option value="">Seleccione variante…</option>' +
    variantes.map(v => {
      const pres = presentaciones.find(p => p.ID_PRESENTACION === v.ID_PRESENTACION);
      return `<option value="${v.ID_VARIANTE}">${pres ? pres.NOMBRE : v.ID_VARIANTE}</option>`;
    }).join('');

  _prodActualizarInsumos();
}

function _prodActualizarInsumos() {
  const idReceta  = document.getElementById('prod-receta')?.value    || '';
  const idVariante= document.getElementById('prod-variante')?.value  || '';
  const cantidad  = parseFloat(document.getElementById('prod-cantidad')?.value || 0);
  const idAlmOrig = document.getElementById('prod-alm-origen')?.value || '';
  const wrap      = document.getElementById('prod-insumos-wrap');
  if (!wrap) return;

  // Habilitar botones solo cuando los campos obligatorios están completos
  const completo = idReceta && idVariante && cantidad > 0 &&
                   document.getElementById('prod-alm-origen')?.value &&
                   document.getElementById('prod-alm-destino')?.value;
  const btnBorrador = document.getElementById('prod-btn-borrador');
  const btnIniciar  = document.getElementById('prod-btn-iniciar');
  if (btnBorrador) btnBorrador.disabled = !completo;
  if (btnIniciar)  btnIniciar.disabled  = !completo;

  if (!idReceta || cantidad <= 0) {
    wrap.innerHTML = '';
    return;
  }

  // Calcular insumos desde APP_CACHE (igual que el backend pero en cliente)
  const insumos = _prodCalcInsumos(idReceta, cantidad);
  if (!insumos.length) {
    wrap.innerHTML = '<div class="cg-empty-hint">No se encontraron ingredientes para esta receta.</div>';
    return;
  }

  let hayFaltantes = false;
  const rows = insumos.map(ins => {
    const stock     = _prodCalcStockMP(ins.ID_MP, idAlmOrig);
    const suficiente= stock >= ins.CANTIDAD_REQUERIDA;
    if (!suficiente) hayFaltantes = true;
    const semaforo  = suficiente
      ? '<span style="color:#10b981">✔</span>'
      : `<span style="color:#ef4444">✘ falta ${_prodFmt(ins.CANTIDAD_REQUERIDA - stock)}</span>`;
    return `<tr>
      <td>${ins.NOMBRE_MP}</td>
      <td>${ins.CANTIDAD_REQUERIDA.toFixed(3)}</td>
      <td>${stock.toFixed(3)}</td>
      <td>${semaforo}</td>
      <td>${_prodFmtMXN(ins.SUBTOTAL)}</td>
    </tr>`;
  });

  const totalCosto = insumos.reduce((s, i) => s + i.SUBTOTAL, 0);

  wrap.innerHTML = `
    <div class="cg-comparison-title">
      <i class="fas fa-boxes"></i> Insumos requeridos
      ${hayFaltantes
        ? '<span style="color:#f59e0b;font-size:12px;margin-left:8px">⚠️ Stock insuficiente en algunos insumos</span>'
        : '<span style="color:#10b981;font-size:12px;margin-left:8px">✔ Stock disponible</span>'}
    </div>
    <div class="tbl-wrap" style="margin-top:0">
      <div class="tbl-scroll">
        <table>
          <thead><tr>
            <th>Insumo</th><th>Requerido</th><th>Disponible</th><th>Estado</th><th>Costo est.</th>
          </tr></thead>
          <tbody>${rows.join('')}</tbody>
          <tfoot>
            <tr style="background:var(--tbl-head)">
              <td colspan="4" style="text-align:right;font-weight:700;padding:8px 12px">Costo total estimado:</td>
              <td style="font-weight:700;padding:8px 12px">${_prodFmtMXN(totalCosto)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  `;
}

/* ─────────────────────────────────────────────────────
   Calcular insumos cliente-side desde APP_CACHE
───────────────────────────────────────────────────── */
function _prodCalcInsumos(idReceta, cantidad) {
  const rels      = (window.APP_CACHE.REL_RECETA_MP  || []).filter(r => r.ID_RECETA === idReceta);
  const receta    = (window.APP_CACHE.CAT_RECETAS     || []).find(r => r.ID_RECETA === idReceta);
  const catalogoMP= window.APP_CACHE.CAT_MATERIA_PRIMA || [];

  if (!receta || !rels.length) return [];

  const porciones = parseFloat(receta.PORCIONES || 1);
  const factor    = cantidad / porciones;

  return rels.map(rel => {
    const mp       = catalogoMP.find(m => m.ID_MP === rel.ID_MP);
    const cantReq  = parseFloat(rel.CANTIDAD || 0) * factor;
    const costoUn  = parseFloat(mp?.COSTO_CALCULADO || 0);
    return {
      ID_MP:              rel.ID_MP,
      NOMBRE_MP:          mp?.NOMBRE || rel.ID_MP,
      CANTIDAD_REQUERIDA: cantReq,
      COSTO_UNITARIO:     costoUn,
      SUBTOTAL:           cantReq * costoUn,
    };
  });
}

/* ─────────────────────────────────────────────────────
   Stock MP cliente-side desde APP_CACHE.TRX_MOV_INV
───────────────────────────────────────────────────── */
function _prodCalcStockMP(idMP, idAlmacen) {
  const movs      = window.APP_CACHE.TRX_MOV_INV || [];
  const POSITIVOS = ['COMPRA', 'AJUSTE_ENTRADA', 'DEVOLUCION', 'PRODUCCION_ENTRADA'];
  const NEGATIVOS = ['PRODUCCION', 'VENTA', 'MERMA', 'AJUSTE_SALIDA', 'AJUSTE'];

  let total = 0;
  movs.forEach(m => {
    if (String(m.ID_MP) !== String(idMP)) return;
    if (idAlmacen && m.ID_ALMACEN && String(m.ID_ALMACEN) !== String(idAlmacen)) return;
    const tipo = String(m.TIPO_MOV || '').toUpperCase();
    const qty  = parseFloat(m.CANTIDAD || 0);
    if (POSITIVOS.includes(tipo))      total += Math.abs(qty);
    else if (NEGATIVOS.includes(tipo)) total -= Math.abs(qty);
  });
  return Math.max(0, total);
}

/* ─────────────────────────────────────────────────────
   ACCIONES — Guardar Borrador
───────────────────────────────────────────────────── */
async function _prodGuardarBorrador() {
  const payload = _prodBuildPayload();
  if (!payload) return;

  try {
    showLoader('Guardando borrador…');
    const res    = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
    const result = await res.json();
    if (result.status !== 'success') throw new Error(result.message);
    if (result.data) window.APP_CACHE = Object.assign(window.APP_CACHE, result.data);
    showToast('✅ Borrador guardado — puedes iniciarlo desde Pendientes', 'success');
    _prodRenderSubnav();
    _prodCheckAlertas();
    _prodNavigateTo('pendientes');
  } catch(e) {
    showToast('❌ Error: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ─────────────────────────────────────────────────────
   ACCIONES — Guardar y arrancar directamente
───────────────────────────────────────────────────── */
async function _prodGuardarEIniciar() {
  const payload = _prodBuildPayload();
  if (!payload) return;

  // Verificar faltantes primero
  const insumos   = _prodCalcInsumos(payload.ID_RECETA, payload.CANTIDAD_PLANEADA);
  const idAlmOrig = payload.ID_ALMACEN_ORIGEN;
  const faltantes = insumos.filter(ins => _prodCalcStockMP(ins.ID_MP, idAlmOrig) < ins.CANTIDAD_REQUERIDA);

  if (faltantes.length > 0) {
    const lista = faltantes.map(f => `• ${f.NOMBRE_MP}: falta ${_prodFmt(f.CANTIDAD_REQUERIDA - _prodCalcStockMP(f.ID_MP, idAlmOrig))}`).join('\n');
    if (!confirm(`⚠️ Stock insuficiente en ${faltantes.length} insumo(s):\n${lista}\n\n¿Confirmar que tienes stock físico disponible no registrado?`)) return;
    payload.confirmar_stock_bajo = 'true';
  }

  try {
    showLoader('Creando e iniciando producción…');

    // Paso 1: crear borrador
    const res1    = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
    const result1 = await res1.json();
    if (result1.status !== 'success') throw new Error(result1.message);
    const idOP = result1.id;
    if (result1.data) window.APP_CACHE = Object.assign(window.APP_CACHE, result1.data);

    // Paso 2: iniciar
    const iniciarPayload = {
      action:              'iniciar_orden_produccion',
      ID_OP:               idOP,
      confirmar_stock_bajo: payload.confirmar_stock_bajo || '',
      idempotency_key:     'INI_' + idOP + '_' + Date.now(),
    };
    const res2    = await fetch(API_URL, { method: 'POST', body: JSON.stringify(iniciarPayload) });
    const result2 = await res2.json();

    if (result2.status === 'error') throw new Error(result2.message);
    if (result2.data) window.APP_CACHE = Object.assign(window.APP_CACHE, result2.data);

    showToast('✅ Producción iniciada — finalízala cuando esté lista', 'success');
    _prodRenderSubnav();
    _prodCheckAlertas();
    _prodNavigateTo('pendientes');
  } catch(e) {
    showToast('❌ Error: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

function _prodBuildPayload() {
  const idReceta   = document.getElementById('prod-receta')?.value    || '';
  const idVariante = document.getElementById('prod-variante')?.value  || '';
  const cantidad   = parseFloat(document.getElementById('prod-cantidad')?.value || 0);
  const idAlmOrig  = document.getElementById('prod-alm-origen')?.value || '';
  const idAlmDest  = document.getElementById('prod-alm-destino')?.value|| '';
  const comentario = document.getElementById('prod-comentario')?.value || '';

  if (!idReceta || !idVariante || cantidad <= 0 || !idAlmOrig || !idAlmDest) {
    showToast('Completa todos los campos requeridos', 'error');
    return null;
  }

  return {
    action:            'crear_orden_produccion',
    ID_RECETA:         idReceta,
    ID_VARIANTE:       idVariante,
    CANTIDAD_PLANEADA: cantidad,
    ID_ALMACEN_ORIGEN: idAlmOrig,
    ID_ALMACEN_DESTINO:idAlmDest,
    COMENTARIO:        comentario,
    idempotency_key:   'OP_' + Date.now() + '_' + Math.random().toString(36).slice(2),
  };
}

/* ═══════════════════════════════════════════════════
   SECCIÓN — PANTALLA DE FINALIZAR
   (navegar aquí desde Pendientes)
═══════════════════════════════════════════════════ */
function _prodRenderFinalizar(container, op) {
  const detalle = (window.APP_CACHE.TRX_ORDEN_PRODUCCION_DET || [])
    .filter(d => d.ID_OP === op.ID_OP);

  const catalogoMP = window.APP_CACHE.CAT_MATERIA_PRIMA || [];

  container.innerHTML = `
    <div class="cg-back-bar">
      <button class="cg-back-btn" onclick="_prodNavigateTo('pendientes')">
        <i class="fas fa-arrow-left"></i> Pendientes
      </button>
      <span class="cg-back-sep">/</span>
      <span>Finalizar ${op.ID_OP}</span>
    </div>

    <div class="cg-oc-summary">
      <div class="cg-oc-summary-item">
        <span class="cg-oc-summary-lbl">Orden</span>
        <span class="cg-oc-summary-val">${op.ID_OP}</span>
      </div>
      <div class="cg-oc-summary-item">
        <span class="cg-oc-summary-lbl">Receta</span>
        <span class="cg-oc-summary-val">${_prodGetRecetaNombre(op.ID_RECETA)}</span>
      </div>
      <div class="cg-oc-summary-item">
        <span class="cg-oc-summary-lbl">Cant. Planeada</span>
        <span class="cg-oc-summary-val">${op.CANTIDAD_PLANEADA}</span>
      </div>
      <div class="cg-oc-summary-item">
        <span class="cg-oc-summary-lbl">Origen → Destino</span>
        <span class="cg-oc-summary-val">${_prodGetAlmNombre(op.ID_ALMACEN_ORIGEN)} → ${_prodGetAlmNombre(op.ID_ALMACEN_DESTINO)}</span>
      </div>
    </div>

    <div class="cg-form-card">
      <div class="cg-form-card-title">
        <i class="fas fa-check-circle"></i> Registrar Resultado
      </div>

      <!-- Consumos reales por insumo -->
      <div class="cg-comparison-title" style="margin-bottom:12px">
        <i class="fas fa-boxes"></i> Consumo real de insumos
        <span style="font-size:11px;color:var(--text-secondary);margin-left:8px">
          Ajusta si hubo variación respecto a lo planeado
        </span>
      </div>
      <div class="tbl-wrap" style="margin-top:0;margin-bottom:20px">
        <div class="tbl-scroll">
          <table>
            <thead><tr>
              <th>Insumo</th>
              <th>Requerido</th>
              <th>Consumo real</th>
            </tr></thead>
            <tbody>
              ${detalle.map(d => {
                const mp = catalogoMP.find(m => m.ID_MP === d.ID_MP);
                return `<tr>
                  <td>${mp?.NOMBRE || d.ID_MP}</td>
                  <td>${parseFloat(d.CANTIDAD_REQUERIDA || 0).toFixed(3)}</td>
                  <td>
                    <input type="number" class="field-input prod-consumo-input"
                           data-idmp="${d.ID_MP}"
                           value="${parseFloat(d.CANTIDAD_REQUERIDA || 0).toFixed(3)}"
                           min="0" step="0.001" style="width:120px">
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Cantidad producida real -->
      <div class="cg-form-grid" style="max-width:400px">
        <div class="field-group required">
          <label class="field-label">Cantidad Producida Real <span class="req-star">*</span></label>
          <input type="number" class="field-input" id="fin-cantidad-producida"
                 value="${op.CANTIDAD_PLANEADA}" min="1" step="1">
          <div class="field-hint">Puede diferir de la planeada</div>
        </div>
      </div>

      <div class="cg-form-actions">
        <button class="btn-modal btn-cancel" style="color:#ef4444;border-color:#ef4444"
                onclick="_prodCancelarOrden('${op.ID_OP}')">
          <i class="fas fa-times"></i> Cancelar Orden
        </button>
        <button class="btn-modal btn-save" onclick="_prodFinalizarOrden('${op.ID_OP}')">
          <i class="fas fa-check"></i> Finalizar Producción
        </button>
      </div>
    </div>
  `;
}

/* ─────────────────────────────────────────────────────
   ACCIÓN — Iniciar desde Pendientes
───────────────────────────────────────────────────── */
async function _prodIniciarOrden(idOP) {
  const op        = (window.APP_CACHE.TRX_ORDEN_PRODUCCION || []).find(o => o.ID_OP === idOP);
  const detalle   = (window.APP_CACHE.TRX_ORDEN_PRODUCCION_DET || []).filter(d => d.ID_OP === idOP);
  const idAlmOrig = op?.ID_ALMACEN_ORIGEN || '';

  // Verificar faltantes
  const insumos   = detalle.map(d => ({
    ID_MP: d.ID_MP, NOMBRE_MP: (window.APP_CACHE.CAT_MATERIA_PRIMA||[]).find(m=>m.ID_MP===d.ID_MP)?.NOMBRE || d.ID_MP,
    CANTIDAD_REQUERIDA: parseFloat(d.CANTIDAD_REQUERIDA||0),
  }));
  const faltantes = insumos.filter(ins => _prodCalcStockMP(ins.ID_MP, idAlmOrig) < ins.CANTIDAD_REQUERIDA);

  let confirmarStockBajo = '';
  if (faltantes.length > 0) {
    const lista = faltantes.map(f => `• ${f.NOMBRE_MP}`).join('\n');
    if (!confirm(`⚠️ Stock insuficiente en:\n${lista}\n\n¿Confirmar que tienes stock físico disponible no registrado?`)) return;
    confirmarStockBajo = 'true';
  }

  try {
    showLoader('Iniciando producción…');
    const payload = {
      action:              'iniciar_orden_produccion',
      ID_OP:               idOP,
      confirmar_stock_bajo: confirmarStockBajo,
      idempotency_key:     'INI_' + idOP + '_' + Date.now(),
    };
    const res    = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
    const result = await res.json();
    if (result.status === 'error') throw new Error(result.message);
    if (result.data) window.APP_CACHE = Object.assign(window.APP_CACHE, result.data);
    showToast('✅ Producción iniciada', 'success');
    _prodRenderSubnav();
    _prodNavigateTo('pendientes');
  } catch(e) {
    showToast('❌ Error: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ─────────────────────────────────────────────────────
   ACCIÓN — Finalizar
───────────────────────────────────────────────────── */
async function _prodFinalizarOrden(idOP) {
  const cantProducida = parseFloat(document.getElementById('fin-cantidad-producida')?.value || 0);
  if (cantProducida <= 0) {
    showToast('La cantidad producida debe ser mayor a cero', 'error');
    return;
  }

  // Recolectar consumos reales
  const consumos = [];
  document.querySelectorAll('.prod-consumo-input').forEach(inp => {
    consumos.push({ ID_MP: inp.dataset.idmp, CANTIDAD_CONSUMIDA: parseFloat(inp.value || 0) });
  });

  const payload = {
    action:             'finalizar_orden_produccion',
    ID_OP:              idOP,
    CANTIDAD_PRODUCIDA: cantProducida,
    consumos,
    idempotency_key:    'FIN_' + idOP + '_' + Date.now(),
  };

  try {
    showLoader('Finalizando producción y actualizando inventario…');
    const res    = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
    const result = await res.json();
    if (result.status !== 'success') throw new Error(result.message);
    if (result.data) window.APP_CACHE = Object.assign(window.APP_CACHE, result.data);
    showToast('✅ Producción finalizada — inventario actualizado', 'success');
    window._PROD.opEnCurso = null;
    _prodRenderSubnav();
    _prodCheckAlertas();
    _prodNavigateTo('historial');
  } catch(e) {
    showToast('❌ Error: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ─────────────────────────────────────────────────────
   ACCIÓN — Cancelar
───────────────────────────────────────────────────── */
async function _prodCancelarOrden(idOP) {
  if (!confirm('¿Cancelar esta orden de producción? El inventario no se verá afectado.')) return;

  try {
    showLoader('Cancelando…');
    const res    = await fetch(API_URL, { method: 'POST', body: JSON.stringify({
      action:    'cancelar_orden_produccion',
      ID_OP:     idOP,
      COMENTARIO:'Cancelada por el usuario desde la interfaz',
    })});
    const result = await res.json();
    if (result.status !== 'success') throw new Error(result.message);
    if (result.data) window.APP_CACHE = Object.assign(window.APP_CACHE, result.data);
    showToast('🗑️ Orden cancelada', 'success');
    window._PROD.opEnCurso = null;
    _prodRenderSubnav();
    _prodCheckAlertas();
    _prodNavigateTo('pendientes');
  } catch(e) {
    showToast('❌ Error: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ═══════════════════════════════════════════════════
   SECCIÓN — PENDIENTES
═══════════════════════════════════════════════════ */
function _prodRenderPendientes(container) {
  const pendientes = _prodGetPendientes();

  container.innerHTML = `
    <div class="cg-section-header">
      <div class="cg-section-icon" style="background:rgba(245,158,11,.12);color:#f59e0b">
        <i class="fas fa-clock"></i>
      </div>
      <div>
        <div class="cg-section-title">Producciones Pendientes</div>
        <div class="cg-section-desc">Órdenes en BORRADOR o EN_PROCESO</div>
      </div>
    </div>

    ${pendientes.length === 0 ? `
      <div class="cg-empty-state">
        <i class="fas fa-check-circle"></i>
        <div>Sin producciones pendientes</div>
        <div class="cg-empty-sub">Todas las órdenes han sido finalizadas o canceladas</div>
        <button class="btn-modal btn-save" onclick="_prodNavigateTo('nueva')">
          <i class="fas fa-plus"></i> Nueva Producción
        </button>
      </div>
    ` : pendientes.map(op => _prodRenderPendienteCard(op)).join('')}
  `;
}

function _prodRenderPendienteCard(op) {
  const esBorrador   = op.ID_ESTADOPRO === 'EP001';
  const esEnProceso  = op.ID_ESTADOPRO === 'EP010';
  const estilo       = _prodEstadoStyle(op.ID_ESTADOPRO);
  const detalle      = (window.APP_CACHE.TRX_ORDEN_PRODUCCION_DET || [])
    .filter(d => d.ID_OP === op.ID_OP);

  return `
    <div class="cg-pending-card" style="margin-bottom:16px">
      <div class="cg-pending-card-header">
        <div class="cg-pending-badge" style="${estilo}">
          ${esBorrador ? '<i class="fas fa-pencil-alt"></i> BORRADOR' : '<i class="fas fa-cog fa-spin"></i> EN PROCESO'}
        </div>
        <div class="cg-pending-ts">Creada: ${_prodFmtDate(op.FECHA_ALTA)}</div>
      </div>

      <div class="cg-pending-detail-grid">
        <div><span class="cg-pd-label">Orden</span><span class="cg-pd-val">${op.ID_OP}</span></div>
        <div><span class="cg-pd-label">Receta</span><span class="cg-pd-val">${_prodGetRecetaNombre(op.ID_RECETA)}</span></div>
        <div><span class="cg-pd-label">Cant. Planeada</span><span class="cg-pd-val">${op.CANTIDAD_PLANEADA}</span></div>
        <div><span class="cg-pd-label">Insumos</span><span class="cg-pd-val">${detalle.length} ingrediente(s)</span></div>
        <div><span class="cg-pd-label">Almacén Orig.</span><span class="cg-pd-val">${_prodGetAlmNombre(op.ID_ALMACEN_ORIGEN)}</span></div>
        <div><span class="cg-pd-label">Almacén Dest.</span><span class="cg-pd-val">${_prodGetAlmNombre(op.ID_ALMACEN_DESTINO)}</span></div>
      </div>

      <div class="cg-pending-actions">
        <button class="btn-modal btn-cancel" style="color:#ef4444;border-color:#ef4444"
                onclick="_prodCancelarOrden('${op.ID_OP}')">
          <i class="fas fa-times"></i> Cancelar
        </button>
        ${esBorrador
          ? `<button class="btn-modal btn-save" style="background:#8b5cf6;border-color:#8b5cf6"
                     onclick="_prodIniciarOrden('${op.ID_OP}')">
               <i class="fas fa-play"></i> Iniciar
             </button>`
          : `<button class="btn-modal btn-save"
                     onclick="window._PROD.opEnCurso=${JSON.stringify(op).replace(/"/g,'&quot;')};_prodRenderFinalizar(document.getElementById('prod-content'),${JSON.stringify(op).replace(/"/g,'&quot;')})">
               <i class="fas fa-check"></i> Finalizar
             </button>`
        }
      </div>
    </div>
  `;
}

/* ═══════════════════════════════════════════════════
   SECCIÓN — HISTORIAL
═══════════════════════════════════════════════════ */
function _prodRenderHistorial(container) {
  const ops = (window.APP_CACHE.TRX_ORDEN_PRODUCCION || [])
    .slice().reverse();

  container.innerHTML = `
    <div class="cg-section-header">
      <div class="cg-section-icon" style="background:rgba(99,179,237,.12);color:var(--accent)">
        <i class="fas fa-history"></i>
      </div>
      <div>
        <div class="cg-section-title">Historial de Producciones</div>
        <div class="cg-section-desc">Todas las órdenes registradas</div>
      </div>
    </div>

    <div class="cg-filter-bar">
      <div class="field-group">
        <label class="field-label">Estado</label>
        <select class="field-input" id="hist-prod-estado" onchange="_prodFiltrarHistorial()">
          <option value="">Todos</option>
          <option value="EP001">Borrador</option>
          <option value="EP010">En Proceso</option>
          <option value="EP011">Finalizado</option>
          <option value="EP005">Cancelado</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label">Buscar</label>
        <div class="search-box" style="background:var(--card-bg)">
          <i class="fas fa-search"></i>
          <input type="text" id="hist-prod-busq" placeholder="Receta, folio…"
                 oninput="_prodFiltrarHistorial()">
        </div>
      </div>
    </div>

    <div id="prod-hist-wrap">
      ${_prodBuildHistTable(ops)}
    </div>
  `;
}

function _prodBuildHistTable(ops) {
  if (!ops.length) return '<div class="cg-empty-state"><i class="fas fa-inbox"></i><div>Sin registros</div></div>';

  const ESTADO_LABEL = {
    EP001: 'BORRADOR',
    EP010: 'EN_PROCESO',
    EP011: 'FINALIZADO',
    EP005: 'CANCELADO',
  };

  return `
    <div class="tbl-wrap">
      <div class="tbl-scroll">
        <table>
          <thead><tr>
            <th>Folio</th>
            <th>Receta</th>
            <th>Planeado</th>
            <th>Producido</th>
            <th>Costo/ud</th>
            <th>Estado</th>
            <th>Fecha</th>
          </tr></thead>
          <tbody>
            ${ops.map(op => `<tr>
              <td><code>${op.ID_OP}</code></td>
              <td>${_prodGetRecetaNombre(op.ID_RECETA)}</td>
              <td>${op.CANTIDAD_PLANEADA || '—'}</td>
              <td>${op.CANTIDAD_PRODUCIDA || '—'}</td>
              <td>${op.COSTO_UNITARIO_RESULTANTE ? _prodFmtMXN(op.COSTO_UNITARIO_RESULTANTE) : '—'}</td>
              <td><span class="cg-estado-chip" style="${_prodEstadoStyle(op.ID_ESTADOPRO)}">
                ${ESTADO_LABEL[op.ID_ESTADOPRO] || op.ID_ESTADOPRO}
              </span></td>
              <td>${_prodFmtDate(op.FECHA_ALTA)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function _prodFiltrarHistorial() {
  const estado = document.getElementById('hist-prod-estado')?.value || '';
  const busq   = (document.getElementById('hist-prod-busq')?.value || '').toLowerCase();

  let ops = (window.APP_CACHE.TRX_ORDEN_PRODUCCION || []).slice().reverse();
  if (estado) ops = ops.filter(o => o.ID_ESTADOPRO === estado);
  if (busq)   ops = ops.filter(o =>
    (o.ID_OP || '').toLowerCase().includes(busq) ||
    _prodGetRecetaNombre(o.ID_RECETA).toLowerCase().includes(busq)
  );

  const wrap = document.getElementById('prod-hist-wrap');
  if (wrap) wrap.innerHTML = _prodBuildHistTable(ops);
}

/* ═══════════════════════════════════════════════════
   SECCIÓN — REPORTES
═══════════════════════════════════════════════════ */
function _prodRenderReportes(container) {
  const ops        = window.APP_CACHE.TRX_ORDEN_PRODUCCION || [];
  const finalizadas= ops.filter(o => o.ID_ESTADOPRO === 'EP011');
  const canceladas = ops.filter(o => o.ID_ESTADOPRO === 'EP005');
  const pendientes = ops.filter(o => o.ID_ESTADOPRO === 'EP001' || o.ID_ESTADOPRO === 'EP010');

  const totalUnidades = finalizadas.reduce((s, o) => s + (parseFloat(o.CANTIDAD_PRODUCIDA) || 0), 0);
  const totalCosto    = finalizadas.reduce((s, o) => s + (parseFloat(o.COSTO_TOTAL_MP)     || 0), 0);
  const costoPromedio = finalizadas.length > 0
    ? finalizadas.reduce((s, o) => s + (parseFloat(o.COSTO_UNITARIO_RESULTANTE) || 0), 0) / finalizadas.length
    : 0;

  container.innerHTML = `
    <div class="cg-section-header">
      <div class="cg-section-icon" style="background:rgba(139,92,246,.12);color:#8b5cf6">
        <i class="fas fa-chart-bar"></i>
      </div>
      <div>
        <div class="cg-section-title">Reportes de Producción</div>
        <div class="cg-section-desc">Resumen operativo</div>
      </div>
    </div>

    <div class="cg-report-kpis">
      <div class="cg-report-kpi" style="border-top:3px solid #8b5cf6">
        <div class="cg-kpi-label">Órdenes Finalizadas</div>
        <div class="cg-kpi-value">${finalizadas.length}</div>
        <div class="cg-kpi-sub">${totalUnidades} unidades producidas</div>
      </div>
      <div class="cg-report-kpi" style="border-top:3px solid var(--accent)">
        <div class="cg-kpi-label">Costo Total MP</div>
        <div class="cg-kpi-value">${_prodFmtMXN(totalCosto)}</div>
        <div class="cg-kpi-sub">En producciones finalizadas</div>
      </div>
      <div class="cg-report-kpi" style="border-top:3px solid var(--accent-success)">
        <div class="cg-kpi-label">Costo Prom. por Unidad</div>
        <div class="cg-kpi-value">${_prodFmtMXN(costoPromedio)}</div>
        <div class="cg-kpi-sub">Promedio entre todas las OP</div>
      </div>
      <div class="cg-report-kpi" style="border-top:3px solid #f59e0b">
        <div class="cg-kpi-label">Pendientes</div>
        <div class="cg-kpi-value">${pendientes.length}</div>
        <div class="cg-kpi-sub">${canceladas.length} canceladas</div>
      </div>
    </div>

    ${finalizadas.length ? `
      <div class="cg-comparison-title"><i class="fas fa-list"></i> Últimas producciones finalizadas</div>
      ${_prodBuildHistTable(finalizadas.slice(0, 10))}
    ` : '<div class="cg-empty-hint">Aún no hay producciones finalizadas.</div>'}
  `;
}

/* ─────────────────────────────────────────────────────
   UTILIDADES
───────────────────────────────────────────────────── */
function _prodFmtMXN(n) {
  const num = parseFloat(n) || 0;
  return '$' + num.toLocaleString('es-MX', { minimumFractionDigits:2, maximumFractionDigits:2 });
}

function _prodFmt(n) {
  return (parseFloat(n) || 0).toFixed(3);
}

function _prodFmtDate(d) {
  if (!d) return '—';
  try {
    const dt = new Date(d);
    return isNaN(dt) ? String(d).slice(0,10)
      : dt.toLocaleDateString('es-MX', { year:'numeric', month:'short', day:'2-digit' });
  } catch(_) { return String(d); }
}

function _prodGetRecetaNombre(idReceta) {
  const receta   = (window.APP_CACHE.CAT_RECETAS || []).find(r => r.ID_RECETA === idReceta);
  const productos = window.APP_CACHE.CAT_PRODUCTOS || [];
  if (!receta) return idReceta || '—';
  const prod = productos.find(p => p.ID_BP === receta.ID_BP);
  return prod ? prod.NOMBRE : (idReceta || '—');
}

function _prodGetAlmNombre(idAlm) {
  if (!idAlm) return '—';
  const a = (window.APP_CACHE.LST_ALMACENES || []).find(x => x.ID_ALMACEN === idAlm);
  return a ? a.NOMBRE : idAlm;
}

function _prodEstadoStyle(estado) {
  const map = {
    EP001: 'background:rgba(107,114,128,.18);color:#9ca3af',
    EP010: 'background:rgba(139,92,246,.18);color:#8b5cf6',
    EP011: 'background:rgba(16,185,129,.18);color:#10b981',
    EP005: 'background:rgba(239,68,68,.18);color:#ef4444',
  };
  return map[estado] || 'background:rgba(99,102,241,.18);color:#818cf8';
}
