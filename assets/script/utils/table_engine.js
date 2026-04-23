/* =====================================================
   7. TABLE ENGINE — /assets/script/utils/table_engine.js
   TIPO: UTILIDAD (TABLA UNIVERSAL)
   Motor centralizado de render de tablas.
   Reutilizable en LST y CAT.
===================================================== */

/**
 * Renderiza cabecera de tabla
 * @param {string} headId   - ID del <tr> thead
 * @param {string[]} labels - Array de etiquetas
 */
function renderTableHead(headId, labels) {
  const head = document.getElementById(headId);
  if (!head) return;
  head.innerHTML = labels.map(l => `<th>${l}</th>`).join('') + '<th style="text-align:center">ACC</th>';
}

/**
 * Renderiza datos en tabla con soporte de tipos especiales
 * @param {string}   bodyId   - ID del <tbody>
 * @param {object[]} data     - Array de filas
 * @param {string[]} fields   - Campos a mostrar
 * @param {string}   idField  - Campo que actúa como ID del registro
 * @param {object}   [fieldConfigs] - Configs completas (de CAT_CONFIG) para resolución de selects
 */
function renderTableData(bodyId, data, fields, idField, fieldConfigs = {}) {
  const body = document.getElementById(bodyId);
  if (!body) return;

  if (!Array.isArray(data) || data.length === 0) {
    body.innerHTML = `<tr><td class="tbl-empty" colspan="${fields.length + 1}">Sin registros</td></tr>`;
    return;
  }

  const sorted = [...data].reverse();

  body.innerHTML = sorted.map((row, idx) => {
    const rowId    = row[idField] ?? Object.values(row)[0];
    const encoded  = encodeRow(row);
    const isFirst  = idx === 0;
    const rowStyle = isFirst
      ? 'background:rgba(99,179,237,0.04); border-left:2px solid var(--accent);'
      : '';

    const cells = fields.map(f => {
      const val    = (row[f] !== undefined && row[f] !== null) ? String(row[f]) : '';
      const config = fieldConfigs[f];

      /* Imagen */
      if (f === 'IMAGEN_URL' || f === 'IMAGEN_THUMB') {
        return val
          ? `<td><img src="${val}" style="width:36px;height:36px;object-fit:cover;border-radius:6px;"></td>`
          : `<td style="color:var(--text-desc);font-size:11px;">—</td>`;
      }

      /* Booleano */
      if (f === 'ACTIVO' || f === 'ES_UNIDAD_BASE') {
        const on = val === '1' || val === 'TRUE';
        return `<td><span class="chip ${on ? 'chip-on' : 'chip-off'}">${on ? '✓ Sí' : '✗ No'}</span></td>`;
      }

      /* Select (resolución de label) */
      if (config?.type === 'select') {
        return `<td style="color:var(--text-secondary)">${resolveSelectLabel(config, val)}</td>`;
      }

      /* Moneda */
      if (['COSTO','PRECIO','IMPORTE','TOTAL','LIMITE_CREDITO','COSTO_CALCULADO','COSTO_IMP_USADO','COSTO_RECETA','COSTO_ENVASE'].some(w => f.includes(w))) {
        const num = parseFloat(val) || 0;
        return `<td style="text-align:right; font-family:var(--mono); color:#60a5fa; font-size:12px;">${formatCurrency(num)}</td>`;
      }

      /* Porcentaje */
      if (f.includes('PORCENTAJE')) {
        return `<td style="font-family:var(--mono); color:#60a5fa; font-size:12px;">${val}%</td>`;
      }

      /* Fecha */
      if (f.includes('FECHA') && val) {
        const d = new Date(val);
        return `<td style="font-size:11px; color:var(--text-secondary);">${!isNaN(d) ? d.toLocaleDateString('es-MX') : val}</td>`;
      }

      /* NOMBRE (énfasis) */
      if (f === 'NOMBRE' || f === 'NOMBRE_LOCAL') {
        return `<td style="font-weight:600; color:var(--text-primary);">${val || '—'}</td>`;
      }

      /* Default */
      return `<td style="color:var(--text-secondary);">${val || '—'}</td>`;
    }).join('');

    return `
      <tr style="${rowStyle}">
        ${cells}
        <td style="text-align:center; white-space:nowrap;">
          <button class="btn-tbl btn-tbl-edit" title="Editar"
            onclick="openModal('edit', decodeRow('${encoded}'))">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn-tbl btn-tbl-del" title="Eliminar"
            onclick="deleteRecord('${rowId}')">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>`;
  }).join('');
}

/**
 * Filtra filas visibles por texto en un tbody
 * @param {string} searchId - ID del input de búsqueda
 * @param {string} bodyId   - ID del tbody
 */
function filtrarTabla(searchId, bodyId) {
  const input = document.getElementById(searchId);
  if (!input) return;
  const filter = input.value.toUpperCase();
  document.querySelectorAll(`#${bodyId} tr`).forEach(row => {
    row.style.display = row.textContent.toUpperCase().includes(filter) ? '' : 'none';
  });
}
