/* =====================================================
   9. CRUD UNIVERSAL — /assets/script/core/crud.js
   TIPO: CORE — Operaciones contra el backend.
   Un solo saveRecord() y deleteRecord() para TODO el ERP.
   Depende de: state.js, ui_feedback.js
===================================================== */

/**
 * Guarda o actualiza un registro.
 * Lee el formulario del modal genérico (#formInputs).
 * Detecta si es LST o CAT para calcular tablas a refrescar.
 */
async function saveRecord() {
  const sheet = window.currentSheet;
  const modal = document.getElementById('formModal');
  const inputs = document.getElementById('formInputs');

  if (!sheet || !modal || !inputs) {
    showToast('Error: estado inválido', 'error');
    return;
  }

  const obj = {};

  /* Recolectar inputs de texto y número */
  inputs.querySelectorAll('input:not([type="radio"]):not([type="checkbox"]):not([type="file"])').forEach(i => {
    if (i.name) obj[i.name] = (i.value ?? '').trim();
  });

  /* Radios */
  inputs.querySelectorAll('input[type="radio"]:checked').forEach(r => {
    if (r.name) obj[r.name] = r.value;
  });

  /* Selects */
  inputs.querySelectorAll('select').forEach(s => {
    if (s.name) obj[s.name] = s.value || '';
  });

  /* Textareas */
  inputs.querySelectorAll('textarea').forEach(t => {
    if (t.name) obj[t.name] = (t.value ?? '').trim();
  });

  /* Imagen (file input) */
  const fileInput = inputs.querySelector('input[type="file"]');
  if (fileInput?.files?.[0]) {
    try {
      obj.IMAGEN_BASE64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result || '');
        reader.onerror = () => reject(new Error('Error leyendo imagen'));
        reader.readAsDataURL(fileInput.files[0]);
      });
    } catch (e) {
      showToast('Error procesando imagen', 'error');
      return;
    }
  }

  /* Metadatos */
  const mode = modal.dataset.mode;
  obj.tabla  = sheet;
  obj.action = mode === 'edit' ? 'update' : 'insertar';
  obj.tablas_a_refrescar = _calcularTablasRefrescar(sheet);

  /* Validación rápida */
  const config = CAT_CONFIG[sheet];
  if (config) {
    const requiredField = config.find(f => f.required && f.type === 'select' && f.field === 'ID_UNIDAD');
    if (requiredField && !obj.ID_UNIDAD) {
      showToast('Selecciona una unidad de medida', 'error');
      return;
    }
  }

  try {
    closeModal();
    showLoader('Guardando...');

    const res    = await fetch(API_URL, { method: 'POST', body: JSON.stringify(obj) });
    const result = await res.json();

    if (result.status !== 'success') throw new Error(result.message || 'Error desconocido');

    /* Sincronizar cache */
    _syncCache(result);

    /* Refrescar UI */
    _refreshCurrentModule();

    showToast(mode === 'edit' ? '✅ Actualizado correctamente' : '✅ Registrado correctamente');

  } catch (e) {
    console.error('[CRUD] saveRecord:', e);
    showToast('❌ Error al guardar: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/**
 * Elimina un registro por ID
 * @param {string|number} id
 */
async function deleteRecord(id) {
  const sheet = window.currentSheet;
  if (!id || !sheet) return;
  if (!confirm('¿Eliminar este registro permanentemente? Esta acción no se puede deshacer.')) return;

  try {
    closeModal();
    showLoader('Eliminando...');

    const res = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'delete',
        tabla:  sheet,
        id:     id,
        tablas_a_refrescar: _calcularTablasRefrescar(sheet)
      })
    });

    const result = await res.json();

    if (result.status !== 'success') throw new Error(result.message || 'No se pudo eliminar');

    _syncCache(result);
    _refreshCurrentModule();

    showToast('🗑️ Eliminado correctamente');

  } catch (e) {
    console.error('[CRUD] deleteRecord:', e);
    showToast('❌ Error al eliminar: ' + e.message, 'error');
  } finally {
    hideLoader();
  }
}

/* ─────────────────────────────────────────────────────
   INTERNOS
───────────────────────────────────────────────────── */

function _calcularTablasRefrescar(sheet) {
  if (CAT_TABLAS_REFRESCAR?.[sheet]) return CAT_TABLAS_REFRESCAR[sheet];
  return [sheet];
}

function _syncCache(result) {
  if (result.multiTablas && typeof result.multiTablas === 'object') {
    Object.entries(result.multiTablas).forEach(([tabla, datos]) => {
      window.APP_CACHE[tabla] = datos;
    });
  }
}

function _refreshCurrentModule() {
  if (typeof window.CURRENT_MODULE_REFRESH === 'function') {
    window.CURRENT_MODULE_REFRESH();
  }
}
