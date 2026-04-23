/* =====================================================
   2. CFG TABLES — /assets/script/config/cfg_tables.js
   TIPO: CONFIG (solo datos, sin lógica)
   Define las tablas de configuración inicial del sistema:
     - CFG_PERFIL (padre)        → datos del usuario responsable
     - CFG_DATOS_NEGOCIO (hija)  → identidad + fiscal + contacto
   Consumido por: setup_wizard.js, perfil_negocio.js, boot_guard.js
   ===================================================== */

/* ── Esquema CFG_PERFIL (tabla padre) ── */
const CFG_PERFIL_SCHEMA = [
  { field: "ID_PERFIL",          type: "auto" },
  { field: "NOMBRE_RESPONSABLE", type: "text",   required: true },
  { field: "EMAIL",              type: "email",  required: true },
  { field: "TELEFONO",           type: "tel",    required: true },
  { field: "ROL",                type: "select", required: true, source: "__ROLES__" },
  { field: "FECHA_ALTA",         type: "auto" },
  { field: "ACTIVO",             type: "checkbox" },
];

/* ── Esquema CFG_DATOS_NEGOCIO (tabla hija) ── */
const CFG_DATOS_NEGOCIO_SCHEMA = [
  { field: "ID_NEGOCIO",     type: "auto" },
  { field: "ID_PERFIL",      type: "auto" },   /* FK → CFG_PERFIL */

  /* Identidad Visual */
  { field: "NOMBRE_NEGOCIO", type: "text",     required: true },
  { field: "SLOGAN",         type: "textarea" },
  { field: "LOGO",           type: "image" },
  { field: "BANNER",         type: "image" },
  { field: "COLOR_PRIMARIO", type: "color",    required: true, default: "#63b3ed" },
  { field: "COLOR_SECUNDARIO", type: "color",  required: true, default: "#4fd1c5" },

  /* Datos Fiscales */
  { field: "RAZONSOCIAL",    type: "text" },
  { field: "RFC",            type: "text" },
  { field: "REGIMENFISCAL",  type: "select", source: "__REGIMENES__" },
  { field: "USOCFDI",        type: "select", source: "__USOS_CFDI__" },

  /* Configuración de Operación */
  { field: "MONEDA",         type: "select", required: true, source: "__MONEDAS__", default: "MXN" },
  { field: "IVA",            type: "number", step: "0.01", min: 0, max: 100 },
  { field: "MARGENUTILIDAD", type: "number", step: "0.01", min: 0, max: 500 },
  { field: "DIASCREDITO",    type: "number", min: 0 },
  { field: "NOTAS",          type: "textarea" },

  /* Contacto y Ubicación */
  { field: "WHATSAPP",       type: "tel",  required: true },
  { field: "DIRECCION",      type: "text" },                 /* string final armado */
  { field: "GOOGMAPSLINK",   type: "url" },
  { field: "FACEBOOK",       type: "url" },
  { field: "INSTAGRAM",      type: "url" },
  { field: "TIKTOK",         type: "url" },
  { field: "PAGWEB",         type: "url" },

  /* Meta */
  { field: "FECHA_ALTA",     type: "auto" },
  { field: "ACTIVO",          type: "checkbox" },
];

/* =====================================================
   CATÁLOGOS AUXILIARES (listas locales)
   No viven en BD, son fijos y universales.
===================================================== */

const CFG_LISTA_ROLES = [
  { value: "USUARIO",       label: "Usuario" },
  { value: "GENERAL",       label: "General" },
  { value: "ADMINISTRADOR", label: "Administrador" },
  { value: "SUPER_ADMIN",   label: "Super Admin" },
  { value: "SYSTEMS",       label: "Systems" },
];

const CFG_LISTA_REGIMENES = [
  { value: "601", label: "601 - General de Ley Personas Morales" },
  { value: "612", label: "612 - Personas Físicas con Actividades Empresariales" },
  { value: "621", label: "621 - Incorporación Fiscal" },
  { value: "625", label: "625 - Actividades con Plataformas Tecnológicas" },
  { value: "626", label: "626 - RESICO" },
];

