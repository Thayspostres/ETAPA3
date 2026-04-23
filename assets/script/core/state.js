/* =====================================================
   3. STATE — /assets/script/core/state.js
   TIPO: SERVICE + STATE GLOBAL
   VERSIÓN: ET2 — Agrega TRX tables, CAT_PROVEEDORES, LST_ESTADOS_PROCESO
   ===================================================== */

/* ── URL del backend (Google Apps Script) ── */
const API_URL = "https://script.google.com/macros/s/AKfycbyJhbqyS0n1ZwnhtY_lfWCZBmFPocF31kslP_dl6rLH_kWFgHyg7fH8Tv0Av8qXgnq8BA/exec";

/* ── Cache global de datos ── */
window.APP_CACHE = window.APP_CACHE || {};

/* ── Tabla activa (shared entre módulos) ── */
window.currentSheet = "";

/* ── Flags de carga ── */
window.lstLoaded = false;
window.catLoaded = false;
window.cgLoaded  = false;   // ET2: Compras y Gastos

/* ── Función de refresco del módulo actual ── */
window.CURRENT_MODULE_REFRESH = null;

/* ── Estado temporal: variantes y recetas ── */
window.variantesTemporales      = [];
window.imagenTemporalBase64     = "";
window.recetaBaseTemp           = {};
window.relacionRecetaTemporales = [];

/* ── Estado temporal ET2: Orden de Compra ── */
window.OC_TEMP_KEY   = 'erp_oc_temp';   // localStorage key para OC en progreso
window.GASTO_TEMP_KEY = 'erp_gasto_temp'; // localStorage key para gasto en progreso

/* =====================================================
   LST_CONFIG — Configuración de Listas Maestras
   ACTUALIZACIÓN ET2: + LST_ESTADOS_PROCESO
===================================================== */
const LST_CONFIG = {
  LST_UNIDADES:           ["ID_UNIDAD","NOMBRE","ABREVIATURA","TIPO_UNIDAD","ES_UNIDAD_BASE","FACTOR_CONVERSION","ACTIVO"],
  LST_TIPO_GASTO:         ["ID_TP_GASTO","NOMBRE","DESCRIPCION","ACTIVO"],
  LST_ESTADOS_PRODUCCION: ["ID_ESTADO_PROD","NOMBRE","COMENTARIO","ACTIVO"],
  LST_ESTADOS_INVENTARIO: ["ID_ESTADO_INV","NOMBRE","COMENTARIO","ACTIVO"],
  LST_SABORES:            ["ID_SABOR","NOMBRE","COMENTARIO","ACTIVO"],
  LST_PRESENTACIONES:     ["ID_PRESENTACION","NOMBRE","COMENTARIO","ACTIVO"],
  LST_CATEGORIAS:         ["ID_CATEGORIA","NOMBRE","COMENTARIO","ACTIVO"],
  LST_ALMACENES:          ["ID_ALMACEN","NOMBRE","UBICACION","COMENTARIO","ACTIVO"],
  LST_PUNTOS_VENTA:       ["ID_PUNTO_V","NOMBRE_LOCAL","RESPONSABLE","TELEFONO","DIRECCION","PORCENTAJE","DIAS_ENTREGA","LIMITE_CREDITO","FECHA_REGISTRO","ACTIVO"],

  /* ET2: Estados de proceso transaccionales */
  LST_ESTADOS_PROCESO: [
    "ID_ESTADOPRO",
    "NOMBRE",
    "TIPO_PROCESO",     /* OPERACION | PRODUCCION | VENTA | INVENTARIO */
    "COLOR_ESTADOPRO",  /* HEX para colorear chip en UI */
    "COMENTARIO",
    "ACTIVO"
  ],
};

/* Columnas visibles en tabla (subset de LST_CONFIG) */
const LST_COLS_VIS = {
  LST_UNIDADES:           ["NOMBRE","TIPO_UNIDAD","ACTIVO"],
  LST_TIPO_GASTO:         ["NOMBRE","DESCRIPCION","ACTIVO"],
  LST_ESTADOS_PRODUCCION: ["NOMBRE","COMENTARIO","ACTIVO"],
  LST_ESTADOS_INVENTARIO: ["NOMBRE","COMENTARIO","ACTIVO"],
  LST_SABORES:            ["NOMBRE","COMENTARIO","ACTIVO"],
  LST_PRESENTACIONES:     ["NOMBRE","COMENTARIO","ACTIVO"],
  LST_CATEGORIAS:         ["NOMBRE","COMENTARIO","ACTIVO"],
  LST_ALMACENES:          ["NOMBRE","UBICACION","COMENTARIO","ACTIVO"],
  LST_PUNTOS_VENTA:       ["NOMBRE_LOCAL","PORCENTAJE","DIAS_ENTREGA","LIMITE_CREDITO","ACTIVO"],
  LST_ESTADOS_PROCESO:    ["NOMBRE","TIPO_PROCESO","COLOR_ESTADOPRO","COMENTARIO","ACTIVO"],
};

