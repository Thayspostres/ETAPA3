/* =====================================================
   12. MÓDULO: PERFIL DEL NEGOCIO — /modules/perfil_negocio.js
   TIPO: MÓDULO (FEATURE)
   Gestión de la configuración del negocio.

   ACTUALIZACIÓN:
     Antes: persistía todo en localStorage (offline-first).
     Ahora: consume CFG_PERFIL + CFG_DATOS_NEGOCIO desde APP_CACHE
            (cargado por BootGuard) y escribe al backend con el
            mismo patrón del CRUD universal (action=update/insertar).

   Compatibilidad:
     - Se mantiene el nombre `renderPerfilNegocio(panel)` para no romper el router.
     - Si no hay datos aún, se ofrece abrir el wizard de configuración.
     - La función vieja `guardarPerfil` de localStorage se retira; se reemplaza
       por `perfilGuardarNegocio` (backend) y `perfilGuardarResponsable`.
===================================================== */

const PERFIL_KEY_LEGACY = 'erp_perfil_negocio';  /* solo para migración one-shot */

/* ─────────────────────────────────────────────────────
   ENTRY POINT — llamado por router.js
───────────────────────────────────────────────────── */
function renderPerfilNegocio(panel) {

  const perfil  = window.BootGuard?.getPerfil?.()  || null;
  const negocio = window.BootGuard?.getNegocio?.() || null;

  /* ── Caso: sistema aún sin configurar ── */
  if (!perfil || !negocio) {
    panel.insertAdjacentHTML('beforeend', `
      <div class="mod-header">
        <div class="mod-icon"><i class="fas fa-building"></i></div>
        <div>
          <div class="mod-title">Perfil del Negocio</div>
          <div class="mod-sub">Aún no hay configuración inicial</div>
        </div>
      </div>
      <div class="welcome-panel" style="min-height:40vh;">
        <div class="welcome-icon"><i class="fas fa-rocket"></i></div>
        <div class="welcome-title">Configura tu sistema</div>
        <div class="welcome-sub">Crea un perfil de usuario y los datos de tu negocio para comenzar</div>
        <button class="btn-add" style="margin-top:12px;" onclick="openSetupWizard()">
          <i class="fas fa-play"></i> Iniciar configuración
        </button>
      </div>`);
    window.CURRENT_MODULE_REFRESH = () => {};
    return;
  }

  /* ── Caso normal: ya hay perfil y negocio ── */
  panel.insertAdjacentHTML('beforeend', `
    <div class="mod-header">
      <div class="mod-icon"><i class="fas fa-building"></i></div>
      <div>
        <div class="mod-title">Perfil del Negocio</div>
        <div class="mod-sub">Datos fiscales, imagen y configuración general</div>
      </div>
    </div>

    <div class="perfil-grid">

      <!-- ══ TARJETA 1: USUARIO RESPONSABLE (CFG_PERFIL) ══ -->
      <div class="perfil-card">
        <div class="perfil-card-title">
          <i class="fas fa-user-shield"></i> Usuario Responsable
        </div>

        <input type="hidden" id="pf_id_perfil" value="${_esc(perfil.ID_PERFIL)}">

        <div class="field-group">
          <label class="field-label">Nombre del Responsable</label>
          <input type="text" class="field-input" id="pfNombreResp" value="${_esc(perfil.NOMBRE_RESPONSABLE)}">
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">Email</label>
          <input type="email" class="field-input" id="pfEmailResp" value="${_esc(perfil.EMAIL)}">
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">Teléfono</label>
          <input type="tel" class="field-input" id="pfTelResp" value="${_esc(perfil.TELEFONO)}">
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">Rol</label>
          <select class="field-input" id="pfRolResp">
            ${(window.CFG_LOOKUPS?.__ROLES__ || []).map(r =>
              `<option value="${r.value}" ${String(perfil.ROL)===r.value?'selected':''}>${r.label}</option>`).join('')}
          </select>
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">¿Activo?</label>
          <select class="field-input" id="pfActivoResp">
            <option value="1" ${String(perfil.ACTIVO)==='1'?'selected':''}>Sí</option>
            <option value="0" ${String(perfil.ACTIVO)==='0'?'selected':''}>No</option>
          </select>
        </div>

        <div style="display:flex;justify-content:flex-end;margin-top:16px;">
          <button class="btn-modal btn-save" onclick="perfilGuardarResponsable()">
            <i class="fas fa-save"></i> Guardar Usuario
          </button>
        </div>
      </div>

      <!-- ══ TARJETA 2: IDENTIDAD VISUAL ══ -->
      <div class="perfil-card">
        <div class="perfil-card-title">
          <i class="fas fa-image"></i> Identidad Visual
        </div>

        <input type="hidden" id="pf_id_negocio" value="${_esc(negocio.ID_NEGOCIO)}">

        <div class="perfil-logo-wrap" onclick="document.getElementById('pfLogoFile').click()">
          <div id="pfLogoPrev" class="${negocio.LOGO ? '' : 'perfil-logo-placeholder'}">
            ${negocio.LOGO
              ? `<img src="${_esc(negocio.LOGO)}" alt="Logo">`
              : `<i class="fas fa-store" style="font-size:40px; opacity:.3;"></i>`}
          </div>
          <div class="perfil-logo-hint">Haz clic para subir/cambiar logo (PNG / JPG)</div>
        </div>
        <input type="file" id="pfLogoFile" accept="image/*" style="display:none" onchange="_perfilLeerLogo(this)">

        <div class="field-group" style="margin-top:8px;">
          <label class="field-label">Nombre del Negocio</label>
          <input type="text" class="field-input" id="pfNombreN" value="${_esc(negocio.NOMBRE_NEGOCIO)}">
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">Slogan</label>
          <input type="text" class="field-input" id="pfSlogan" value="${_esc(negocio.SLOGAN)}">
        </div>

        <div class="form-grid-2" style="margin-top:12px;">
          <div class="field-group">
            <label class="field-label">Color Primario</label>
            <div style="display:flex;gap:8px;">
              <input type="color" id="pfColorP" value="${_esc(negocio.COLOR_PRIMARIO || '#63b3ed')}"
                style="height:38px;width:60px;border:1px solid var(--card-border);border-radius:8px;cursor:pointer;background:transparent;"
                oninput="document.getElementById('pfColorPHex').value=this.value; _perfilLivePreview()">
              <input type="text" class="field-input" id="pfColorPHex" value="${_esc(negocio.COLOR_PRIMARIO || '#63b3ed')}"
                oninput="_perfilSyncColor('pfColorPHex','pfColorP'); _perfilLivePreview()" style="flex:1;">
            </div>
          </div>
          <div class="field-group">
            <label class="field-label">Color Secundario</label>
            <div style="display:flex;gap:8px;">
              <input type="color" id="pfColorS" value="${_esc(negocio.COLOR_SECUNDARIO || '#4fd1c5')}"
                style="height:38px;width:60px;border:1px solid var(--card-border);border-radius:8px;cursor:pointer;background:transparent;"
                oninput="document.getElementById('pfColorSHex').value=this.value; _perfilLivePreview()">
              <input type="text" class="field-input" id="pfColorSHex" value="${_esc(negocio.COLOR_SECUNDARIO || '#4fd1c5')}"
                oninput="_perfilSyncColor('pfColorSHex','pfColorS'); _perfilLivePreview()" style="flex:1;">
            </div>
          </div>
        </div>
      </div>

      <!-- ══ TARJETA 3: DATOS FISCALES ══ -->
      <div class="perfil-card">
        <div class="perfil-card-title">
          <i class="fas fa-file-invoice"></i> Datos Fiscales
        </div>
        <div class="field-group">
          <label class="field-label">Razón Social</label>
          <input type="text" class="field-input" id="pfRazon" value="${_esc(negocio.RAZONSOCIAL)}">
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">RFC</label>
          <input type="text" class="field-input" id="pfRFC" value="${_esc(negocio.RFC)}"
            maxlength="13" style="text-transform:uppercase;" oninput="this.value=this.value.toUpperCase()">
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">Régimen Fiscal</label>
          <select class="field-input" id="pfRegimen">
            <option value="">Seleccione...</option>
            ${(window.CFG_LOOKUPS?.__REGIMENES__ || []).map(r =>
              `<option value="${r.value}" ${String(negocio.REGIMENFISCAL)===r.value?'selected':''}>${r.label}</option>`).join('')}
          </select>
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">Uso de CFDI</label>
          <select class="field-input" id="pfUsoCFDI">
            <option value="">Seleccione...</option>
            ${(window.CFG_LOOKUPS?.__USOS_CFDI__ || []).map(r =>
              `<option value="${r.value}" ${String(negocio.USOCFDI)===r.value?'selected':''}>${r.label}</option>`).join('')}
          </select>
        </div>
      </div>

      <!-- ══ TARJETA 4: CONFIGURACIÓN DE OPERACIÓN ══ -->
      <div class="perfil-card">
        <div class="perfil-card-title">
          <i class="fas fa-cogs"></i> Configuración de Operación
        </div>
        <div class="field-group">
          <label class="field-label">Moneda</label>
          <select class="field-input" id="pfMoneda">
            ${(window.CFG_LOOKUPS?.__MONEDAS__ || []).map(m =>
              `<option value="${m.value}" ${String(negocio.MONEDA)===m.value?'selected':''}>${m.label}</option>`).join('')}
          </select>
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">IVA (%)</label>
          <input type="number" class="field-input" id="pfIVA" value="${_esc(negocio.IVA || '16')}" min="0" max="100" step="0.01">
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">Margen de Utilidad (%)</label>
          <input type="number" class="field-input" id="pfMargen" value="${_esc(negocio.MARGENUTILIDAD || '30')}" min="0" max="500" step="1">
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">Días de Crédito</label>
          <input type="number" class="field-input" id="pfDiasCredito" value="${_esc(negocio.DIASCREDITO || '0')}" min="0">
        </div>
        <div class="field-group" style="margin-top:12px;">
          <label class="field-label">Notas / Políticas</label>
          <textarea class="field-input" id="pfNotas">${_esc(negocio.NOTAS)}</textarea>
        </div>
      </div>

      <!-- ══ TARJETA 5: CONTACTO Y REDES ══ -->
      <div class="perfil-card" style="grid-column:1/-1;">
        <div class="perfil-card-title">
          <i class="fas fa-address-card"></i> Contacto y Redes
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">WhatsApp</label>
            <input type="tel" class="field-input" id="pfWhatsapp" value="${_esc(negocio.WHATSAPP)}">
          </div>
          <div class="field-group">
            <label class="field-label">Página Web</label>
            <input type="url" class="field-input" id="pfPagweb" value="${_esc(negocio.PAGWEB)}">
          </div>
          <div class="field-group full">
            <label class="field-label">Dirección</label>
            <input type="text" class="field-input" id="pfDireccion" value="${_esc(negocio.DIRECCION)}"
              placeholder="Calle, CP Ciudad, Estado, País">
          </div>
          <div class="field-group full">
            <label class="field-label">Link Google Maps</label>
            <input type="url" class="field-input" id="pfGmaps" value="${_esc(negocio.GOOGMAPSLINK)}">
          </div>
          <div class="field-group">
            <label class="field-label">Facebook (URL)</label>
            <input type="url" class="field-input" id="pfFB" value="${_esc(negocio.FACEBOOK)}">
          </div>
          <div class="field-group">
            <label class="field-label">Instagram (URL)</label>
            <input type="url" class="field-input" id="pfIG" value="${_esc(negocio.INSTAGRAM)}">
          </div>
          <div class="field-group">
            <label class="field-label">TikTok (URL)</label>
            <input type="url" class="field-input" id="pfTK" value="${_esc(negocio.TIKTOK)}">
          </div>
          <div class="field-group">
            <label class="field-label">¿Activo?</label>
            <select class="field-input" id="pfActivoN">
              <option value="1" ${String(negocio.ACTIVO)==='1'?'selected':''}>Sí</option>
              <option value="0" ${String(negocio.ACTIVO)==='0'?'selected':''}>No</option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <!-- Barra de acciones global (negocio) -->
    <div class="perfil-save-bar">
      <button class="btn-modal btn-cancel" onclick="renderPerfilNegocio(document.getElementById('page-panel'))">
        <i class="fas fa-undo"></i> Revertir cambios
      </button>
      <button class="btn-modal btn-save" onclick="perfilGuardarNegocio()">
        <i class="fas fa-save"></i> Guardar Datos del Negocio
      </button>
    </div>
  `);

  window.CURRENT_MODULE_REFRESH = () => renderPerfilNegocio(panel);
}