const CFG_LISTA_USOS_CFDI = [
  { value: "G01", label: "G01 - Adquisición de mercancías" },
  { value: "G03", label: "G03 - Gastos en general" },
  { value: "P01", label: "P01 - Por definir" },
  { value: "S01", label: "S01 - Sin efectos fiscales" },
];

const CFG_LISTA_MONEDAS = [
  { value: "MXN", label: "MXN — Peso Mexicano" },
  { value: "USD", label: "USD — Dólar Americano" },
  { value: "EUR", label: "EUR — Euro" },
];

/* =====================================================
   DATOS DE DIRECCIÓN — cascada País > Estado > Ciudad
   Dataset mínimo embebido (sin dependencias externas).
   El usuario puede escribir libremente en CP / Calle.
===================================================== */
const CFG_DATA_PAISES = [
  {
    code: "MX", nombre: "México",
    estados: [
      { nombre: "Aguascalientes",     ciudades: ["Aguascalientes","Jesús María","Calvillo"] },
      { nombre: "Baja California",    ciudades: ["Tijuana","Mexicali","Ensenada","Rosarito","Tecate"] },
      { nombre: "Baja California Sur",ciudades: ["La Paz","Los Cabos","Loreto","Comondú"] },
      { nombre: "Campeche",           ciudades: ["Campeche","Ciudad del Carmen","Champotón"] },
      { nombre: "Chiapas",            ciudades: ["Tuxtla Gutiérrez","San Cristóbal","Tapachula","Palenque"] },
      { nombre: "Chihuahua",          ciudades: ["Chihuahua","Ciudad Juárez","Delicias","Parral"] },
      { nombre: "Ciudad de México",   ciudades: ["Álvaro Obregón","Benito Juárez","Coyoacán","Cuauhtémoc","Iztapalapa","Miguel Hidalgo","Tlalpan","Xochimilco"] },
      { nombre: "Coahuila",           ciudades: ["Saltillo","Torreón","Monclova","Piedras Negras"] },
      { nombre: "Colima",             ciudades: ["Colima","Manzanillo","Tecomán","Villa de Álvarez"] },
      { nombre: "Durango",            ciudades: ["Durango","Gómez Palacio","Lerdo"] },
      { nombre: "Estado de México",   ciudades: ["Toluca","Ecatepec","Naucalpan","Tlalnepantla","Nezahualcóyotl"] },
      { nombre: "Guanajuato",         ciudades: ["León","Guanajuato","Celaya","Irapuato","Salamanca"] },
      { nombre: "Guerrero",           ciudades: ["Acapulco","Chilpancingo","Iguala","Zihuatanejo"] },
      { nombre: "Hidalgo",            ciudades: ["Pachuca","Tulancingo","Tula","Huejutla"] },
      { nombre: "Jalisco",            ciudades: ["Guadalajara","Zapopan","Tlaquepaque","Tonalá","Puerto Vallarta"] },
      { nombre: "Michoacán",          ciudades: ["Morelia","Uruapan","Zamora","Lázaro Cárdenas"] },
      { nombre: "Morelos",            ciudades: ["Cuernavaca","Cuautla","Jiutepec","Temixco"] },
      { nombre: "Nayarit",            ciudades: ["Tepic","Bahía de Banderas","Xalisco"] },
      { nombre: "Nuevo León",         ciudades: ["Monterrey","Guadalupe","San Nicolás","San Pedro","Apodaca"] },
      { nombre: "Oaxaca",             ciudades: ["Oaxaca","Salina Cruz","Juchitán","Tuxtepec"] },
      { nombre: "Puebla",             ciudades: ["Puebla","Tehuacán","Cholula","Atlixco"] },
      { nombre: "Querétaro",          ciudades: ["Querétaro","San Juan del Río","El Marqués","Corregidora"] },
      { nombre: "Quintana Roo",       ciudades: ["Cancún","Playa del Carmen","Chetumal","Tulum","Cozumel"] },
      { nombre: "San Luis Potosí",    ciudades: ["San Luis Potosí","Soledad","Ciudad Valles","Matehuala"] },
      { nombre: "Sinaloa",            ciudades: ["Culiacán","Mazatlán","Los Mochis","Guasave"] },
      { nombre: "Sonora",             ciudades: ["Hermosillo","Ciudad Obregón","Nogales","Navojoa","Guaymas"] },
      { nombre: "Tabasco",            ciudades: ["Villahermosa","Cárdenas","Comalcalco"] },
      { nombre: "Tamaulipas",         ciudades: ["Reynosa","Matamoros","Nuevo Laredo","Tampico","Victoria"] },
      { nombre: "Tlaxcala",           ciudades: ["Tlaxcala","Huamantla","Apizaco"] },
      { nombre: "Veracruz",           ciudades: ["Veracruz","Xalapa","Coatzacoalcos","Córdoba","Poza Rica"] },
      { nombre: "Yucatán",            ciudades: ["Mérida","Valladolid","Progreso","Tizimín"] },
      { nombre: "Zacatecas",          ciudades: ["Zacatecas","Guadalupe","Fresnillo"] },
    ]
  },
  {
    code: "US", nombre: "Estados Unidos",
    estados: [
      { nombre: "California",  ciudades: ["Los Angeles","San Francisco","San Diego","Sacramento"] },
      { nombre: "Texas",       ciudades: ["Houston","Dallas","Austin","San Antonio"] },
      { nombre: "Florida",     ciudades: ["Miami","Orlando","Tampa","Jacksonville"] },
      { nombre: "New York",    ciudades: ["New York City","Buffalo","Rochester"] },
      { nombre: "Arizona",     ciudades: ["Phoenix","Tucson","Mesa"] },
    ]
  },
  {
    code: "ES", nombre: "España",
    estados: [
      { nombre: "Madrid",      ciudades: ["Madrid","Alcalá de Henares","Móstoles"] },
      { nombre: "Cataluña",    ciudades: ["Barcelona","Tarragona","Girona","Lérida"] },
      { nombre: "Andalucía",   ciudades: ["Sevilla","Málaga","Granada","Córdoba"] },
      { nombre: "Valencia",    ciudades: ["Valencia","Alicante","Castellón"] },
    ]
  },
  {
    code: "CO", nombre: "Colombia",
    estados: [
      { nombre: "Cundinamarca",ciudades: ["Bogotá","Soacha","Chía"] },
      { nombre: "Antioquia",   ciudades: ["Medellín","Bello","Envigado"] },
      { nombre: "Valle del Cauca", ciudades: ["Cali","Palmira","Buenaventura"] },
    ]
  },
  {
    code: "AR", nombre: "Argentina",
    estados: [
      { nombre: "Buenos Aires",ciudades: ["Buenos Aires","La Plata","Mar del Plata"] },
      { nombre: "Córdoba",     ciudades: ["Córdoba","Villa Carlos Paz","Río Cuarto"] },
      { nombre: "Santa Fe",    ciudades: ["Rosario","Santa Fe"] },
    ]
  },
  {
    code: "PE", nombre: "Perú",
    estados: [
      { nombre: "Lima",        ciudades: ["Lima","Callao","Miraflores"] },
      { nombre: "Cusco",       ciudades: ["Cusco","Urubamba"] },
    ]
  },
  {
    code: "CL", nombre: "Chile",
    estados: [
      { nombre: "Metropolitana", ciudades: ["Santiago","Puente Alto","Maipú"] },
      { nombre: "Valparaíso",    ciudades: ["Valparaíso","Viña del Mar"] },
    ]
  },
  {
    code: "OTHER", nombre: "Otro país",
    estados: [] /* permitirá entrada libre */
  },
];

/* Exponer catálogos auxiliares bajo un registro único para poblar selects */
window.CFG_LOOKUPS = {
  __ROLES__:      CFG_LISTA_ROLES,
  __REGIMENES__:  CFG_LISTA_REGIMENES,
  __USOS_CFDI__:  CFG_LISTA_USOS_CFDI,
  __MONEDAS__:    CFG_LISTA_MONEDAS,
};