/* Botones del módulo LST */
const LST_MODULES = [
  { key:'LST_UNIDADES',           icon:'fa-balance-scale',        label:'Unidades de Medida'  },
  { key:'LST_TIPO_GASTO',         icon:'fa-file-invoice-dollar',  label:'Tipos de Gasto'      },
  { key:'LST_ESTADOS_PRODUCCION', icon:'fa-tasks',                label:'Estados Producción'  },
  { key:'LST_ESTADOS_INVENTARIO', icon:'fa-warehouse',            label:'Estados Inventario'  },
  { key:'LST_ESTADOS_PROCESO',    icon:'fa-traffic-light',        label:'Estados de Proceso'  },
  { key:'LST_SABORES',            icon:'fa-ice-cream',            label:'Sabores'             },
  { key:'LST_PRESENTACIONES',     icon:'fa-box-open',             label:'Presentaciones'      },
  { key:'LST_CATEGORIAS',         icon:'fa-bread-slice',          label:'Categorías'          },
  { key:'LST_ALMACENES',          icon:'fa-warehouse',            label:'Almacenes'           },
  { key:'LST_PUNTOS_VENTA',       icon:'fa-store',                label:'Puntos de Venta'     },
];

/* =====================================================
   CAT_CONFIG — Configuración de Catálogos de Operación
   ACTUALIZACIÓN ET2: + CAT_PROVEEDORES
===================================================== */
const CAT_CONFIG = {
  CAT_MATERIA_PRIMA: [
    { field:"ID_MP",               type:"auto" },
    { field:"NOMBRE",              type:"text",     required:true },
    { field:"ID_UNIDAD",           type:"select",   source:"LST_UNIDADES",     key:"ID_UNIDAD",      display:"NOMBRE",  required:true },
    { field:"PORCION_ENVASE",      type:"number",   step:"0.01", required:true },
    { field:"COSTO_ENVASE",        type:"number",   step:"0.01", required:true },
    { field:"CANTIDAD_BASE_TOTAL", type:"auto" },
    { field:"FECHA_ALTA",          type:"auto" },
    { field:"COSTO_CALCULADO",     type:"auto" },
    { field:"COMENTARIO",          type:"textarea" },
    { field:"ACTIVO",              type:"checkbox" },
  ],
  CAT_PRODUCTOS: [
    { field:"ID_BP",        type:"auto" },
    { field:"NOMBRE",       type:"text",   required:true },
    { field:"ID_CATEGORIA", type:"select", source:"LST_CATEGORIAS",  key:"ID_CATEGORIA",  display:"NOMBRE", required:true },
    { field:"ID_SABOR",     type:"select", source:"LST_SABORES",     key:"ID_SABOR",      display:"NOMBRE", required:true },
    { field:"FECHA_ALTA",   type:"auto" },
    { field:"ACTIVO",       type:"checkbox" },
  ],
  CAT_VARIANTES_PRODUCTO: [
    { field:"ID_VARIANTE",     type:"auto" },
    { field:"ID_BP",           type:"select", source:"CAT_PRODUCTOS",           key:"ID_BP",           display:"NOMBRE",  required:true },
    { field:"ID_PRESENTACION", type:"select", source:"LST_PRESENTACIONES",      key:"ID_PRESENTACION", display:"NOMBRE",  required:true },
    { field:"VIDA_UTIL",       type:"number", min:0, max:365 },
    { field:"IMAGEN_THUMB",      type:"Miniatura" },
    { field:"FECHA_ALTA",      type:"auto" },
    { field:"ACTIVO",          type:"checkbox" },
  ],
  CAT_RECETAS: [
    { field:"ID_RECETA",   type:"auto" },
    { field:"ID_BP",       type:"select", source:"CAT_PRODUCTOS",          key:"ID_BP",       display:"NOMBRE",     required:true },
    { field:"ID_VARIANTE", type:"select", source:"CAT_VARIANTES_PRODUCTO", key:"ID_VARIANTE", display:"ID_VARIANTE", required:true },
    { field:"PORCIONES",   type:"number", required:true },
    { field:"COSTO_RECETA",type:"auto" },
    { field:"FECHA_ALTA",  type:"auto" },
    { field:"ACTIVO",      type:"checkbox" },
  ],
  REL_RECETA_MP: [
    { field:"ID_REL_RECETA", type:"auto" },
    { field:"ID_RECETA",     type:"select", source:"CAT_RECETAS",      key:"ID_RECETA", display:"ID_RECETA", required:true },
    { field:"ID_MP",         type:"select", source:"CAT_MATERIA_PRIMA",key:"ID_MP",     display:"NOMBRE",    required:true },
    { field:"ID_UNIDAD",     type:"select", source:"LST_UNIDADES",     key:"ID_UNIDAD", display:"NOMBRE",    required:true },
    { field:"CANTIDAD",      type:"number", step:"0.01", required:true },
    { field:"INSTRUCCIONES", type:"textarea" },
    { field:"COSTO_IMP_USADO",type:"auto" },
    { field:"FECHA_ALTA",    type:"auto" },
    { field:"ACTIVO",        type:"checkbox" },
  ],

  /* ET2: Catálogo de Proveedores */
  CAT_PROVEEDORES: [
    { field:"ID_PROVEEDOR",     type:"auto" },
    { field:"NOMBRE",           type:"text",     required:true },
    { field:"CONTACTO",         type:"text" },
    { field:"TELEFONO",         type:"text" },
    { field:"EMAIL",            type:"text" },
    { field:"RAZONSOCIAL",      type:"text" },
    { field:"RFC",              type:"text" },
    { field:"REGIMENFISCAL",    type:"select",   source:"_REGIMENES",      key:"valor",  display:"label" },
    { field:"USOCFDI",          type:"select",   source:"_USOS_CFDI",      key:"valor",  display:"label" },
    { field:"MONEDA",           type:"select",   source:"_MONEDAS",        key:"valor",  display:"label" },
    { field:"DIASCREDITO",      type:"number",   min:0, max:365 },
    { field:"DIRECCION",        type:"textarea" },
    { field:"GOOGLE_MAPS_LINK", type:"text" },
    { field:"NOTAS",            type:"textarea" },
    { field:"FECHA_ALTA",       type:"auto" },
    { field:"ACTIVO",           type:"checkbox" },
  ],
};

