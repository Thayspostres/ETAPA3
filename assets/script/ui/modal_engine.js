/* =====================================================
   8. MODAL ENGINE — /assets/script/ui/modal_engine.js
   TIPO: UI ENGINE (MODAL DINÁMICO UNIFICADO)
   Un solo openModal() para LST y CAT.
   Redirige a modales especiales en casos maestro-detalle.
===================================================== */

/**
 * Abre el modal adecuado según el módulo activo
 * @param {'add'|'edit'} mode
 * @param {object|null}  data - Fila existente para edición
 */
function openModal(mode, data = null) {
  const sheet = window.currentSheet;
  if (!sheet) { showToast('Selecciona un módulo primero', 'error'); return; }

  /* ── Routing especial: Maestro-Detalle ── */
  if (sheet === 'CAT_PRODUCTOS' && mode === 'add') {
    return abrirModalMaestroProductos();
  }
  if (sheet === 'CAT_RECETAS' && mode === 'add') {
    return abrirModalMaestroReceta();
  }

  /* ── Detectar tipo de módulo ── */
  const isLst = Object.prototype.hasOwnProperty.call(LST_CONFIG, sheet);
  const isCat = Object.prototype.hasOwnProperty.call(CAT_CONFIG, sheet);

  if (!isLst && !isCat) {
    showToast(`Sin configuración para: ${sheet}`, 'error');
    return;
  }

  isLst
    ? _buildLstModal(mode, data, sheet)
    : _buildCatModal(mode, data, sheet);
}

/* ─────────────────────────────────────────────────────
   MODAL LISTAS MAESTRAS
───────────────────────────────────────────────────── */
function _buildLstModal(mode, data, sheet) {
  const fields  = LST_CONFIG[sheet] || [];
  const modal   = document.getElementById('formModal');
  const inputs  = document.getElementById('formInputs');
  const footer  = document.getElementById('modalFooter');
  const title   = document.getElementById('modalTitle');

  if (!modal || !inputs || !footer || !title) return;

  title.innerText = mode === 'add' ? 'Registrar Nuevo' : 'Editar Registro';
  inputs.innerHTML = '';

  fields.forEach((f, idx) => {
    /* ID auto → oculto en add, readonly en edit */
    if (idx === 0) {
      if (mode === 'add') return;
      const val = data ? (data[f] ?? '') : '';
      inputs.insertAdjacentHTML('beforeend', `<input type="hidden" name="${f}" value="${val}">`);
      return;
    }

    const label    = getFriendlyLabel(f);
    const value    = data ? (data[f] ?? '') : '';
    const isFullW  = ['COMENTARIO','DESCRIPCION','NOMBRE','DIRECCION','INSTRUCCIONES'].some(w => f.includes(w)) ? 'full' : '';

    /* Boolean (radio SI/NO) */
    if (f === 'ES_UNIDAD_BASE' || f === 'ACTIVO') {
      const curVal  = String(value);
      const siChk   = (mode === 'add' || curVal === '1') ? 'checked' : '';
      const noChk   = curVal === '0' ? 'checked' : '';
      inputs.insertAdjacentHTML('beforeend', `
        <div class="field-group ${isFullW}">
          <label class="field-label">${label}</label>
          <div class="radio-grp">
            <label class="radio-lbl">
              <input type="radio" name="${f}" value="1" ${siChk} onchange="toggleFactorConversion()"> Sí
            </label>
            <label class="radio-lbl">
              <input type="radio" name="${f}" value="0" ${noChk} onchange="toggleFactorConversion()"> No
            </label>
          </div>
        </div>`);
      return;
    }

    /* Texto normal */
    const ro = (idx === 0 && mode === 'edit') ? 'readonly' : '';
    inputs.insertAdjacentHTML('beforeend', `
      <div class="field-group ${isFullW}">
        <label class="field-label">${label}</label>
        <input type="text" class="field-input" name="${f}" id="input_${f}"
          value="${_esc(value)}" placeholder="Escriba aquí..." ${ro}>
      </div>`);
  });

  /* Footer */
  const idField = fields[0];
  footer.innerHTML = `
    ${mode === 'edit' && data
      ? `<button class="btn-modal btn-del-txt" onclick="deleteRecord('${data[idField]}')">
           <i class="fas fa-trash-alt"></i> Eliminar
         </button>`
      : ''}
    <button class="btn-modal btn-cancel" onclick="closeModal()">Cancelar</button>
    <button class="btn-modal btn-save" onclick="saveRecord()">
      <i class="fas fa-check-circle"></i> ${mode === 'edit' ? 'Actualizar' : 'Guardar'}
    </button>`;

  modal.dataset.mode = mode;
  modal.classList.add('open');
  toggleFactorConversion();
}

