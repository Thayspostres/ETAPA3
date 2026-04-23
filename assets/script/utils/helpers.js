/* =====================================================
   6. HELPERS — /assets/script/utils/helpers.js
   TIPO: UTILIDADES PURAS (sin efectos secundarios)
   Funciones reutilizables entre módulos.
===================================================== */

/**
 * Convierte nombre de campo a etiqueta amigable
 * @param {string} field
 * @returns {string}
 */
function getFriendlyLabel(field) {
  if (!field) return '';
  if (field.startsWith('ID_'))       return 'No.';
  if (field === 'TIPO_UNIDAD')       return 'Tipo Físico';
  if (field === 'ES_UNIDAD_BASE')    return 'Es Base';
  if (field === 'FACTOR_CONVERSION') return 'Factor';
  if (field === 'ACTIVO')            return 'Activo';
  if (field === 'COSTO_CALCULADO')   return 'Costo/u';
  if (field === 'COSTO_ENVASE')      return 'Costo Envase';
  if (field === 'PORCION_ENVASE')    return 'Porción/Env';
  if (field === 'COSTO_IMP_USADO')   return 'Costo Usado';
  if (field === 'COSTO_RECETA')      return 'Costo Receta';
  if (field === 'NOMBRE_LOCAL')      return 'Nombre Local';
  if (field === 'FECHA_ALTA')        return 'F. Alta';
  if (field === 'FECHA_REGISTRO')    return 'F. Registro';
  if (field === 'VIDA_UTIL')         return 'Vida Útil (días)';
  if (field === 'IMAGEN_URL')        return 'Imagen';
  if (field === 'IMAGEN_THUMB')      return 'Miniatura';
  return field.replace(/_/g, ' ');
}

/**
 * Pobla un <select> desde APP_CACHE
 * @param {string} domId     - ID del select en el DOM
 * @param {string} source    - Clave en APP_CACHE
 * @param {string} key       - Campo a usar como value
 * @param {string} display   - Campo a mostrar como label
 * @param {string} [selected] - Valor preseleccionado
 */
function poblarSelect(domId, source, key, display, selected = '') {
  const sel  = document.getElementById(domId);
  const data = Array.isArray(window.APP_CACHE?.[source]) ? window.APP_CACHE[source] : [];
  if (!sel) return;

  sel.innerHTML = `<option value="">Seleccione...</option>` +
    data.map(opt => {
      const val  = opt?.[key]     ?? '';
      const txt  = opt?.[display] ?? '';
      const sel_ = String(val) === String(selected) ? 'selected' : '';
      return `<option value="${val}" ${sel_}>${txt}</option>`;
    }).join('');
}

/**
 * Resuelve el nombre legible de un campo de tipo select/join
 * Ej: campo ID_UNIDAD con valor "2" → devuelve el NOMBRE de LST_UNIDADES donde ID_UNIDAD=2
 * @param {object} fieldConfig - Objeto de CAT_CONFIG con {source, key, display}
 * @param {string|number} value
 * @returns {string}
 */
function resolveSelectLabel(fieldConfig, value) {
  if (!fieldConfig?.source || !fieldConfig?.key || !fieldConfig?.display) return value;
  const data = Array.isArray(window.APP_CACHE?.[fieldConfig.source])
    ? window.APP_CACHE[fieldConfig.source]
    : [];
  const found = data.find(r => String(r[fieldConfig.key]) === String(value));
  return found ? found[fieldConfig.display] : value;
}

/**
 * Formatea un número como moneda MXN
 * @param {number|string} val
 * @returns {string}
 */
function formatCurrency(val) {
  const num = parseFloat(val) || 0;
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(num);
}

/**
 * Codifica una fila en base64 para pasar por atributo onclick sin romper HTML
 * @param {object} row
 * @returns {string}
 */
function encodeRow(row) {
  return encodeURIComponent(JSON.stringify(row));
}

/**
 * Decodifica una fila desde base64
 * @param {string} str
 * @returns {object}
 */
function decodeRow(str) {
  return JSON.parse(decodeURIComponent(str));
}
