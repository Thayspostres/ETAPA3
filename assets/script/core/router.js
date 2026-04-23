/* =====================================================
   14. SPA ROUTER — /assets/script/core/router.js
   TIPO: CORE (NAVEGACIÓN)
   VERSIÓN: ET2 — Soporte de section params + nuevas rutas
   ===================================================== */

/**
 * Navega a una ruta y renderiza el módulo correspondiente.
 * @param {string} route      - Identificador de ruta
 * @param {string} title      - Título para header/placeholder
 * @param {string} breadcrumb - Texto del breadcrumb
 * @param {object} params     - Parámetros opcionales: { section, sub }
 */
function navigateTo(route, title, breadcrumb, params = {}) {
  const panel = document.getElementById('page-panel');

  if (!panel) throw new Error('[ROUTER] #page-panel no encontrado');
  if (!route) throw new Error('[ROUTER] Ruta vacía en navigateTo()');

  /* Persisitir última ruta en localStorage para retomar sesión */
  try {
    localStorage.setItem('erp_last_route', JSON.stringify({ route, title, breadcrumb, params }));
  } catch (_) { /* ignorar errores de storage */ }

  /* Limpiar panel */
  panel.innerHTML = '';

  /* Breadcrumb */
  const bc = document.createElement('div');
  bc.className = 'breadcrumb';
  bc.innerHTML = `<span>ERP</span> <span class="bc-sep">/</span> <strong>${breadcrumb || title}</strong>`;
  panel.appendChild(bc);

  /* Dispatch */
  switch (route) {

    case 'inicio':
      _renderInicio(panel);
      break;

    case 'master_lists':
      if (typeof renderMasterLists !== 'function')
        throw new Error('[ROUTER] renderMasterLists no definido');
      renderMasterLists(panel);
      break;

    case 'catalogos_operacion':
      if (typeof renderCatalogosOperacion !== 'function')
        throw new Error('[ROUTER] renderCatalogosOperacion no definido');
      renderCatalogosOperacion(panel);
      break;

    case 'perfil_negocio':
      if (typeof renderPerfilNegocio !== 'function')
        throw new Error('[ROUTER] renderPerfilNegocio no definido');
      renderPerfilNegocio(panel);
      break;

    case 'compras_gastos':
      if (typeof renderComprasGastos !== 'function')
        throw new Error('[ROUTER] renderComprasGastos no definido — incluir compras_gastos.js');
      renderComprasGastos(panel, params.section || null, params.sub || null);
      break;

    case 'produccion':
      if (typeof renderProduccion !== 'function')
        throw new Error('[ROUTER] renderProduccion no definido — incluir produccion.js');
      renderProduccion(panel, params.section || null, params.sub || null);
      break;

    default:
      _renderPlaceholder(panel, title, route);
  }
}

/* ─────────────────────────────────────────────────────
   INICIO — Panel de bienvenida con indicadores
───────────────────────────────────────────────────── */
function _renderInicio(panel) {
  panel.insertAdjacentHTML('beforeend', `
    <div class="mod-header">
      <div class="mod-icon"><i class="fas fa-home"></i></div>
      <div>
        <div class="mod-title">Panel de Control</div>
        <div class="mod-sub">Resumen general del sistema ERP</div>
      </div>
    </div>

    <div class="inicio-grid">
      <div class="inicio-card accent-blue">
        <div class="inicio-card-icon"><i class="fas fa-shopping-cart"></i></div>
        <div class="inicio-card-body">
          <div class="inicio-card-label">Compras del mes</div>
          <div class="inicio-card-value" id="kpi-compras">—</div>
        </div>
      </div>
      <div class="inicio-card accent-green">
        <div class="inicio-card-icon"><i class="fas fa-wallet"></i></div>
        <div class="inicio-card-body">
          <div class="inicio-card-label">Gastos operativos</div>
          <div class="inicio-card-value" id="kpi-gastos">—</div>
        </div>
      </div>
      <div class="inicio-card accent-amber">
        <div class="inicio-card-icon"><i class="fas fa-clock"></i></div>
        <div class="inicio-card-body">
          <div class="inicio-card-label">Órdenes pendientes</div>
          <div class="inicio-card-value" id="kpi-pendientes">—</div>
        </div>
      </div>
      <div class="inicio-card accent-purple">
        <div class="inicio-card-icon"><i class="fas fa-boxes"></i></div>
        <div class="inicio-card-body">
          <div class="inicio-card-label">Materias primas</div>
          <div class="inicio-card-value" id="kpi-mp">—</div>
        </div>
      </div>
    </div>

    <div class="inicio-actions-title">Accesos rápidos</div>
    <div class="inicio-actions">
      <button class="inicio-action-btn" onclick="navigateTo('compras_gastos','Compras','Compras y Gastos',{section:'orden_compra',sub:'nueva'})">
        <i class="fas fa-plus-circle"></i>
        <span>Nueva Compra</span>
      </button>
      <button class="inicio-action-btn" onclick="navigateTo('compras_gastos','Gastos','Compras y Gastos → Gasto',{section:'gasto'})">
        <i class="fas fa-receipt"></i>
        <span>Registrar Gasto</span>
      </button>
      <button class="inicio-action-btn" onclick="navigateTo('catalogos_operacion','Catálogos','Catálogos')">
        <i class="fas fa-book-open"></i>
        <span>Catálogos</span>
      </button>
      <button class="inicio-action-btn" onclick="navigateTo('master_lists','Listas Maestras','Listas Maestras')">
        <i class="fas fa-list"></i>
        <span>Listas Maestras</span>
      </button>
    </div>
  `);

  /* Cargar KPIs desde cache si están disponibles */
  _actualizarKPIs();
}

