/* =====================================================
   1. MENU DATA — /assets/script/config/menu_data.js
   TIPO: CONFIG (solo datos, sin lógica)
   VERSIÓN: ET2 — Estructura Compras y Gastos actualizada
   ===================================================== */
const MENU_DATA = [
  {
    id: 'inicio', icon: 'fas fa-home',
    label: 'Inicio', desc: 'Panel de control con indicadores clave',
    route: 'inicio'
  },

  { type: 'sep' },

  {
    id: 'compras', icon: 'fas fa-shopping-cart',
    label: 'Compras y Gastos', desc: 'Compras, gastos y control de proveedores',
    route: 'compras_gastos',
    children: [
      {
        id: 'orden-compra', label: 'Orden de Compra',
        desc: 'Entrada de materia prima al inventario',
        route: 'compras_gastos', section: 'orden_compra'
      },
      {
        id: 'reg-gasto', label: 'Registrar Gasto',
        desc: 'Salida operativa sin entrada de stock',
        route: 'compras_gastos', section: 'gasto'
      },
      {
        id: 'historial-cg', label: 'Historial OC y RG',
        desc: 'Ver histórico de compras y gastos',
        route: 'compras_gastos', section: 'historial'
      },
      {
        id: 'proveedores', label: 'Proveedores',
        desc: 'Directorio y datos fiscales de proveedores',
        route: 'compras_gastos', section: 'proveedores'
      },
      {
        id: 'rep-compras', label: 'Reporte de Compras',
        desc: 'Análisis y acciones operativas',
        route: 'compras_gastos', section: 'reportes'
      },
      {
        id: 'pro-planeacion', label: '✨ PRO-Planeación',
        desc: 'Planeación inteligente — próximamente',
        route: 'compras_gastos', section: 'pro'
      },
    ]
  },

  {
    id: 'consulta', icon: 'fas fa-boxes',
    label: 'Consulta y Movimientos', desc: 'Control físico de existencias',
    children: [
      { id: 'exist-mp',    label: 'Existencias Materia Prima',       desc: 'Stock actual de ingredientes',   route: 'exist-mp'    },
      { id: 'exist-pt',    label: 'Existencias Producto Terminado',  desc: 'Stock listo para venta',          route: 'exist-pt'    },
      { id: 'mov-almacen', label: 'Movimientos de Almacén',          desc: 'Ajustes, mermas o robos',         route: 'mov-almacen' },
    ]
  },

  { type: 'sep' },

  {
    id: 'catalogos', icon: 'fas fa-book-open',
    label: 'Catálogos de Operación', desc: 'Fichas técnicas y recetas',
    children: [
      { id: 'cat-mp',      label: 'Cat. Materia Prima', desc: 'Costos e insumos',            route: 'catalogos_operacion' },
      { id: 'cat-prod',    label: 'Cat. Productos',     desc: 'Precios de venta y variantes', route: 'catalogos_operacion' },
      { id: 'cat-recetas', label: 'Cat. Recetas',       desc: 'Relación insumos-producto',    route: 'catalogos_operacion' },
    ]
  },

  { type: 'sep' },

  {
    id: 'produccion', icon: 'fas fa-industry',
    label: 'Producción', desc: 'Transformación de materia prima en producto terminado',
    route: 'produccion',
    children: [
      { id: 'prod-nueva',      label: 'Nueva Producción',         desc: 'Crear orden de producción',     route: 'produccion', section: 'nueva'      },
      { id: 'prod-pendientes', label: 'Producciones Pendientes',  desc: 'Órdenes en borrador o proceso', route: 'produccion', section: 'pendientes' },
      { id: 'prod-historial',  label: 'Historial',                desc: 'Todas las órdenes',             route: 'produccion', section: 'historial'  },
      { id: 'prod-reportes',   label: 'Reportes',                 desc: 'Métricas de producción',        route: 'produccion', section: 'reportes'   },
    ]
  },

  { type: 'sep' },

  {
    id: 'ventas', icon: 'fas fa-cash-register',
    label: 'Ventas / Tienda', desc: 'Gestión comercial',
    children: [
      { id: 'pos',       label: 'Punto de Venta',    desc: 'Interface de cobro',       route: 'pos'       },
      { id: 'historial', label: 'Historial Ventas',  desc: 'Tickets y facturas',       route: 'historial' },
      { id: 'clientes',  label: 'Clientes',          desc: 'Directorio y saldos',      route: 'clientes'  },
    ]
  },

  { type: 'sep' },

  {
    id: 'reportes', icon: 'fas fa-chart-bar',
    label: 'Reportes', desc: 'Análisis para decisiones',
    children: [
      { id: 'corte',    label: 'Corte de Caja',        desc: 'Flujo de efectivo diario',    route: 'corte'    },
      { id: 'utilidad', label: 'Utilidad Neta',         desc: 'Ventas − [Compras + Gastos]', route: 'utilidad' },
      { id: 'rep-prod', label: 'Reporte de Producción', desc: 'Rendimiento y mermas',        route: 'rep-prod' },
    ]
  },

  { type: 'sep' },

  {
    id: 'config', icon: 'fas fa-cog',
    label: 'Configuración', desc: 'Ajustes del sistema',
    children: [
      { id: 'perfil_negocio',      label: 'Perfil del Negocio',       desc: 'Datos fiscales y configuración', route: 'perfil_negocio'      },
      { id: 'catalogos_operacion', label: 'Catálogos de Operación',   desc: 'Configuración base del sistema', route: 'catalogos_operacion' },
      { id: 'master_lists',        label: 'Listas Maestras',          desc: 'Estados y categorías',           route: 'master_lists'        },
    ]
  },
];