/* ─────────────────────────────────────────────────────
   MODAL CATÁLOGOS DE OPERACIÓN
───────────────────────────────────────────────────── */
function _buildCatModal(mode, data, sheet) {
  const config  = CAT_CONFIG[sheet] || [];
  const modal   = document.getElementById('formModal');
  const inputs  = document.getElementById('formInputs');
  const footer  = document.getElementById('modalFooter');
  const title   = document.getElementById('modalTitle');

  if (!modal || !inputs || !footer || !title) return;

  title.innerText = mode === 'add' ? 'Registrar Nuevo' : 'Editar Registro';
  inputs.innerHTML = '';

  /* Header especial para variantes */
  if (sheet === 'CAT_VARIANTES_PRODUCTO' && data && mode === 'edit') {
    const productos = window.APP_CACHE?.CAT_PRODUCTOS || [];
    const padre     = productos.find(p => String(p.ID_BP) === String(data.ID_BP)) || {};
    inputs.insertAdjacentHTML('beforeend', `
      <div class="field-group full" style="background:var(--bg-active); border:1px solid var(--border); border-radius:8px; padding:12px; font-size:12px; color:var(--text-secondary);">
        <strong style="color:var(--text-primary);">Producto padre:</strong> ${padre.NOMBRE || '—'} (${padre.ID_BP || '?'})
      </div>`);
  }

  config.forEach((f, idx) => {
    if (!f || typeof f !== 'object') return;

    const value   = data ? (data[f.field] ?? '') : '';
    const label   = getFriendlyLabel(f.field);
    const isFullW = ['COMENTARIO','DESCRIPCION','INSTRUCCIONES','NOMBRE'].some(w => f.field.includes(w)) ? 'full' : '';

    /* auto → oculto */
    if (f.type === 'auto') {
      inputs.insertAdjacentHTML('beforeend',
        `<input type="hidden" name="${f.field}" value="${_esc(String(value))}">`);
      return;
    }

    /* image */
    if (f.type === 'image') {
      inputs.insertAdjacentHTML('beforeend', `
        <div class="field-group ${isFullW}">
          <label class="field-label">${label}</label>
          ${value ? `<img src="${value}" style="width:60px;height:60px;object-fit:cover;border-radius:8px;margin-bottom:8px;">` : ''}
          <input type="file" class="field-input" name="IMAGEN_FILE" accept="image/*" style="height:auto;padding:7px 12px;">
        </div>`);
      return;
    }

    /* select */
    if (f.type === 'select') {
      const src     = window.APP_CACHE?.[f.source] || [];
      const options = src.map(o => {
        const v   = o?.[f.key]     ?? '';
        const txt = o?.[f.display] ?? '';
        const sel = String(v) === String(value) ? 'selected' : '';
        return `<option value="${v}" ${sel}>${txt}</option>`;
      }).join('');
      inputs.insertAdjacentHTML('beforeend', `
        <div class="field-group ${isFullW}">
          <label class="field-label">${label}</label>
          <select class="field-input" name="${f.field}" ${f.required ? 'required' : ''}>
            <option value="">Seleccione...</option>
            ${options}
          </select>
        </div>`);
      return;
    }

    /* textarea */
    if (f.type === 'textarea') {
      inputs.insertAdjacentHTML('beforeend', `
        <div class="field-group full">
          <label class="field-label">${label}</label>
          <textarea class="field-input" name="${f.field}">${_esc(String(value))}</textarea>
        </div>`);
      return;
    }

    /* checkbox → radio SI/NO */
    if (f.type === 'checkbox') {
      const cur  = String(value || '1');
      const si   = cur === '1' ? 'checked' : '';
      const no   = cur === '0' ? 'checked' : '';
      inputs.insertAdjacentHTML('beforeend', `
        <div class="field-group ${isFullW}">
          <label class="field-label">${label}</label>
          <div class="radio-grp">
            <label class="radio-lbl"><input type="radio" name="${f.field}" value="1" ${si}> Sí</label>
            <label class="radio-lbl"><input type="radio" name="${f.field}" value="0" ${no}> No</label>
          </div>
        </div>`);
      return;
    }

    /* number */
    if (f.type === 'number') {
      inputs.insertAdjacentHTML('beforeend', `
        <div class="field-group ${isFullW}">
          <label class="field-label">${label}</label>
          <input type="number" class="field-input" name="${f.field}"
            value="${_esc(String(value))}"
            step="${f.step || '1'}"
            ${f.min !== undefined ? `min="${f.min}"` : ''}
            ${f.max !== undefined ? `max="${f.max}"` : ''}
            ${f.required ? 'required' : ''}>
        </div>`);
      return;
    }

    /* text default */
    const ro = (idx === 0 && mode === 'edit') ? 'readonly' : '';
    inputs.insertAdjacentHTML('beforeend', `
      <div class="field-group ${isFullW}">
        <label class="field-label">${label}</label>
        <input type="text" class="field-input" name="${f.field}"
          value="${_esc(String(value))}" ${ro} ${f.required ? 'required' : ''}>
      </div>`);
  });

  /* Footer */
  const idField = config[0]?.field;
  footer.innerHTML = `
    ${mode === 'edit' && data
      ? `<button class="btn-modal btn-del-txt" onclick="deleteRecord('${data[idField]}')">
           <i class="fas fa-trash-alt"></i> Eliminar
         </button>`
      : ''}
    <button class="btn-modal btn-cancel" onclick="closeModal()">Cancelar</button>
    <button class="btn-modal btn-save" onclick="saveRecord()">
      <i class="fas fa-check-circle"></i> ${mode === 'edit' ? 'Actualizar' : 'Guardar'}
    </button>`;

  modal.dataset.mode = mode;
  modal.classList.add('open');
}

