/* =====================================================
   13. SETUP WIZARD — /modules/setup_wizard.js
   TIPO: MÓDULO (FLUJO GUIADO — no navegable por menú)
   Flujo:
     PASO 1 — Crear Perfil de Usuario  (CFG_PERFIL)
     PASO 2 — Crear Datos del Negocio  (CFG_DATOS_NEGOCIO)
   El wizard NO se cierra entre pasos. Ambos registros se
   envían juntos al backend (o secuencialmente con FK).
   Depende de: cfg_tables.js, ui_feedback.js, state.js (API_URL)
===================================================== */

/* ─────────────────────────────────────────────────
   ESTADO INTERNO DEL WIZARD
───────────────────────────────────────────────── */
let _wizardStep         = 1;
let _wizardPerfilData   = null;   /* Respuesta Paso 1 */
let _wizardLogoBase64   = '';
let _wizardBannerBase64 = '';

/* ─────────────────────────────────────────────────
   ENTRY POINT — llamado por la tarjeta de bienvenida
───────────────────────────────────────────────── */
function openSetupWizard() {
  _wizardStep         = 1;
  _wizardPerfilData   = null;
  _wizardLogoBase64   = '';
  _wizardBannerBase64 = '';

  _renderWizardShell();
  _renderStep1();

  const modal = document.getElementById('formModalWizard');
  if (modal) modal.classList.add('open');
}

function closeSetupWizard() {
  const modal = document.getElementById('formModalWizard');
  if (modal) modal.classList.remove('open');
}

/* ─────────────────────────────────────────────────
   RENDER DEL CONTENEDOR (shell)
───────────────────────────────────────────────── */
function _renderWizardShell() {
  const modal = document.getElementById('formModalWizard');
  if (!modal) throw new Error('[WIZARD] #formModalWizard no encontrado en el DOM');

  modal.innerHTML = `
    <div class="modal-box-xl" style="max-width:860px;">
      <div class="modal-head" style="padding:20px 24px; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid var(--card-border);">
        <h3 style="font-size:15px; font-weight:600; color:var(--text-primary); display:flex; align-items:center; gap:10px;">
          <i class="fas fa-rocket" style="color:var(--accent);"></i>
          <span id="wizardTitle">Configuración inicial del sistema</span>
        </h3>
        <div class="wiz-progress">
          <span class="wiz-dot active" id="wiz-dot-1">1</span>
          <span class="wiz-bar"></span>
          <span class="wiz-dot" id="wiz-dot-2">2</span>
        </div>
      </div>
      <div id="wizardBody"></div>
      <div class="modal-foot" id="wizardFooter"></div>
    </div>`;
}