/* Columnas visibles en tabla CAT */
const CAT_COLS_VIS = {
  CAT_MATERIA_PRIMA:      ["NOMBRE","ID_UNIDAD","PORCION_ENVASE","COSTO_ENVASE","COSTO_CALCULADO","ACTIVO"],
  CAT_PRODUCTOS:          ["NOMBRE","ID_CATEGORIA","ID_SABOR","ACTIVO"],
  CAT_VARIANTES_PRODUCTO: ["IMAGEN_THUMB","ID_BP","ID_PRESENTACION","VIDA_UTIL","FECHA_ALTA","ACTIVO"],
  CAT_RECETAS:            ["ID_BP","ID_VARIANTE","PORCIONES","COSTO_RECETA","ACTIVO"],
  REL_RECETA_MP:          ["ID_RECETA","ID_MP","ID_UNIDAD","CANTIDAD","COSTO_IMP_USADO","ACTIVO"],
  CAT_PROVEEDORES:        ["NOMBRE","CONTACTO","TELEFONO","MONEDA","DIASCREDITO","ACTIVO"],
};

/* Botones del módulo CAT */
const CAT_MODULES = [
  { key:'CAT_MATERIA_PRIMA',      icon:'fa-mortar-pestle', label:'Materia Prima' },
  { key:'CAT_PRODUCTOS',          icon:'fa-cookie-bite',   label:'Productos'     },
  { key:'CAT_VARIANTES_PRODUCTO', icon:'fa-tags',          label:'Variantes'     },
  { key:'CAT_RECETAS',            icon:'fa-book-open',     label:'Recetas'       },
  { key:'REL_RECETA_MP',          icon:'fa-list-check',    label:'Rel. Receta'   },
];

/* Tablas relacionadas para refresco inteligente */
const CAT_TABLAS_REFRESCAR = {
  CAT_MATERIA_PRIMA:       ["CAT_MATERIA_PRIMA"],
  CAT_PRODUCTOS:           ["CAT_PRODUCTOS","CAT_VARIANTES_PRODUCTO"],
  CAT_VARIANTES_PRODUCTO:  ["CAT_PRODUCTOS","CAT_VARIANTES_PRODUCTO"],
  CAT_RECETAS:             ["CAT_RECETAS","REL_RECETA_MP"],
  REL_RECETA_MP:           ["CAT_RECETAS","REL_RECETA_MP"],
};