/* =====================================================
   GUARDAR CFG_PERFIL (usuario responsable)
===================================================== */
async function perfilGuardarResponsable() {
  const id      = document.getElementById('pf_id_perfil')?.value;
  const nombre  = document.getElementById('pfNombreResp')?.value?.trim();
  const email   = document.getElementById('pfEmailResp')?.value?.trim();
  const tel     = document.getElementById('pfTelResp')?.value?.trim();
  const rol     = document.getElementById('pfRolResp')?.value;
  const activo  = document.getElementById('pfActivoResp')?.value || '1';

  if (!id)     { showToast('ID de perfil faltante', 'error'); return; }
  if (!nombre) { showToast('Nombre es obligatorio', 'error'); return; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showToast('Email inválido', 'error'); return;
  }
  if (!tel || !/^[\d\s+\-()]{10,}$/.test(tel)) {
    showToast('Teléfono inválido', 'error'); return;
  }

  try {
    showLoader('Actualizando usuario...');
    const res = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'update',
        tabla:  'CFG_PERFIL',
        ID_PERFIL:          id,
        NOMBRE_RESPONSABLE: nombre,
        EMAIL:              email,
        TELEFONO:           tel,
        ROL:                rol,
        ACTIVO:             activo,
        tablas_a_refrescar: ['CFG_PERFIL'],
      })
    });
    const r = await res.json();
    if (r.status !== 'success') throw new Error(r.message || 'Error');

    if (r.multiTablas) Object.entries(r.multiTablas).forEach(([t,d]) => window.APP_CACHE[t] = d);

    hideLoader();
    showToast('✅ Usuario actualizado');

    /* Refresca identidad de UI y módulo */
    if (window.BootGuard) window.BootGuard.check();
  } catch (e) {
    hideLoader();
    console.error('[PERFIL] guardar responsable:', e);
    showToast('❌ ' + e.message, 'error');
  }
}