/* =====================================================
   ░░ PASO 1 — PERFIL DE USUARIO (CFG_PERFIL) ░░
===================================================== */
function _renderStep1() {
  _wizardStep = 1;
  _updateProgress();

  const body = document.getElementById('wizardBody');
  if (!body) return;

  body.innerHTML = `
    <div class="modal-section">
      <div class="modal-section-title" data-step="1">Paso 1 — Perfil del Usuario Responsable</div>
      <p class="wiz-help">Esta información se guarda en <code>CFG_PERFIL</code>. Es el usuario administrador del sistema.</p>

      <div class="form-grid-2" style="margin-top:8px;">
        <div class="field-group full">
          <label class="field-label">Nombre del Responsable <span class="req">*</span></label>
          <input type="text" class="field-input" id="wz_nombre_resp" placeholder="Ej. María López" required>
        </div>

        <div class="field-group">
          <label class="field-label">Email <span class="req">*</span></label>
          <input type="email" class="field-input" id="wz_email" placeholder="correo@dominio.com" required>
        </div>
        <div class="field-group">
          <label class="field-label">Teléfono / Celular <span class="req">*</span></label>
          <input type="tel" class="field-input" id="wz_telefono" placeholder="10 dígitos" maxlength="15" required>
        </div>

        <div class="field-group">
          <label class="field-label">Rol <span class="req">*</span></label>
          <select class="field-input" id="wz_rol" required>
            <option value="">Seleccione...</option>
            ${(window.CFG_LOOKUPS?.__ROLES__ || []).map(r =>
              `<option value="${r.value}">${r.label}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">¿Activo?</label>
          <select class="field-input" id="wz_activo_p">
            <option value="1" selected>Sí</option>
            <option value="0">No</option>
          </select>
        </div>
      </div>
    </div>`;

  const footer = document.getElementById('wizardFooter');
  if (footer) footer.innerHTML = `
    <button class="btn-modal btn-cancel" onclick="_wizardExitConfirm()">Cancelar</button>
    <button class="btn-modal btn-save" onclick="_wizardGoStep2()">
      Siguiente <i class="fas fa-arrow-right"></i>
    </button>`;
}

/* Validar paso 1 y pasar al 2 */
function _wizardGoStep2() {
  const nombre = document.getElementById('wz_nombre_resp')?.value?.trim();
  const email  = document.getElementById('wz_email')?.value?.trim();
  const tel    = document.getElementById('wz_telefono')?.value?.trim();
  const rol    = document.getElementById('wz_rol')?.value;
  const activo = document.getElementById('wz_activo_p')?.value || '1';

  if (!nombre) { showToast('El nombre del responsable es obligatorio', 'error'); return; }
  if (!email || !_isEmail(email)) { showToast('Email inválido', 'error'); return; }
  if (!tel   || !_isPhone(tel))   { showToast('Teléfono inválido (10+ dígitos)', 'error'); return; }
  if (!rol) { showToast('Selecciona un rol', 'error'); return; }

  _wizardPerfilData = {
    NOMBRE_RESPONSABLE: nombre,
    EMAIL:              email,
    TELEFONO:           tel,
    ROL:                rol,
    ACTIVO:             activo,
  };

  _renderStep2();
}

/* =====================================================
   ░░ PASO 2 — DATOS DEL NEGOCIO (CFG_DATOS_NEGOCIO) ░░
===================================================== */
function _renderStep2() {
  _wizardStep = 2;
  _updateProgress();

  const body = document.getElementById('wizardBody');
  if (!body) return;

  body.innerHTML = `
    <div class="modal-section">
      <div class="modal-section-title" data-step="2">Paso 2 — Datos del Negocio</div>
      <p class="wiz-help">Se guardará en <code>CFG_DATOS_NEGOCIO</code> vinculado al perfil creado.</p>

      <!-- ── Identidad Visual ── -->
      <div class="wiz-block-title"><i class="fas fa-image"></i> Identidad Visual</div>
      <div class="form-grid-2">
        <div class="field-group full">
          <label class="field-label">Nombre del Negocio <span class="req">*</span></label>
          <input type="text" class="field-input" id="wz_nombre_n" placeholder="Ej. Thays Postres" required>
        </div>
        <div class="field-group full">
          <label class="field-label">Slogan</label>
          <textarea class="field-input" id="wz_slogan" rows="2" placeholder="Frase corta que te represente"></textarea>
        </div>

        <div class="field-group">
          <label class="field-label">Logo (imagen)</label>
          <input type="file" class="field-input" id="wz_logo_file" accept="image/*"
            onchange="_wizardLeerImg(this,'logo')" style="height:auto;padding:7px 12px;">
          <div id="wz_logo_prev" class="wiz-img-prev"></div>
        </div>
        <div class="field-group">
          <label class="field-label">Banner (imagen)</label>
          <input type="file" class="field-input" id="wz_banner_file" accept="image/*"
            onchange="_wizardLeerImg(this,'banner')" style="height:auto;padding:7px 12px;">
          <div id="wz_banner_prev" class="wiz-img-prev"></div>
        </div>

        <div class="field-group">
          <label class="field-label">Color Primario <span class="req">*</span></label>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="color" id="wz_color_p" value="#63b3ed"
              style="height:38px;width:60px;border:1px solid var(--card-border);border-radius:8px;cursor:pointer;background:transparent;"
              oninput="document.getElementById('wz_color_p_hex').value=this.value">
            <input type="text" class="field-input" id="wz_color_p_hex" value="#63b3ed"
              oninput="_wizardSyncHex('wz_color_p_hex','wz_color_p')" style="flex:1;">
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">Color Secundario <span class="req">*</span></label>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="color" id="wz_color_s" value="#4fd1c5"
              style="height:38px;width:60px;border:1px solid var(--card-border);border-radius:8px;cursor:pointer;background:transparent;"
              oninput="document.getElementById('wz_color_s_hex').value=this.value">
            <input type="text" class="field-input" id="wz_color_s_hex" value="#4fd1c5"
              oninput="_wizardSyncHex('wz_color_s_hex','wz_color_s')" style="flex:1;">
          </div>
        </div>
      </div>

      <!-- ── Datos Fiscales ── -->
      <div class="wiz-block-title"><i class="fas fa-file-invoice"></i> Datos Fiscales <span class="opt">(opcional)</span></div>
      <div class="form-grid-2">
        <div class="field-group">
          <label class="field-label">Razón Social</label>
          <input type="text" class="field-input" id="wz_razon" placeholder="Nombre legal completo">
        </div>
        <div class="field-group">
          <label class="field-label">RFC</label>
          <input type="text" class="field-input" id="wz_rfc" placeholder="Ej. XAXX010101000"
            maxlength="13" style="text-transform:uppercase;" oninput="this.value=this.value.toUpperCase()">
        </div>
        <div class="field-group">
          <label class="field-label">Régimen Fiscal</label>
          <select class="field-input" id="wz_regimen">
            <option value="">Seleccione...</option>
            ${(window.CFG_LOOKUPS?.__REGIMENES__ || []).map(r =>
              `<option value="${r.value}">${r.label}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Uso de CFDI</label>
          <select class="field-input" id="wz_usocfdi">
            <option value="">Seleccione...</option>
            ${(window.CFG_LOOKUPS?.__USOS_CFDI__ || []).map(r =>
              `<option value="${r.value}">${r.label}</option>`).join('')}
          </select>
        </div>
      </div>

      <!-- ── Configuración de Operación ── -->
      <div class="wiz-block-title"><i class="fas fa-cogs"></i> Configuración de Operación</div>
      <div class="form-grid-2">
        <div class="field-group">
          <label class="field-label">Moneda <span class="req">*</span></label>
          <select class="field-input" id="wz_moneda" required>
            ${(window.CFG_LOOKUPS?.__MONEDAS__ || []).map(m =>
              `<option value="${m.value}" ${m.value==='MXN'?'selected':''}>${m.label}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">IVA (%)</label>
          <input type="number" class="field-input" id="wz_iva" value="16" min="0" max="100" step="0.01">
        </div>
        <div class="field-group">
          <label class="field-label">Margen de Utilidad (%)</label>
          <input type="number" class="field-input" id="wz_margen" value="30" min="0" max="500" step="1">
        </div>
        <div class="field-group">
          <label class="field-label">Días de Crédito</label>
          <input type="number" class="field-input" id="wz_dias" value="0" min="0">
        </div>
        <div class="field-group full">
          <label class="field-label">Notas / Políticas</label>
          <textarea class="field-input" id="wz_notas" rows="2" placeholder="Política de devoluciones, tiempos de entrega, etc."></textarea>
        </div>
      </div>

      <!-- ── Contacto y Ubicación ── -->
      <div class="wiz-block-title"><i class="fas fa-address-card"></i> Contacto y Ubicación</div>
      <div class="form-grid-2">
        <div class="field-group full">
          <label class="field-label">WhatsApp <span class="req">*</span></label>
          <input type="tel" class="field-input" id="wz_wa" placeholder="Ej. 5512345678" required>
        </div>

        <!-- Dirección Inteligente: cascada País → Estado → Ciudad → CP → Calle -->
        <div class="field-group full">
          <label class="field-label">Dirección (construcción asistida)</label>
          <div class="wiz-addr-grid">
            <select class="field-input" id="wz_addr_pais" onchange="_wizardSetEstados()">
              <option value="">1. País...</option>
              ${(window.CFG_DATA_PAISES || (typeof CFG_DATA_PAISES !== 'undefined' ? CFG_DATA_PAISES : [])).map(p =>
                `<option value="${p.code}">${p.nombre}</option>`).join('')}
            </select>
            <select class="field-input" id="wz_addr_estado" onchange="_wizardSetCiudades()" disabled>
              <option value="">2. Estado...</option>
            </select>
            <input type="text" list="wz_ciudades_list" class="field-input" id="wz_addr_ciudad" placeholder="3. Ciudad" disabled>
            <datalist id="wz_ciudades_list"></datalist>
            <input type="text" class="field-input" id="wz_addr_cp" placeholder="4. CP" maxlength="10">
          </div>
          <input type="text" class="field-input" id="wz_addr_calle" placeholder="5. Calle, número, colonia" style="margin-top:10px;">
          <div class="wiz-addr-preview" id="wz_addr_preview">Vista previa: <em>—</em></div>
          <button class="btn-add wiz-btn-build" type="button" onclick="_wizardBuildAddr()">
            <i class="fas fa-map-marker-alt"></i> Armar dirección
          </button>
        </div>

        <div class="field-group full">
          <label class="field-label">Link de Google Maps</label>
          <input type="url" class="field-input" id="wz_gmaps" placeholder="https://maps.google.com/...">
        </div>

        <!-- Redes sociales con auto-completar URL -->
        <div class="field-group">
          <label class="field-label">Facebook (usuario)</label>
          <input type="text" class="field-input" id="wz_fb" placeholder="ej. thayspostres">
        </div>
        <div class="field-group">
          <label class="field-label">Instagram (usuario)</label>
          <input type="text" class="field-input" id="wz_ig" placeholder="ej. thayspostres">
        </div>
        <div class="field-group">
          <label class="field-label">TikTok (usuario)</label>
          <input type="text" class="field-input" id="wz_tk" placeholder="ej. thayspostres">
        </div>
        <div class="field-group">
          <label class="field-label">Página Web</label>
          <input type="url" class="field-input" id="wz_web" placeholder="https://tunegocio.com">
        </div>

        <div class="field-group">
          <label class="field-label">¿Activo?</label>
          <select class="field-input" id="wz_activo_n">
            <option value="1" selected>Sí</option>
            <option value="0">No</option>
          </select>
        </div>
      </div>
    </div>`;

  const footer = document.getElementById('wizardFooter');
  if (footer) footer.innerHTML = `
    <button class="btn-modal btn-cancel" onclick="_renderStep1()">
      <i class="fas fa-arrow-left"></i> Atrás
    </button>
    <button class="btn-modal btn-save" onclick="_wizardFinalizar()">
      <i class="fas fa-check-circle"></i> Finalizar y Guardar
    </button>`;

  /* Bind sync de color picker ↔ texto */
  _wizardSyncHex('wz_color_p_hex','wz_color_p');
  _wizardSyncHex('wz_color_s_hex','wz_color_s');
}

/* ─────────────────────────────────────────────────
   HELPERS DEL PASO 2
───────────────────────────────────────────────── */

/* Actualizar indicador de paso (dots) */
function _updateProgress() {
  const d1 = document.getElementById('wiz-dot-1');
  const d2 = document.getElementById('wiz-dot-2');
  if (!d1 || !d2) return;
  if (_wizardStep === 1) { d1.classList.add('active'); d2.classList.remove('active'); }
  else                   { d1.classList.add('active'); d2.classList.add('active'); }
}

/* Leer imagen a Base64 (mismo patrón que variantes del producto) */
function _wizardLeerImg(input, kind) {
  const file = input?.files?.[0];
  if (!file) { if (kind==='logo') _wizardLogoBase64=''; else _wizardBannerBase64=''; return; }

  const reader = new FileReader();
  reader.onloadend = () => {
    const base64 = reader.result || '';
    if (kind === 'logo')   { _wizardLogoBase64   = base64; _renderPrev('wz_logo_prev', base64); }
    if (kind === 'banner') { _wizardBannerBase64 = base64; _renderPrev('wz_banner_prev', base64); }
  };
  reader.readAsDataURL(file);
}

function _renderPrev(id, src) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = src
    ? `<img src="${src}" alt="Vista previa">`
    : '';
}

/* Sincronizar input color picker ↔ texto hex */
function _wizardSyncHex(textId, pickerId) {
  const txt = document.getElementById(textId);
  const pkr = document.getElementById(pickerId);
  if (!txt || !pkr) return;
  const val = (txt.value || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(val)) pkr.value = val;
}

/* Cascada: cargar estados al elegir país */
function _wizardSetEstados() {
  const paises = window.CFG_DATA_PAISES || (typeof CFG_DATA_PAISES !== 'undefined' ? CFG_DATA_PAISES : []);
  const sel    = document.getElementById('wz_addr_pais');
  const estSel = document.getElementById('wz_addr_estado');
  const ciuIn  = document.getElementById('wz_addr_ciudad');
  const ciuDl  = document.getElementById('wz_ciudades_list');

  if (!sel || !estSel) return;

  estSel.innerHTML = '<option value="">2. Estado...</option>';
  if (ciuIn) { ciuIn.value = ''; ciuIn.disabled = true; }
  if (ciuDl) ciuDl.innerHTML = '';

  const pais = paises.find(p => p.code === sel.value);
  if (!pais) { estSel.disabled = true; return; }

  if (pais.code === 'OTHER') {
    /* País libre: convierte estado a input de texto también */
    estSel.outerHTML = `<input type="text" class="field-input" id="wz_addr_estado" placeholder="2. Estado..." oninput="_wizardEnableCiudad(true)">`;
    if (ciuIn) ciuIn.disabled = false;
    return;
  }

  estSel.disabled = false;
  pais.estados.forEach(e => {
    const opt = document.createElement('option');
    opt.value = e.nombre; opt.textContent = e.nombre;
    estSel.appendChild(opt);
  });
}

function _wizardEnableCiudad() {
  const ciuIn = document.getElementById('wz_addr_ciudad');
  if (ciuIn) ciuIn.disabled = false;
}

function _wizardSetCiudades() {
  const paises = window.CFG_DATA_PAISES || (typeof CFG_DATA_PAISES !== 'undefined' ? CFG_DATA_PAISES : []);
  const selP   = document.getElementById('wz_addr_pais');
  const selE   = document.getElementById('wz_addr_estado');
  const ciuIn  = document.getElementById('wz_addr_ciudad');
  const ciuDl  = document.getElementById('wz_ciudades_list');
  if (!selP || !selE || !ciuIn || !ciuDl) return;

  ciuIn.value = '';
  ciuIn.disabled = false;

  const pais   = paises.find(p => p.code === selP.value);
  const estado = pais?.estados?.find(e => e.nombre === selE.value);
  ciuDl.innerHTML = '';
  if (!estado) return;
  estado.ciudades.forEach(c => {
    const opt = document.createElement('option'); opt.value = c;
    ciuDl.appendChild(opt);
  });
}

/* Construir el string final de dirección */
function _wizardBuildAddr() {
  const paisEl   = document.getElementById('wz_addr_pais');
  const estadoEl = document.getElementById('wz_addr_estado');
  const ciuEl    = document.getElementById('wz_addr_ciudad');
  const cpEl     = document.getElementById('wz_addr_cp');
  const calleEl  = document.getElementById('wz_addr_calle');
  const prev     = document.getElementById('wz_addr_preview');

  const paises  = window.CFG_DATA_PAISES || (typeof CFG_DATA_PAISES !== 'undefined' ? CFG_DATA_PAISES : []);
  const paisObj = paises.find(p => p.code === paisEl?.value);
  const paisName = paisObj ? (paisObj.code === 'OTHER' ? '' : paisObj.nombre) : '';

  const estado = (estadoEl?.value || '').trim();
  const ciudad = (ciuEl?.value    || '').trim();
  const cp     = (cpEl?.value     || '').trim();
  const calle  = (calleEl?.value  || '').trim();

  /* Armado tipo: "Calle X, CP 85850 Ciudad, Estado, País" */
  const parts = [];
  if (calle)     parts.push(calle);
  if (cp || ciudad) parts.push(`${cp ? cp + ' ' : ''}${ciudad}`.trim());
  if (estado)    parts.push(estado);
  if (paisName)  parts.push(paisName);

  const full = parts.filter(Boolean).join(', ');
  if (prev) prev.innerHTML = `Vista previa: <strong>${full || '—'}</strong>`;
  return full;
}

/* ─────────────────────────────────────────────────
   SALIR DEL WIZARD (con confirmación)
───────────────────────────────────────────────── */
function _wizardExitConfirm() {
  if (!confirm('¿Cancelar la configuración inicial? El sistema permanecerá bloqueado.')) return;
  closeSetupWizard();
}

/* ─────────────────────────────────────────────────
   FINALIZAR — envía ambos registros al backend
───────────────────────────────────────────────── */
async function _wizardFinalizar() {
  /* ── Validación campos obligatorios paso 2 ── */
  const nombreN = document.getElementById('wz_nombre_n')?.value?.trim();
  const cP      = document.getElementById('wz_color_p_hex')?.value?.trim();
  const cS      = document.getElementById('wz_color_s_hex')?.value?.trim();
  const moneda  = document.getElementById('wz_moneda')?.value;
  const wa      = document.getElementById('wz_wa')?.value?.trim();

  if (!nombreN) { showToast('El nombre del negocio es obligatorio', 'error'); return; }
  if (!cP || !/^#[0-9a-fA-F]{6}$/.test(cP)) { showToast('Color primario inválido', 'error'); return; }
  if (!cS || !/^#[0-9a-fA-F]{6}$/.test(cS)) { showToast('Color secundario inválido', 'error'); return; }
  if (!moneda) { showToast('Selecciona una moneda', 'error'); return; }
  if (!wa || !_isPhone(wa)) { showToast('WhatsApp inválido (10+ dígitos)', 'error'); return; }
  if (!_wizardPerfilData) { showToast('Paso 1 no completado', 'error'); return; }

  /* ── Recolectar campos ── */
  const direccion = _wizardBuildAddr();

  const fb = document.getElementById('wz_fb')?.value?.trim();
  const ig = document.getElementById('wz_ig')?.value?.trim();
  const tk = document.getElementById('wz_tk')?.value?.trim();

  const negocio = {
    NOMBRE_NEGOCIO:   nombreN,
    SLOGAN:           document.getElementById('wz_slogan')?.value?.trim() || '',
    COLOR_PRIMARIO:   cP,
    COLOR_SECUNDARIO: cS,

    RAZONSOCIAL:      document.getElementById('wz_razon')?.value?.trim()  || '',
    RFC:              document.getElementById('wz_rfc')?.value?.trim()    || '',
    REGIMENFISCAL:    document.getElementById('wz_regimen')?.value        || '',
    USOCFDI:          document.getElementById('wz_usocfdi')?.value        || '',

    MONEDA:           moneda,
    IVA:              document.getElementById('wz_iva')?.value    || '',
    MARGENUTILIDAD:   document.getElementById('wz_margen')?.value || '',
    DIASCREDITO:      document.getElementById('wz_dias')?.value   || '',
    NOTAS:            document.getElementById('wz_notas')?.value?.trim() || '',

    WHATSAPP:         wa,
    DIRECCION:        direccion,
    GOOGMAPSLINK:     document.getElementById('wz_gmaps')?.value?.trim() || '',
    FACEBOOK:         fb ? `https://www.facebook.com/${fb}/`    : '',
    INSTAGRAM:        ig ? `https://www.instagram.com/${ig}/`   : '',
    TIKTOK:           tk ? `https://www.tiktok.com/@${tk}/`     : '',
    PAGWEB:           document.getElementById('wz_web')?.value?.trim() || '',

    ACTIVO:           document.getElementById('wz_activo_n')?.value || '1',

    /* Imágenes (base64 → backend las sube a Drive y devuelve URL) */
    LOGO_BASE64:   _wizardLogoBase64   || '',
    BANNER_BASE64: _wizardBannerBase64 || '',
  };

  /* ── Envío al backend ── */
  try {
    showLoader('Guardando configuración...');

    /* 1) Crear perfil */
    const resP = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'insertar',
        tabla:  'CFG_PERFIL',
        ...( _wizardPerfilData ),
        tablas_a_refrescar: ['CFG_PERFIL'],
      })
    });
    const rP = await resP.json();
    if (rP.status !== 'success') throw new Error(rP.message || 'Error creando perfil');

    /* Sincronizar cache */
    if (rP.multiTablas && typeof rP.multiTablas === 'object') {
      Object.entries(rP.multiTablas).forEach(([t, d]) => window.APP_CACHE[t] = d);
    }

    /* Resolver el ID_PERFIL recién creado */
    const nuevoId = rP.id || rP.ID_PERFIL
      || (window.APP_CACHE.CFG_PERFIL || []).slice(-1)[0]?.ID_PERFIL;

    if (!nuevoId) throw new Error('No se obtuvo ID_PERFIL del backend');

    /* 2) Crear negocio vinculado */
    const resN = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'insertar',
        tabla:  'CFG_DATOS_NEGOCIO',
        ID_PERFIL: nuevoId,
        ...negocio,
        tablas_a_refrescar: ['CFG_DATOS_NEGOCIO'],
      })
    });
    const rN = await resN.json();
    if (rN.status !== 'success') throw new Error(rN.message || 'Error creando datos del negocio');

    if (rN.multiTablas && typeof rN.multiTablas === 'object') {
      Object.entries(rN.multiTablas).forEach(([t, d]) => window.APP_CACHE[t] = d);
    }

    hideLoader();
    showToast('✅ Configuración guardada correctamente');

    /* Cerrar wizard + re-evaluar boot guard */
    closeSetupWizard();

    /* Aplicar colores inmediatamente para el "wow effect" */
    if (window.ThemeManager) {
      window.ThemeManager.applyBrandColors(cP, cS);
    }

    if (window.BootGuard) window.BootGuard.check();

  } catch (e) {
    hideLoader();
    console.error('[WIZARD] finalizar:', e);
    showToast('❌ Error al guardar: ' + (e.message || 'desconocido'), 'error');
  }
}

/* ─────────────────────────────────────────────────
   VALIDADORES
───────────────────────────────────────────────── */
function _isEmail(s) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}
function _isPhone(s) {
  return /^[\d\s+\-()]{10,}$/.test(s);
}

/* Exponer para acceso global consistente */
window.CFG_DATA_PAISES = (typeof CFG_DATA_PAISES !== 'undefined') ? CFG_DATA_PAISES : [];