/* ─────────────────────────────────────────────────────
   CLOSE
───────────────────────────────────────────────────── */
function closeModal() {
  ['formModal','formModalProducto','formModalReceta'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  });
  cerrarModalCantidad();

  /* Limpiar temporales */
  window.variantesTemporales       = [];
  window.imagenTemporalBase64      = '';
  window.recetaBaseTemp            = {};
  window.relacionRecetaTemporales  = [];
}

/* ─────────────────────────────────────────────────────
   CLICK FUERA → CERRAR
───────────────────────────────────────────────────── */
document.addEventListener('click', function(e) {
  ['formModal','formModalProducto','formModalReceta'].forEach(id => {
    const el = document.getElementById(id);
    if (el && e.target === el) closeModal();
  });
  const sub = document.getElementById('modalCantidadMP');
  if (sub && e.target === sub) cerrarModalCantidad();
});

/* ─────────────────────────────────────────────────────
   HELPER: FACTOR CONVERSION (LST_UNIDADES)
───────────────────────────────────────────────────── */
function toggleFactorConversion() {
  const radio  = document.querySelector('input[name="ES_UNIDAD_BASE"]:checked');
  const input  = document.getElementById('input_FACTOR_CONVERSION');
  if (!radio || !input) return;
  if (radio.value === '1') {
    input.value   = '1';
    input.readOnly = true;
    input.style.opacity = '.5';
  } else {
    input.readOnly = false;
    input.style.opacity = '1';
    if (input.value === '1') input.value = '';
  }
}

/* ─────────────────────────────────────────────────────
   HELPER: Escape HTML básico
───────────────────────────────────────────────────── */
function _esc(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/"/g,'&quot;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;');
}