function _actualizarKPIs() {
  const oc     = Array.isArray(window.APP_CACHE?.TRX_ORDEN_COMPRA)    ? window.APP_CACHE.TRX_ORDEN_COMPRA    : [];
  const gastos = Array.isArray(window.APP_CACHE?.TRX_REGISTRO_GASTO)  ? window.APP_CACHE.TRX_REGISTRO_GASTO  : [];
  const mp     = Array.isArray(window.APP_CACHE?.CAT_MATERIA_PRIMA)    ? window.APP_CACHE.CAT_MATERIA_PRIMA    : [];

  /* Pendientes del localStorage */
  let pendientes = 0;
  try {
    const temp = JSON.parse(localStorage.getItem(window.OC_TEMP_KEY) || 'null');
    if (temp && temp.header) pendientes = 1;
  } catch(_) {}

  const totalCompras = oc.reduce((s, r) => s + (parseFloat(r.TOTAL_OC) || 0), 0);
  const totalGastos  = gastos.reduce((s, r) => s + (parseFloat(r.MONTO)    || 0), 0);

  const _fmt = n => '$' + n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const kpiCompras    = document.getElementById('kpi-compras');
  const kpiGastos     = document.getElementById('kpi-gastos');
  const kpiPendientes = document.getElementById('kpi-pendientes');
  const kpiMP         = document.getElementById('kpi-mp');

  if (kpiCompras)    kpiCompras.textContent    = _fmt(totalCompras);
  if (kpiGastos)     kpiGastos.textContent     = _fmt(totalGastos);
  if (kpiPendientes) kpiPendientes.textContent = pendientes;
  if (kpiMP)         kpiMP.textContent         = mp.filter(m => m.ACTIVO == 1 || m.ACTIVO === true || m.ACTIVO === '1').length;
}

/* ─────────────────────────────────────────────────────
   PLACEHOLDER (módulos futuros)
───────────────────────────────────────────────────── */
function _renderPlaceholder(panel, title, route) {
  const placeholderInfo = {
    'exist-mp':    { icon:'fa-boxes',           label:'Existencias MP',       desc:'Consulta el stock actual de materias primas por almacén.'  },
    'exist-pt':    { icon:'fa-cookie-bite',     label:'Existencias PT',       desc:'Stock de productos terminados listos para venta.'          },
    'mov-almacen': { icon:'fa-exchange-alt',    label:'Movimientos Almacén',  desc:'Historial de ajustes, mermas y movimientos físicos.'       },
    'nueva-orden': { icon:'fa-industry',        label:'Nueva Producción',     desc:'Genera órdenes de fabricación y descuenta materia prima.'  },
    'monitor-prod':{ icon:'fa-tasks',           label:'Monitor Producción',   desc:'Visualiza el estado de todas las órdenes activas.'         },
    'pos':         { icon:'fa-cash-register',   label:'Punto de Venta',       desc:'Interface de cobro rápido para tus puntos de venta.'       },
    'historial':   { icon:'fa-receipt',         label:'Historial de Ventas',  desc:'Tickets, facturas y registro de todas las ventas.'         },
    'clientes':    { icon:'fa-users',           label:'Clientes',             desc:'Directorio de clientes, saldos y créditos.'                },
    'corte':       { icon:'fa-coins',           label:'Corte de Caja',        desc:'Flujo de efectivo diario y conciliación.'                  },
    'utilidad':    { icon:'fa-chart-line',      label:'Utilidad Neta',        desc:'Análisis: Ventas − [Compras + Gastos operativos].'         },
    'rep-prod':    { icon:'fa-chart-bar',       label:'Reporte Producción',   desc:'Rendimiento de producción, mermas y eficiencia.'           },
  };

  const info = placeholderInfo[route] || { icon:'fa-tools', label: title || 'Módulo', desc:'Este módulo se habilitará en una próxima etapa.' };

  const div = document.createElement('div');
  div.className = 'placeholder-panel';
  div.innerHTML = `
    <div class="placeholder-icon"><i class="fas ${info.icon}"></i></div>
    <div class="placeholder-badge">Próximamente · Etapa 3</div>
    <div class="placeholder-title">${info.label}</div>
    <div class="placeholder-desc">${info.desc}</div>
    <div class="placeholder-hint">
      <i class="fas fa-info-circle"></i>
      El sistema está siendo construido de forma modular. Las funciones de esta sección
      estarán disponibles en la siguiente etapa de implementación.
    </div>
  `;
  panel.appendChild(div);
}