/* =====================================================
   TRX_CONFIG — Configuración de Transacciones ET2
   Define campos y estructura de las tablas TRX
===================================================== */
const TRX_CONFIG = {
  /* Cabecera de Orden de Compra */
  TRX_ORDEN_COMPRA: [
    "ID_OCOMPRA",
    "ID_PROVEEDOR",
    "ID_TP_GASTO",
    "ID_ALMACEN",
    "SUBTOTAL",
    "IMPUESTO",
    "TOTAL_OC",
    "COMENTARIO",
    "FECHA_ALTA",
    "IMAGEN_OC",
    "ID_ESTADOPRO",
  ],
  /* Detalle de Orden de Compra */
  TRX_ORDEN_COMPRA_DET: [
    "ID_DET_OC",
    "ID_OCOMPRA",
    "ID_MP",
    "CANTIDAD",
    "COSTO_UNITARIO",
    "SUBTOTAL",
  ],
  /* Registro de Gasto */
  TRX_REGISTRO_GASTO: [
    "ID_RGASTO",
    "ID_TP_GASTO",
    "MONTO",
    "METODO_PAGO",
    "REFERENCIA_PAGO",
    "DESCRIPCION",
    "ID_PROVEEDOR",
    "FECHA_ALTA",
    "IMAGEN_RG",
    "ID_ESTADOPRO",
  ],
  /* Motor de inventario — cálculo dinámico */
  TRX_MOV_INV: [
    "ID_MOV",
    "ID_MP",
    "ID_ALMACEN",
    "TIPO_MOV",         /* COMPRA | PRODUCCION | AJUSTE | VENTA | MERMA */
    "CANTIDAD",         /* positivo = entrada, negativo = salida */
    "COSTO_UNITARIO",
    "TOTAL_MOV",
    "FECHA_MOV",
    "ORIGEN_TIPO",      /* TRX_ORDEN_COMPRA | TRX_PRODUCCION | AJUSTE_MANUAL */
    "ORIGEN_ID",        /* FK al registro origen */
    "NOTAS",
    "FECHA_ALTA",
  ],
};

/* Columnas visibles TRX */
const TRX_COLS_VIS = {
  TRX_ORDEN_COMPRA:     ["ID_OCOMPRA","ID_PROVEEDOR","ID_TP_GASTO","TOTAL_OC","FECHA_ALTA","ID_ESTADOPRO"],
  TRX_ORDEN_COMPRA_DET: ["ID_OCOMPRA","ID_MP","CANTIDAD","COSTO_UNITARIO","SUBTOTAL"],
  TRX_REGISTRO_GASTO:   ["ID_RGASTO","ID_TP_GASTO","MONTO","METODO_PAGO","FECHA_ALTA","ID_ESTADOPRO"],
  TRX_MOV_INV:          ["ID_MP","ID_ALMACEN","TIPO_MOV","CANTIDAD","COSTO_UNITARIO","FECHA_MOV","ORIGEN_TIPO"],
};

/* Estados de proceso predefinidos (seed data) */
const ESTADOS_PROCESO_SEED = [
  { NOMBRE:"BORRADOR",   TIPO_PROCESO:"OPERACION",  COLOR_ESTADOPRO:"#6b7280", COMENTARIO:"Registro iniciado, aún no guardado definitivamente" },
  { NOMBRE:"PENDIENTE",  TIPO_PROCESO:"OPERACION",  COLOR_ESTADOPRO:"#f59e0b", COMENTARIO:"Registro incompleto, requiere acción del usuario"     },
  { NOMBRE:"PROCESADO",  TIPO_PROCESO:"OPERACION",  COLOR_ESTADOPRO:"#3b82f6", COMENTARIO:"Registro guardado y enviado al sistema"               },
  { NOMBRE:"CERRADO",    TIPO_PROCESO:"OPERACION",  COLOR_ESTADOPRO:"#10b981", COMENTARIO:"Registro finalizado, sin posibilidad de cambios"      },
  { NOMBRE:"CANCELADO",  TIPO_PROCESO:"OPERACION",  COLOR_ESTADOPRO:"#ef4444", COMENTARIO:"Registro anulado"                                      },
  { NOMBRE:"ACTIVO",     TIPO_PROCESO:"PRODUCCION", COLOR_ESTADOPRO:"#8b5cf6", COMENTARIO:"Orden de producción en proceso"                       },
  { NOMBRE:"CRITICO",    TIPO_PROCESO:"INVENTARIO", COLOR_ESTADOPRO:"#dc2626", COMENTARIO:"Stock agotado — requiere reabastecimiento urgente"     },
  { NOMBRE:"MINIMO",     TIPO_PROCESO:"INVENTARIO", COLOR_ESTADOPRO:"#f97316", COMENTARIO:"Stock por debajo del mínimo recomendado"              },
  { NOMBRE:"OPTIMO",     TIPO_PROCESO:"INVENTARIO", COLOR_ESTADOPRO:"#22c55e", COMENTARIO:"Stock en niveles adecuados"                           },
];

/* Métodos de pago disponibles */
const METODOS_PAGO = [
  { valor:"EFECTIVO",      label:"💵 Efectivo"      },
  { valor:"TRANSFERENCIA", label:"🏦 Transferencia" },
  { valor:"CREDITO",       label:"💳 Crédito"       },
  { valor:"DEBITO",        label:"💳 Débito"        },
  { valor:"CHEQUE",        label:"📄 Cheque"        },
];