/* =====================================================
   GUARDAR CFG_DATOS_NEGOCIO
===================================================== */
async function perfilGuardarNegocio() {
  const idN   = document.getElementById('pf_id_negocio')?.value;
  const idP   = document.getElementById('pf_id_perfil')?.value;
  const nombre= document.getElementById('pfNombreN')?.value?.trim();
  const cP    = document.getElementById('pfColorPHex')?.value?.trim();
  const cS    = document.getElementById('pfColorSHex')?.value?.trim();
  const wa    = document.getElementById('pfWhatsapp')?.value?.trim();

  if (!idN)    { showToast('ID del negocio faltante', 'error'); return; }
  if (!nombre) { showToast('Nombre del negocio es obligatorio', 'error'); return; }
  if (!cP || !/^#[0-9a-fA-F]{6}$/.test(cP)) { showToast('Color primario inválido', 'error'); return; }
  if (!cS || !/^#[0-9a-fA-F]{6}$/.test(cS)) { showToast('Color secundario inválido', 'error'); return; }
  if (!wa || !/^[\d\s+\-()]{10,}$/.test(wa)) { showToast('WhatsApp inválido', 'error'); return; }

  const payload = {
    action: 'update',
    tabla:  'CFG_DATOS_NEGOCIO',
    ID_NEGOCIO:       idN,
    ID_PERFIL:        idP,
    NOMBRE_NEGOCIO:   nombre,
    SLOGAN:           document.getElementById('pfSlogan')?.value?.trim() || '',
    COLOR_PRIMARIO:   cP,
    COLOR_SECUNDARIO: cS,
    RAZONSOCIAL:      document.getElementById('pfRazon')?.value?.trim()  || '',
    RFC:              document.getElementById('pfRFC')?.value?.trim()    || '',
    REGIMENFISCAL:    document.getElementById('pfRegimen')?.value        || '',
    USOCFDI:          document.getElementById('pfUsoCFDI')?.value        || '',
    MONEDA:           document.getElementById('pfMoneda')?.value         || 'MXN',
    IVA:              document.getElementById('pfIVA')?.value            || '',
    MARGENUTILIDAD:   document.getElementById('pfMargen')?.value         || '',
    DIASCREDITO:      document.getElementById('pfDiasCredito')?.value    || '',
    NOTAS:            document.getElementById('pfNotas')?.value?.trim()  || '',
    WHATSAPP:         wa,
    DIRECCION:        document.getElementById('pfDireccion')?.value?.trim() || '',
    GOOGMAPSLINK:     document.getElementById('pfGmaps')?.value?.trim()     || '',
    FACEBOOK:         document.getElementById('pfFB')?.value?.trim()        || '',
    INSTAGRAM:        document.getElementById('pfIG')?.value?.trim()        || '',
    TIKTOK:           document.getElementById('pfTK')?.value?.trim()        || '',
    PAGWEB:           document.getElementById('pfPagweb')?.value?.trim()    || '',
    ACTIVO:           document.getElementById('pfActivoN')?.value || '1',
    tablas_a_refrescar: ['CFG_DATOS_NEGOCIO'],
  };

  /* Logo nuevo? manda base64 */
  if (window._perfilLogoNuevoBase64) payload.LOGO_BASE64 = window._perfilLogoNuevoBase64;

  try {
    showLoader('Guardando datos del negocio...');
    const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) });
    const r   = await res.json();
    if (r.status !== 'success') throw new Error(r.message || 'Error');

    if (r.multiTablas) Object.entries(r.multiTablas).forEach(([t,d]) => window.APP_CACHE[t] = d);

    /* Aplicar colores y limpiar temporales */
    if (window.ThemeManager) window.ThemeManager.applyBrandColors(cP, cS);
    window._perfilLogoNuevoBase64 = '';

    hideLoader();
    showToast('✅ Datos del negocio actualizados');
    if (window.BootGuard) window.BootGuard.check();
  } catch (e) {
    hideLoader();
    console.error('[PERFIL] guardar negocio:', e);
    showToast('❌ ' + e.message, 'error');
  }
}

/* =====================================================
   HELPERS DE UI
===================================================== */
function _perfilLeerLogo(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onloadend = () => {
    const prev = document.getElementById('pfLogoPrev');
    if (prev) {
      prev.classList.remove('perfil-logo-placeholder');
      prev.innerHTML = `<img src="${reader.result}" alt="Logo">`;
    }
    window._perfilLogoNuevoBase64 = reader.result || '';
  };
  reader.readAsDataURL(file);
}

function _perfilSyncColor(textId, pickerId) {
  const txt = document.getElementById(textId);
  const pkr = document.getElementById(pickerId);
  if (!txt || !pkr) return;
  const val = (txt.value || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(val)) pkr.value = val;
}

/* Vista previa en vivo de colores (sin guardar aún) */
function _perfilLivePreview() {
  const cP = document.getElementById('pfColorPHex')?.value;
  const cS = document.getElementById('pfColorSHex')?.value;
  if (window.ThemeManager) window.ThemeManager.applyBrandColors(cP, cS);
}

/* Escape HTML básico */
function _esc(v) {
  if (v === null || v === undefined) return '';
  return String(v)
    .replace(/&/g,'&amp;').replace(/"/g,'&quot;')
    .replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
