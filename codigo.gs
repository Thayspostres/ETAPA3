/* ════════════════════════════════════════════════════════════════════════════
 * ERP — BACKEND GOOGLE APPS SCRIPT (v2.0)
 *
 * Refactor completo y modular del backend del ERP.
 * Preserva 100% de la funcionalidad existente y añade:
 *   • Soporte para CFG_PERFIL (tabla padre)
 *   • Soporte para CFG_DATOS_NEGOCIO (tabla hija, vinculada por ID_PERFIL)
 *   • Validación de estado del sistema (SIN_PERFIL / SIN_NEGOCIO / COMPLETO)
 *   • Subida de LOGO y BANNER a Drive (mismo patrón que imágenes de variantes)
 *   • Normalización de RFC, redes sociales, email, teléfono, dirección
 *   • Bootstrap automático de hojas CFG_* si no existen
 *
 * Secciones:
 *   1. CONFIGURACIÓN GLOBAL
 *   2. BOOTSTRAP DE HOJAS (auto-creación de CFG_*)
 *   3. ENTRY POINTS (doGet, doPost, buildResponse)
 *   4. LECTURA DE DATOS
 *   5. CRUD GENÉRICO
 *   6. FORMATO VISUAL Y REGLAS DE DATO
 *   7. VALIDACIONES Y NORMALIZACIÓN
 *   8. MAESTRO DE PRODUCTOS (CAT_PRODUCTOS + CAT_VARIANTES_PRODUCTO)
 *   9. MAESTRO DE RECETAS (CAT_RECETAS + REL_RECETA_MP)
 *   10. CÁLCULO DE COSTOS
 *   11. CFG_PERFIL — API
 *   12. CFG_DATOS_NEGOCIO — API
 *   13. ESTADO DEL SISTEMA
 *   14. IMÁGENES EN DRIVE
 *   15. INTEGRIDAD REFERENCIAL Y CASCADAS
 *   16. UTILIDADES
 * ════════════════════════════════════════════════════════════════════════════ */


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 1 — CONFIGURACIÓN GLOBAL
 * ════════════════════════════════════════════════════════════════════════════ */

const SPREADSHEET_ID = "12-F3uR0x-mhN2sCdz8KFrokQ56Iq1J3kmafsFL7wX4Y";
const FOLDER_IMG_ID  = "10Uk8_NGgUl2pJKeXLsadOPggVhlEa7IS";
const CACHE_TIME     = 15300;  // 6 h

let global_ss = null;

/**
 * Obtiene el spreadsheet (cache en memoria para la ejecución).
 */
function getSpreadsheet() {
  if (global_ss) return global_ss;
  global_ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return global_ss;
}

/**
 * Obtiene una hoja por nombre. Si no existe y es CFG_*, la crea con su schema.
 * @throws Error si la hoja no existe y no puede crearse.
 */
function getSheet(name) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(name);

  // Bootstrap silencioso para tablas CFG_*
  if (!sheet && CFG_SCHEMAS[name]) {
    sheet = _crearHojaCFG(name, ss);
  }

  if (!sheet) throw new Error("La tabla '" + name + "' no existe");
  return sheet;
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 2 — BOOTSTRAP DE HOJAS CFG_*
 *    Define los schemas (encabezados) y crea las hojas automáticamente.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Encabezados esperados para las tablas de configuración.
 * Si la hoja no existe y se intenta escribir, se creará con estos headers.
 */
const CFG_SCHEMAS = {
  CFG_PERFIL: [
    "ID_PERFIL",
    "NOMBRE_RESPONSABLE",
    "EMAIL",
    "TELEFONO",
    "ROL",
    "FECHA_ALTA",
    "ACTIVO"
  ],
  CFG_DATOS_NEGOCIO: [
    "ID_NEGOCIO",
    "ID_PERFIL",
    "NOMBRE_NEGOCIO",
    "SLOGAN",
    "LOGO",
    "BANNER",
    "COLOR_PRIMARIO",
    "COLOR_SECUNDARIO",
    "RAZONSOCIAL",
    "RFC",
    "REGIMENFISCAL",
    "USOCFDI",
    "MONEDA",
    "IVA",
    "MARGENUTILIDAD",
    "DIASCREDITO",
    "NOTAS",
    "WHATSAPP",
    "DIRECCION",
    "GOOGMAPSLINK",
    "FACEBOOK",
    "INSTAGRAM",
    "TIKTOK",
    "PAGWEB",
    "FECHA_ALTA",
    "ACTIVO"
  ]
};

/**
 * Crea una hoja CFG_* con sus encabezados y un formato básico.
 * @private
 */
function _crearHojaCFG(nombre, ss) {
  const headers = CFG_SCHEMAS[nombre];
  if (!headers) return null;

  const sheet = ss.insertSheet(nombre);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);

  // Formato del header
  sheet.getRange(1, 1, 1, headers.length)
       .setFontWeight("bold")
       .setBackground("#1e293b")
       .setFontColor("#ffffff");
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, headers.length);

  Logger.log("[BOOTSTRAP] Hoja creada automáticamente: " + nombre);
  return sheet;
}

/**
 * ENTRY MANUAL: ejecutar UNA sola vez para asegurar que existen las hojas CFG_*.
 * Puedes correrla desde el editor Apps Script → Ejecutar → bootstrapSistema.
 */
function bootstrapSistema() {
  const ss = getSpreadsheet();
  Object.keys(CFG_SCHEMAS).forEach(nombre => {
    if (!ss.getSheetByName(nombre)) _crearHojaCFG(nombre, ss);
  });
  limpiarCache();
  return "Bootstrap completado. Hojas CFG_* listas.";
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 3 — ENTRY POINTS (doGet, doPost, buildResponse)
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Respuesta HTTP uniforme en JSON.
 */
function buildResponse(output) {
  return ContentService
    .createTextOutput(JSON.stringify(output))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * GET — carga inicial.
 *   ?tabla=X → devuelve solo esa tabla
 *   sin params → devuelve TODO el spreadsheet cacheado
 */
function doGet(e) {
  try {
    const tabla = e?.parameter?.tabla;
    if (tabla) {
      return buildResponse({ status: "success", data: leerTablaEspecifica(tabla) });
    }
    return buildResponse({ status: "success", data: cargarSistema() });
  } catch (err) {
    Logger.log("[doGet] " + err.message);
    return buildResponse({ status: "error", message: err.message });
  }
}

/**
 * POST — operaciones.
 * Ruta por `action`. Acciones soportadas:
 *   insertar, update, delete
 *   insertar_maestro_producto
 *   save_receta_completa
 *   guardar_config
 *   crearperfil, obtenerperfil
 *   crearnegocio, obtenernegocio
 *   obtenerestado, validarestadosistema
 */
function doPost(e) {
  try {
    const contents = e?.postData?.contents;
    if (!contents) return buildResponse({ status: "error", message: "No data" });

    const dataRaw = JSON.parse(contents);
    const data    = normalizarObjeto(dataRaw);
    const action  = (data.ACTION || dataRaw.action || "").toString().toLowerCase();
    const tabla   = data.TABLA  || dataRaw.tabla;

    let result = { status: "error", message: "Acción no válida" };

    /* ── Procesamiento de imágenes base64 (patrón universal) ─────────────── */
    procesarImagenesBase64(data, dataRaw, tabla);

    /* ── Ruteo de acciones ───────────────────────────────────────────────── */
    switch (action) {

      /* CRUD genérico */
      case "insertar":
        result = insertarRegistro(tabla, data);
        break;

      case "update":
        result = actualizarRegistro(tabla, data);
        break;

      case "delete":
        const idDel =
          data.ID || data.ID_MP || data.ID_BP || data.ID_VARIANTE ||
          data.ID_PERFIL || data.ID_NEGOCIO || data.ID_RECETA ||
          data.ID_PROVEEDOR || data.ID_OCOMPRA || data.ID_RGASTO ||
          dataRaw.id;
        result = eliminarRegistro(tabla, idDel);
        break;

      /* Flujos especiales (maestro-detalle) */
      case "insertar_maestro_producto":
        result = guardarMaestroProducto(data);
        break;

      case "save_receta_completa":
        result = guardarRecetaCompleta(
          normalizarObjeto(dataRaw.header || {}),
          (dataRaw.items || []).map(i => normalizarObjeto(i))
        );
        break;

      case "guardar_config":
        result = guardarConfigNegocio(data);
        break;

      /* Configuración del sistema */
      case "crearperfil":
        result = crearPerfil(data);
        break;

      case "obtenerperfil":
        result = obtenerPerfil(data.ID_PERFIL || "");
        break;

      case "crearnegocio":
        result = crearNegocio(data);
        break;

      case "obtenernegocio":
        result = obtenerNegocio(data.ID_PERFIL || "");
        break;

      case "obtenerestado":
      case "validarestadosistema":
        result = validarEstadoSistema();
        break;

      /* ── ET2: Compras y Gastos ─────────────────────────────────────────── */
      case "insertar_orden_compra":
        result = insertarOrdenCompra(dataRaw);
        break;

      case "insertar_gasto":
        result = insertarGasto(normalizarObjeto(dataRaw));
        break;
    }

    /* ── Respuesta enriquecida: refrescar tablas relacionadas ─────────────── */
    if (result && result.status === "success") {
      SpreadsheetApp.flush();

      const solicitadas = dataRaw.tablas_a_refrescar || [result.tabla || tabla];
      const actualizaciones = {};

      solicitadas.forEach(t => {
        if (t) {
          try { actualizaciones[t] = leerTablaEspecifica(t); }
          catch (_) { /* hoja no existe aún: se ignora */ }
        }
      });

      return buildResponse({
        status: "success",
        id: result.id || "",
        tabla: result.tabla || tabla,
        multiTablas: actualizaciones,
        extra: result.extra || null
      });
    }

    return buildResponse(result);

  } catch (err) {
    Logger.log("[doPost] " + err.message + "\n" + err.stack);
    return buildResponse({ status: "error", message: "Servidor: " + err.message });
  }
}

/**
 * Procesa todos los campos *_BASE64 del payload, los sube a Drive y asigna la URL
 * pública al campo correspondiente.
 *
 *   IMAGEN_BASE64 → IMAGEN, IMAGEN_URL, IMAGEN_THUMB, IMAGEN_ID
 *   LOGO_BASE64   → LOGO
 *   BANNER_BASE64 → BANNER
 *
 * @private
 */
function procesarImagenesBase64(data, dataRaw, tabla) {
  // IMAGEN (flujo histórico)
  const imgB64 = data.IMAGEN_BASE64 || dataRaw.imagen_base64;
  if (imgB64 && String(imgB64).includes("base64")) {
    const img = guardarImagenEnDrive(imgB64, data.NOMBRE || "img");
    data.IMAGEN       = img.url;
    data.IMAGEN_URL   = img.url;
    data.IMAGEN_THUMB = img.thumbUrl;
    data.IMAGEN_ID    = img.fileId;
  }

  // LOGO (CFG_DATOS_NEGOCIO)
  const logoB64 = data.LOGO_BASE64 || dataRaw.logo_base64;
  if (logoB64 && String(logoB64).includes("base64")) {
    const img = guardarImagenEnDrive(logoB64, "LOGO_" + (data.NOMBRE_NEGOCIO || "negocio"));
    data.LOGO     = img.url;
    data.LOGO_ID  = img.fileId;
  }

  // BANNER (CFG_DATOS_NEGOCIO)
  const banB64 = data.BANNER_BASE64 || dataRaw.banner_base64;
  if (banB64 && String(banB64).includes("base64")) {
    const img = guardarImagenEnDrive(banB64, "BANNER_" + (data.NOMBRE_NEGOCIO || "negocio"));
    data.BANNER    = img.url;
    data.BANNER_ID = img.fileId;
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 4 — LECTURA DE DATOS
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Lee una tabla y la devuelve como array de objetos.
 * Si la hoja no existe y es CFG_*, se crea vacía.
 */
function leerTablaEspecifica(nombreTabla) {
  const sheet  = getSheet(nombreTabla);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0];
  return values.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => {
      let val = row[i];
      if (val instanceof Date) val = val.toISOString();
      obj[h] = val;
    });
    return obj;
  });
}

/**
 * Carga TODAS las hojas del spreadsheet (con cache de 6 h).
 * Si la payload es demasiado grande (>90KB), no se cachea.
 */
function cargarSistema() {
  const cache = CacheService.getScriptCache();

  try {
    const cached = cache.get("ERP_CACHE");
    if (cached && cached !== "undefined" && cached !== "null") {
      return JSON.parse(cached);
    }
  } catch (_) { /* cache corrupto: se ignora */ }

  const ss = getSpreadsheet();
  const result = {};

  ss.getSheets().forEach(s => {
    const name = s.getName();
    try { result[name] = leerTablaEspecifica(name); }
    catch (_) { result[name] = []; }
  });

  try {
    const stringData = JSON.stringify(result);
    if (stringData.length < 90000) cache.put("ERP_CACHE", stringData, CACHE_TIME);
  } catch (_) {
    Logger.log("[cargarSistema] datos demasiado grandes para cache");
  }

  return result;
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 5 — CRUD GENÉRICO
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Inserta un registro en cualquier tabla.
 * - Si la tabla empieza por ID_, auto-genera el ID.
 * - Si incluye FECHA y no trae valor, asigna new Date().
 * - Valores se almacenan como Date/Number puros; el formato visual va aparte.
 */
function insertarRegistro(tabla, data) {
  const sheet = getSheet(tabla);
  if (sheet.getLastColumn() === 0)
    return { status: "error", message: "Tabla sin estructura" };

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];

  const row = headers.map((campo, i) => {
    if (i === 0 && String(campo).startsWith("ID_")) return generarID(tabla);

    let valorOriginal = data?.[campo];
    if (String(campo).includes("FECHA") && !valorOriginal) valorOriginal = new Date();

    return aplicarReglasFormato(campo, valorOriginal ?? "", data, tabla);
  });

  const newRowIndex = sheet.getLastRow() + 1;
  sheet.appendRow(row);
  aplicarFormatosVisuales(sheet, headers, newRowIndex);

  limpiarCache();
  return { status: "success", id: row[0], tabla: tabla };
}

/**
 * Actualiza un registro por ID (columna 0).
 * Solo sobrescribe campos presentes en `data`. Columna 0 (ID) es inmutable.
 */
function actualizarRegistro(tabla, data) {
  const sheet  = getSheet(tabla);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];

  const idCampoCol0 = String(headers[0]).toUpperCase().trim();
  const idBuscado   = String(data[idCampoCol0] || data.ID || data.id);

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]) === idBuscado) {
      headers.forEach((h, j) => {
        const hMayus = String(h).toUpperCase().trim();
        if (data[hMayus] !== undefined && j !== 0) {
          sheet.getRange(i + 1, j + 1)
               .setValue(aplicarReglasFormato(h, data[hMayus], data, tabla));
        }
      });
      aplicarFormatosVisuales(sheet, headers, i + 1);
      limpiarCache();
      return { status: "success", tabla: tabla };
    }
  }

  return { status: "error", message: "ID " + idBuscado + " no encontrado en " + tabla };
}

/**
 * Eliminar un registro.
 * - CAT_MATERIA_PRIMA: BLOQUEA si está en uso (FK constraint).
 * - CAT_PRODUCTOS: CASCADA sobre variantes (+ sus imágenes).
 * - CAT_RECETAS: CASCADA sobre REL_RECETA_MP.
 * - CAT_VARIANTES_PRODUCTO: borra su imagen de Drive.
 * - CFG_PERFIL: CASCADA sobre CFG_DATOS_NEGOCIO vinculado.
 * - CFG_DATOS_NEGOCIO: borra LOGO/BANNER de Drive.
 */
function eliminarRegistro(tabla, id) {
  try {
    const idStr = String(id || "").trim();
    if (!idStr) return { status: "error", message: "ID inválido" };

    // 🔒 BLOQUEO: Materia Prima en uso
    if (tabla === "CAT_MATERIA_PRIMA") {
      const conflicto = verificarUsoMateriaPrima(idStr);
      if (conflicto) return { status: "error", message: conflicto };
    }

    // 🔥 CASCADA: Productos → Variantes
    if (tabla === "CAT_PRODUCTOS") {
      eliminarVariantesPorProducto(idStr);
    }

    // 🔥 CASCADA: Recetas → Relaciones MP
    if (tabla === "CAT_RECETAS") {
      const sheetRel = getSheet("REL_RECETA_MP");
      const dataRel  = sheetRel.getDataRange().getValues();
      for (let i = dataRel.length - 1; i >= 1; i--) {
        if (String(dataRel[i][1] || "").trim() === idStr) {
          sheetRel.deleteRow(i + 1);
        }
      }
    }

    // 🔥 Borrar imagen al eliminar variante
    if (tabla === "CAT_VARIANTES_PRODUCTO") {
      eliminarImagenDeRegistro(tabla, idStr);
    }

    // 🔥 CASCADA: Perfil → Datos de Negocio vinculados
    if (tabla === "CFG_PERFIL") {
      eliminarNegociosPorPerfil(idStr);
    }

    // 🔥 Borrar LOGO y BANNER de Drive al eliminar negocio
    if (tabla === "CFG_DATOS_NEGOCIO") {
      eliminarImagenesNegocio(idStr);
    }

    // --- Borrado de la fila ---
    const sheet  = getSheet(tabla);
    const values = sheet.getDataRange().getValues();

    if (!Array.isArray(values) || values.length < 2) {
      return { status: "error", message: "Tabla vacía" };
    }

    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0] || "").trim() === idStr) {
        sheet.deleteRow(i + 1);
        limpiarCache();
        return { status: "success", tabla: tabla };
      }
    }

    return { status: "error", message: "ID no encontrado" };

  } catch (e) {
    Logger.log("[eliminarRegistro] " + e.message);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 6 — FORMATO VISUAL Y REGLAS DE DATO
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * CAPA VISUAL — aplica setNumberFormat y estilos a UNA fila.
 * NO modifica valores, solo presentación.
 */
function aplicarFormatosVisuales(sheet, headers, rowIndex) {
  try {
    headers.forEach((h, colIndex) => {
      const hUp   = String(h).toUpperCase().trim();
      const range = sheet.getRange(rowIndex, colIndex + 1);

      // Reset
      range.setFontWeight("normal")
           .setFontStyle("normal")
           .setFontLine("none")
           .setFontColor("#000000");

      // MONEDA
      if (/(COSTO|PRECIO|IMPORTE|TOTAL|SUBTOTAL)/.test(hUp)) {
        range.setNumberFormat('"$ " #,##0.00 " m.n."');
      }

      // FECHA
      if (hUp.includes("FECHA")) {
        range.setNumberFormat('dd/mm/yyyy hh:mm am/pm');
      }

      // Texto general en cursiva
      const camposTexto = ["DESCRIPCION", "COMENTARIO", "INSTRUCCIONES", "NOTAS", "SLOGAN"];
      if (camposTexto.includes(hUp)) {
        range.setFontStyle("italic");
      }

      // NOMBRE en negrita para catálogos y CFG
      if (hUp === "NOMBRE" && (sheet.getName().startsWith("CAT_") || sheet.getName().startsWith("CFG_"))) {
        range.setFontWeight("bold");
      }
      if ((hUp === "NOMBRE_NEGOCIO" || hUp === "NOMBRE_RESPONSABLE") && sheet.getName().startsWith("CFG_")) {
        range.setFontWeight("bold");
      }

      // Grupo 1: campos intermedios
      const grupo1 = [
        "COSTO_ENVASE", "CANTIDAD_BASE_TOTAL", "COSTO_CALCULADO",
        "SUBTOTAL", "IMPORTE", "CANTIDAD_GASTO", "CANTIDAD_COMPRA",
        "IMPORTE_COMPRA", "IMPORTE_GASTO", "IMPORTE_MERMA", "CANTIDAD_MERMA"
      ];
      if (grupo1.includes(hUp)) {
        range.setFontStyle("italic").setFontLine("underline");
      }

      // Grupo 2: prioridad alta (totales)
      const grupo2 = [
        "COSTO_ENVASE", "COSTO_RECETA", "COSTO_IMP_USADO",
        "TOTAL", "IMPORTE_TOTAL", "PRECIO_FINAL", "COSTO"
      ];
      if (grupo2.includes(hUp)) {
        range.setFontWeight("bold")
             .setFontStyle("italic")
             .setFontLine("underline")
             .setFontColor("#3369ff");
      }

      // Colores de marca (CFG_DATOS_NEGOCIO): pintar la celda del color del hex
      if ((hUp === "COLOR_PRIMARIO" || hUp === "COLOR_SECUNDARIO")) {
        const cellVal = String(range.getValue() || "").trim();
        if (/^#[0-9a-fA-F]{6}$/.test(cellVal)) {
          range.setBackground(cellVal);
        }
      }
    });
  } catch (e) {
    Logger.log("[aplicarFormatosVisuales] " + e.message);
  }
}

/**
 * Reglas de coerción y normalización sobre el VALOR (no la celda).
 * Devuelve:
 *   • Date puro para campos FECHA*
 *   • Number puro para campos COSTO/PRECIO/IMPORTE/TOTAL/SUBTOTAL
 *   • String normalizado (case, trim, RFC upper, etc.) para texto
 *   • 0 para campos numéricos vacíos (FACTOR, PORC, CANT, DIAS, VIDA)
 */
function aplicarReglasFormato(campo, valor, data, tabla) {
  const campoMayus = String(campo).toUpperCase().trim();

  /* 1. FECHAS → Date puro */
  if (campoMayus.includes("FECHA") || valor instanceof Date) {
    if (valor instanceof Date) return valor;
    if (!valor) return new Date();
    const d = new Date(valor);
    return isNaN(d.getTime()) ? new Date() : d;
  }

  /* 2. Costo calculado de Materia Prima */
  if (campoMayus === "COSTO_CALCULADO" && tabla === "CAT_MATERIA_PRIMA") {
    const num = obtenerCostoUnitarioCalculado(data);
    return isNaN(num) ? 0 : num;
  }

  /* 3. Montos / costos → Number puro */
  const camposMoneda = [
    "COSTO", "PRECIO", "IMPORTE", "TOTAL", "SUBTOTAL",
    "COSTO_IMP_USADO", "COSTO_RECETA", "COSTO_CALCULADO", "COSTO_ENVASE"
  ];
  if (camposMoneda.some(c => campoMayus.includes(c))) {
    const num = parseFloat(valor);
    return isNaN(num) ? 0 : num;
  }

  /* 4. Vacíos / nulos */
  if (valor === null || valor === undefined || String(valor).trim() === "") {
    const numericos = ["FACTOR", "PORC", "CANT", "DIAS", "VIDA", "IVA", "MARGEN"];
    return numericos.some(c => campoMayus.includes(c)) ? 0 : "";
  }

  /* 5. Campos numéricos extendidos (CFG_DATOS_NEGOCIO: IVA, MARGENUTILIDAD, DIASCREDITO) */
  if (["IVA", "MARGENUTILIDAD", "DIASCREDITO"].includes(campoMayus)) {
    const num = parseFloat(valor);
    return isNaN(num) ? 0 : num;
  }

  /* 6. Reglas específicas por campo / tabla — STRINGS */
  if (typeof valor === "string" && tabla) {
    const t = valor.trim();

    // RFC SIEMPRE en mayúsculas, sin espacios
    if (campoMayus === "RFC") {
      return t.replace(/\s+/g, "").toUpperCase();
    }

    // ROL se guarda en mayúsculas normalizadas
    if (campoMayus === "ROL") {
      return t.toUpperCase().replace(/\s+/g, "_");
    }

    // EMAIL en minúsculas
    if (campoMayus === "EMAIL") {
      return t.toLowerCase();
    }

    // Teléfonos — quitar espacios dobles y mantener formato
    if (campoMayus === "TELEFONO" || campoMayus === "WHATSAPP") {
      return t.replace(/\s+/g, " ").trim();
    }

    // Colores en minúsculas, garantizar formato #xxxxxx
    if (campoMayus === "COLOR_PRIMARIO" || campoMayus === "COLOR_SECUNDARIO") {
      const hex = t.toLowerCase();
      return /^#[0-9a-f]{6}$/.test(hex) ? hex : "";
    }

    // Redes sociales — si viene solo usuario, construir URL completa
    if (campoMayus === "FACEBOOK")  return _armarUrlRed(t, "facebook");
    if (campoMayus === "INSTAGRAM") return _armarUrlRed(t, "instagram");
    if (campoMayus === "TIKTOK")    return _armarUrlRed(t, "tiktok");

    // URLs (PAGWEB, GOOGMAPSLINK) — asegurar https://
    if (campoMayus === "PAGWEB" || campoMayus === "GOOGMAPSLINK") {
      if (!t) return "";
      return /^https?:\/\//i.test(t) ? t : "https://" + t;
    }

    // LST_* → NOMBRE y NOMBRE_LOCAL en MAYÚSCULAS
    if (tabla.startsWith("LST_")) {
      if (["NOMBRE", "NOMBRE_LOCAL"].includes(campoMayus)) {
        return t.toUpperCase();
      }
    }

    // CAT_* y CFG_* → NOMBRE capitalizado
    if (tabla.startsWith("CAT_") || tabla.startsWith("CFG_")) {
      if (campoMayus === "NOMBRE" || campoMayus === "NOMBRE_NEGOCIO" ||
          campoMayus === "NOMBRE_RESPONSABLE" || campoMayus === "RAZONSOCIAL") {
        return _capitalizar(t);
      }
    }

    // Campos de texto general capitalizados
    const camposTexto = ["DESCRIPCION", "COMENTARIO", "INSTRUCCIONES", "NOTAS", "SLOGAN"];
    if (camposTexto.includes(campoMayus)) {
      return _capitalizar(t);
    }
  }

  /* 7. Texto general (fallback) — capitalizar, respetando excepciones técnicas */
  if (typeof valor === "string") {
    const excepciones = ["IMAGEN", "IMG", "URL", "ID_", "LINK", "EMAIL", "MAPS",
                         "LOGO", "BANNER", "RFC", "FACEBOOK", "INSTAGRAM", "TIKTOK",
                         "PAGWEB", "COLOR", "ROL", "TELEFONO", "WHATSAPP", "MONEDA",
                         "REGIMENFISCAL", "USOCFDI", "DIRECCION", "GOOGMAPSLINK"];
    if (!excepciones.some(ex => campoMayus.includes(ex))) {
      return _capitalizar(String(valor).trim());
    }
  }

  return valor;
}

/**
 * Primera letra mayúscula, el resto minúsculas.
 * @private
 */
function _capitalizar(str) {
  if (!str) return "";
  const s = String(str).toLowerCase().trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Arma URL canónica de red social desde un usuario o URL suelta.
 * @private
 */
function _armarUrlRed(valor, red) {
  if (!valor) return "";
  const t = String(valor).trim();
  if (/^https?:\/\//i.test(t)) return t;          // ya es URL
  const usuario = t.replace(/^@/, "");            // quita @ inicial
  switch (red) {
    case "facebook":  return "https://www.facebook.com/"  + usuario + "/";
    case "instagram": return "https://www.instagram.com/" + usuario + "/";
    case "tiktok":    return "https://www.tiktok.com/@"   + usuario + "/";
  }
  return t;
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 7 — VALIDACIONES Y NORMALIZACIÓN
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Verifica que los headers obligatorios tengan valor.
 * Omite: ID_*, FECHA*, IMAGEN*, URL, COMENTARIO, CANTIDAD_BASE_TOTAL, COSTO_CALCULADO.
 */
function validarCamposObligatorios(headers, data) {
  const obligatorios = headers.filter(h =>
    !String(h).startsWith("ID_") &&
    !String(h).includes("FECHA") &&
    !String(h).includes("IMAGEN") &&
    !String(h).includes("URL") &&
    !String(h).includes("COMENTARIO") &&
    h !== "CANTIDAD_BASE_TOTAL" &&
    h !== "COSTO_CALCULADO"
  );

  const faltantes = obligatorios.filter(campo => {
    const val = data?.[campo];
    return val === undefined || val === null || String(val).trim() === "";
  });

  if (faltantes.length > 0) {
    return { ok: false, message: "Faltan campos: " + faltantes.join(", ") };
  }
  return { ok: true };
}

/**
 * Verifica si ya existe un valor en una columna.
 */
function existeDuplicado(sheet, campo, valor) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;

  const data    = sheet.getDataRange().getValues();
  const headers = data[0];
  const index   = headers.indexOf(campo);
  if (index === -1) return false;

  const v = String(valor).toUpperCase().trim();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][index]).toUpperCase().trim() === v) return true;
  }
  return false;
}

/**
 * ¿Email con formato válido?
 */
function validarEmail(email) {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

/**
 * ¿Teléfono con al menos 10 dígitos? Acepta separadores +, -, (, ), espacios.
 */
function validarTelefono(tel) {
  if (!tel) return false;
  const s = String(tel).trim();
  if (!/^[\d\s+\-()]{10,}$/.test(s)) return false;
  const soloDigitos = s.replace(/\D/g, "");
  return soloDigitos.length >= 10;
}

/**
 * Sanitiza un string: trim, colapsa espacios, limita longitud.
 */
function sanitizarString(valor, maxLen) {
  if (valor === null || valor === undefined) return "";
  let s = String(valor).trim().replace(/\s+/g, " ");
  if (maxLen && s.length > maxLen) s = s.substring(0, maxLen);
  return s;
}

/**
 * Arma un string de dirección final desde campos estructurados.
 * Acepta cualquier combinación de: CALLE, NUMERO, COLONIA, CP, CIUDAD, ESTADO, PAIS.
 * Ignora nulos / vacíos.
 *
 * @return String tipo: "Calle Eucalipto 503, Col. Mocuzarit, 85850 Navojoa, Sonora, México"
 */
function construirDireccion(datos) {
  const d = datos || {};
  const calleCompleta = [d.CALLE, d.NUMERO].filter(x => x && String(x).trim()).join(" ");
  const colonia       = d.COLONIA ? "Col. " + String(d.COLONIA).trim() : "";
  const cpCiudad      = [d.CP, d.CIUDAD].filter(x => x && String(x).trim()).join(" ");

  const partes = [
    calleCompleta,
    colonia,
    cpCiudad,
    d.ESTADO,
    d.PAIS
  ].map(x => (x ? String(x).trim() : "")).filter(Boolean);

  return partes.join(", ");
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 8 — MAESTRO DE PRODUCTOS (CAT_PRODUCTOS + CAT_VARIANTES_PRODUCTO)
 * ════════════════════════════════════════════════════════════════════════════ */

function guardarMaestroProducto(data) {
  try {
    const sheetProd = getSheet("CAT_PRODUCTOS");
    const sheetVar  = getSheet("CAT_VARIANTES_PRODUCTO");
    const idBP      = generarID("CAT_PRODUCTOS");
    const fecha     = new Date();

    /* Producto padre — mapeo dinámico */
    const headersProd = sheetProd.getRange(1, 1, 1, sheetProd.getLastColumn()).getValues()[0];
    const itemProd = {
      ...data,
      ID_BP: idBP,
      FECHA_ALTA: fecha,
      ACTIVO: "1"
    };
    const rowProd = headersProd.map(h => {
      const campo = String(h).toUpperCase().trim();
      return itemProd[campo] !== undefined ? itemProd[campo] : "";
    });
    sheetProd.appendRow(rowProd);
    aplicarFormatosVisuales(sheetProd, headersProd, sheetProd.getLastRow());

    /* Variantes */
    const listaVariantes = Array.isArray(data?.VARIANTES)
      ? data.VARIANTES
      : (Array.isArray(data?.variantes) ? data.variantes : []);

    if (listaVariantes.length > 0) {
      const headersVar = sheetVar.getRange(1, 1, 1, sheetVar.getLastColumn()).getValues()[0];

      listaVariantes.forEach((v, i) => {
        const vNorm = normalizarObjeto(v || {});
        let img = { fileId: "", url: "", thumbUrl: "" };

        if (vNorm.IMAGEN_BASE64 && String(vNorm.IMAGEN_BASE64).includes("base64")) {
          img = guardarImagenEnDrive(vNorm.IMAGEN_BASE64, (data.NOMBRE || "PROD") + "_V" + (i + 1));
        }

        const itemVar = {
          ...vNorm,
          ID_VARIANTE:   idBP + "_V" + (i + 1),
          ID_BP:         idBP,
          IMAGEN:        img.url,
          IMAGEN_THUMB:  img.thumbUrl,
          IMAGEN_ID:     img.fileId,
          FECHA_ALTA:    fecha,
          ACTIVO:        "1"
        };

        const rowVar = headersVar.map(h => {
          const campo = String(h).toUpperCase().trim();
          return itemVar[campo] !== undefined ? itemVar[campo] : "";
        });
        sheetVar.appendRow(rowVar);
        aplicarFormatosVisuales(sheetVar, headersVar, sheetVar.getLastRow());
      });
    }

    limpiarCache();
    return { status: "success", id: idBP, tabla: "CAT_PRODUCTOS" };

  } catch (e) {
    Logger.log("[guardarMaestroProducto] " + e.message);
    return { status: "error", message: "Error en Maestro: " + e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 9 — MAESTRO DE RECETAS (CAT_RECETAS + REL_RECETA_MP)
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Persiste receta + todos sus ingredientes en una sola operación.
 * Calcula COSTO_IMP_USADO por ítem y COSTO_RECETA total (Number puros).
 */
function guardarRecetaCompleta(headerRaw, itemsRaw) {
  try {
    const sheetRec    = getSheet("CAT_RECETAS");
    const sheetRel    = getSheet("REL_RECETA_MP");
    const catalogoMP  = leerTablaEspecifica("CAT_MATERIA_PRIMA");
    const idReceta    = generarID("CAT_RECETAS");
    const fechaActual = new Date();

    const header = normalizarObjeto(headerRaw);
    const items  = (itemsRaw || []).map(i => normalizarObjeto(i));

    const headersRel = sheetRel.getRange(1, 1, 1, sheetRel.getLastColumn()).getValues()[0];
    const headersRec = sheetRec.getRange(1, 1, 1, sheetRec.getLastColumn()).getValues()[0];

    let costoTotalReceta = 0;

    items.forEach((item, index) => {
      const costoBase    = obtenerPrecioUnitarioMP(item.ID_MP, catalogoMP);
      const cantidad     = parseFloat(item.CANTIDAD || 0);
      const costoImpUsado = cantidad * costoBase;

      costoTotalReceta += costoImpUsado;

      const itemEnriquecido = {
        ...item,
        ID_REL_RECETA:    idReceta + "_R" + (index + 1),
        ID_RECETA:        idReceta,
        COSTO_IMP_USADO:  costoImpUsado,
        FECHA_ALTA:       fechaActual,
        ACTIVO:           "1"
      };

      const rowRel = headersRel.map(h => {
        const campo = String(h).toUpperCase().trim();
        const valor = itemEnriquecido[campo] !== undefined ? itemEnriquecido[campo] : "";
        return aplicarReglasFormato(h, valor, itemEnriquecido, "REL_RECETA_MP");
      });

      sheetRel.appendRow(rowRel);
      aplicarFormatosVisuales(sheetRel, headersRel, sheetRel.getLastRow());
    });

    /* Cabecera con costo total */
    const headerEnriquecido = {
      ...header,
      ID_RECETA:    idReceta,
      COSTO_RECETA: costoTotalReceta,
      FECHA_ALTA:   fechaActual,
      ACTIVO:       "1"
    };

    const rowRec = headersRec.map(h => {
      const campo = String(h).toUpperCase().trim();
      const valor = headerEnriquecido[campo] !== undefined ? headerEnriquecido[campo] : "";
      return aplicarReglasFormato(h, valor, headerEnriquecido, "CAT_RECETAS");
    });

    sheetRec.appendRow(rowRec);
    aplicarFormatosVisuales(sheetRec, headersRec, sheetRec.getLastRow());

    limpiarCache();
    return { status: "success", id: idReceta, tabla: "CAT_RECETAS" };

  } catch (e) {
    Logger.log("[guardarRecetaCompleta] " + e.message);
    return { status: "error", message: "Error en Receta: " + e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 10 — CÁLCULO DE COSTOS
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Obtiene el costo unitario base de una Materia Prima por su ID.
 */
function obtenerPrecioUnitarioMP(id_mp, catalogoMP) {
  try {
    const lista = Array.isArray(catalogoMP)
      ? catalogoMP
      : leerTablaEspecifica("CAT_MATERIA_PRIMA");

    const mp = lista.find(x => String(x.ID_MP) === String(id_mp));
    if (!mp) return 0;

    return parseFloat(mp.COSTO_CALCULADO || 0);
  } catch (_) {
    return 0;
  }
}

/**
 * Costo unitario calculado de una Materia Prima: costo_envase / (porción × factor_unidad).
 */
function obtenerCostoUnitarioCalculado(data) {
  try {
    const idUnidad     = data.ID_UNIDAD;
    const costoEnvase  = parseFloat(data.COSTO_ENVASE || 0);
    const porcionEnvase = parseFloat(data.PORCION_ENVASE || 0);

    if (!idUnidad || porcionEnvase <= 0 || costoEnvase <= 0) return 0;

    const unidades = leerTablaEspecifica("LST_UNIDADES");
    const unidad   = unidades.find(u => String(u.ID_UNIDAD).trim() === String(idUnidad).trim());
    const factor   = unidad ? parseFloat(unidad.FACTOR_CONVERSION || 1) : 1;

    const cantidadBaseTotal = porcionEnvase * factor;
    if (cantidadBaseTotal <= 0) return 0;

    const costoUnitario = costoEnvase / cantidadBaseTotal;
    return isNaN(costoUnitario) ? 0 : costoUnitario;
  } catch (_) {
    return 0;
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 11 — CFG_PERFIL — API
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Crea un nuevo perfil de usuario en CFG_PERFIL.
 * Valida: nombre, email, teléfono, rol.
 *
 * @param {Object} datos  NOMBRE_RESPONSABLE, EMAIL, TELEFONO, ROL, ACTIVO
 * @return {Object}       { status, id, tabla, extra }
 */
function crearPerfil(datos) {
  try {
    const d = normalizarObjeto(datos || {});

    /* Validaciones duras */
    const nombre = sanitizarString(d.NOMBRE_RESPONSABLE, 120);
    const email  = sanitizarString(d.EMAIL, 100).toLowerCase();
    const tel    = sanitizarString(d.TELEFONO, 25);
    const rol    = sanitizarString(d.ROL, 30).toUpperCase().replace(/\s+/g, "_");

    if (!nombre) return { status: "error", message: "Nombre del responsable es obligatorio" };
    if (!validarEmail(email))     return { status: "error", message: "Email inválido" };
    if (!validarTelefono(tel))    return { status: "error", message: "Teléfono inválido (mínimo 10 dígitos)" };
    if (!rol)                     return { status: "error", message: "Rol es obligatorio" };

    const rolesValidos = ["USUARIO", "GENERAL", "ADMINISTRADOR", "SUPER_ADMIN", "SYSTEMS"];
    if (!rolesValidos.includes(rol)) {
      return { status: "error", message: "Rol inválido. Usar uno de: " + rolesValidos.join(", ") };
    }

    /* Insertar usando el CRUD genérico (aprovecha generarID, FECHA_ALTA, formatos) */
    return insertarRegistro("CFG_PERFIL", {
      NOMBRE_RESPONSABLE: nombre,
      EMAIL:              email,
      TELEFONO:           tel,
      ROL:                rol,
      ACTIVO:             d.ACTIVO || "1"
    });

  } catch (e) {
    Logger.log("[crearPerfil] " + e.message);
    return { status: "error", message: e.message };
  }
}

/**
 * Recupera el perfil actual (o uno por ID).
 * Si no se pasa ID, devuelve el primer perfil con ACTIVO = 1.
 *
 * @return {Object}  { status, data: perfilObj|null }
 */
function obtenerPerfil(idPerfil) {
  try {
    const perfiles = leerTablaEspecifica("CFG_PERFIL");

    if (!Array.isArray(perfiles) || perfiles.length === 0) {
      return { status: "success", data: null };
    }

    let perfil;
    if (idPerfil) {
      perfil = perfiles.find(p => String(p.ID_PERFIL) === String(idPerfil));
    } else {
      perfil = perfiles.find(p => String(p.ACTIVO) === "1") || perfiles[0];
    }

    return { status: "success", data: perfil || null, tabla: "CFG_PERFIL" };

  } catch (e) {
    Logger.log("[obtenerPerfil] " + e.message);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 12 — CFG_DATOS_NEGOCIO — API
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Crea un nuevo registro de datos de negocio vinculado a un perfil.
 * - Valida FK ID_PERFIL
 * - Valida nombre, colores, WhatsApp, moneda
 * - Normaliza RFC → uppercase, redes → URL completa
 * - Construye DIRECCION si vienen campos estructurados (PAIS, ESTADO, CIUDAD, CP, CALLE, NUMERO, COLONIA)
 * - LOGO_BASE64 / BANNER_BASE64 ya se procesan antes en doPost → procesarImagenesBase64()
 *
 * @param {Object} datos
 * @return {Object}  { status, id, tabla, extra }
 */
function crearNegocio(datos) {
  try {
    const d = normalizarObjeto(datos || {});

    /* FK: ID_PERFIL obligatorio y que exista */
    const idPerfil = sanitizarString(d.ID_PERFIL, 20);
    if (!idPerfil) return { status: "error", message: "ID_PERFIL es obligatorio (FK)" };

    const perfiles = leerTablaEspecifica("CFG_PERFIL");
    const perfilOk = perfiles.find(p => String(p.ID_PERFIL) === String(idPerfil));
    if (!perfilOk) return { status: "error", message: "ID_PERFIL " + idPerfil + " no existe en CFG_PERFIL" };

    /* Validaciones */
    const nombre = sanitizarString(d.NOMBRE_NEGOCIO, 120);
    if (!nombre) return { status: "error", message: "Nombre del negocio es obligatorio" };

    const cP = String(d.COLOR_PRIMARIO   || "").toLowerCase().trim();
    const cS = String(d.COLOR_SECUNDARIO || "").toLowerCase().trim();
    if (!/^#[0-9a-f]{6}$/.test(cP)) return { status: "error", message: "Color primario inválido (formato #rrggbb)" };
    if (!/^#[0-9a-f]{6}$/.test(cS)) return { status: "error", message: "Color secundario inválido (formato #rrggbb)" };

    const wa = sanitizarString(d.WHATSAPP, 25);
    if (!validarTelefono(wa)) return { status: "error", message: "WhatsApp inválido" };

    const moneda = String(d.MONEDA || "").toUpperCase().trim();
    if (!["MXN", "USD", "EUR"].includes(moneda)) {
      return { status: "error", message: "Moneda inválida (MXN | USD | EUR)" };
    }

    /* Construcción de dirección: si vienen campos estructurados, arma el string */
    let direccionFinal = sanitizarString(d.DIRECCION, 400);
    if (!direccionFinal && (d.PAIS || d.ESTADO || d.CIUDAD || d.CP || d.CALLE)) {
      direccionFinal = construirDireccion(d);
    }

    /* Delegamos al insertarRegistro genérico para unificar el pipeline.
       Las reglas de formato ya se encargan de: RFC→upper, redes→URL, colores, etc. */
    const payload = {
      ID_PERFIL:        idPerfil,
      NOMBRE_NEGOCIO:   nombre,
      SLOGAN:           sanitizarString(d.SLOGAN, 255),
      LOGO:             d.LOGO   || "",   // ya fue asignada por procesarImagenesBase64()
      BANNER:           d.BANNER || "",
      COLOR_PRIMARIO:   cP,
      COLOR_SECUNDARIO: cS,
      RAZONSOCIAL:      sanitizarString(d.RAZONSOCIAL, 200),
      RFC:              sanitizarString(d.RFC, 13).toUpperCase(),
      REGIMENFISCAL:    sanitizarString(d.REGIMENFISCAL, 10),
      USOCFDI:          sanitizarString(d.USOCFDI, 10),
      MONEDA:           moneda,
      IVA:              d.IVA            !== undefined ? d.IVA            : "",
      MARGENUTILIDAD:   d.MARGENUTILIDAD !== undefined ? d.MARGENUTILIDAD : "",
      DIASCREDITO:      d.DIASCREDITO    !== undefined ? d.DIASCREDITO    : "",
      NOTAS:            sanitizarString(d.NOTAS, 1000),
      WHATSAPP:         wa,
      DIRECCION:        direccionFinal,
      GOOGMAPSLINK:     sanitizarString(d.GOOGMAPSLINK, 500),
      FACEBOOK:         d.FACEBOOK  || "",   // _armarUrlRed se aplica en aplicarReglasFormato
      INSTAGRAM:        d.INSTAGRAM || "",
      TIKTOK:           d.TIKTOK    || "",
      PAGWEB:           d.PAGWEB    || "",
      ACTIVO:           d.ACTIVO    || "1"
    };

    return insertarRegistro("CFG_DATOS_NEGOCIO", payload);

  } catch (e) {
    Logger.log("[crearNegocio] " + e.message);
    return { status: "error", message: e.message };
  }
}

/**
 * Recupera los datos del negocio vinculados a un perfil.
 * Si no se pasa ID, devuelve el negocio del primer perfil activo.
 *
 * @return {Object}  { status, data: negocioObj|null }
 */
function obtenerNegocio(idPerfil) {
  try {
    const negocios = leerTablaEspecifica("CFG_DATOS_NEGOCIO");

    if (!Array.isArray(negocios) || negocios.length === 0) {
      return { status: "success", data: null };
    }

    let pid = idPerfil;
    if (!pid) {
      const p = obtenerPerfil().data;
      pid = p ? p.ID_PERFIL : null;
    }
    if (!pid) return { status: "success", data: null };

    const negocio = negocios.find(n => String(n.ID_PERFIL) === String(pid));
    return { status: "success", data: negocio || null, tabla: "CFG_DATOS_NEGOCIO" };

  } catch (e) {
    Logger.log("[obtenerNegocio] " + e.message);
    return { status: "error", message: e.message };
  }
}

/**
 * Guarda/actualiza la configuración del negocio (modo legacy: un único registro).
 * Compatible con la acción `guardar_config` existente.
 */
function guardarConfigNegocio(data) {
  try {
    const tabla = "CFG_DATOS_NEGOCIO";
    const sheet = getSheet(tabla);

    if (sheet.getLastColumn() === 0) {
      return { status: "error", message: "Tabla sin estructura" };
    }

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const esNuevo = sheet.getLastRow() < 2;

    const row = headers.map((campo, i) => {
      if (i === 0 && String(campo).includes("ID_"))
        return esNuevo ? generarID(tabla) : (data[campo] || "CFG001");

      if (campo === "FECHA_ALTA")
        return esNuevo ? new Date() : (data[campo] || new Date());

      return aplicarReglasFormato(campo, data?.[campo] ?? "", data, tabla);
    });

    if (esNuevo) {
      sheet.appendRow(row);
      aplicarFormatosVisuales(sheet, headers, sheet.getLastRow());
    } else {
      sheet.getRange(2, 1, 1, row.length).setValues([row]);
      aplicarFormatosVisuales(sheet, headers, 2);
    }

    limpiarCache();
    return { status: "success", tabla: tabla };

  } catch (e) {
    Logger.log("[guardarConfigNegocio] " + e.message);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 13 — ESTADO DEL SISTEMA
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Valida el estado de configuración inicial del sistema.
 *
 * @return {Object} {
 *   status: "success",
 *   estado: "SIN_PERFIL" | "SIN_NEGOCIO" | "COMPLETO",
 *   perfil:  objeto | null,
 *   negocio: objeto | null
 * }
 */
function validarEstadoSistema() {
  try {
    // 1. ¿Existe algún perfil activo?
    let perfiles = [];
    try { perfiles = leerTablaEspecifica("CFG_PERFIL"); } catch (_) { perfiles = []; }

    const perfilActivo = perfiles.find(p => String(p.ACTIVO) === "1") || perfiles[0] || null;
    if (!perfilActivo) {
      return { status: "success", estado: "SIN_PERFIL", perfil: null, negocio: null };
    }

    // 2. ¿Tiene datos de negocio vinculados?
    let negocios = [];
    try { negocios = leerTablaEspecifica("CFG_DATOS_NEGOCIO"); } catch (_) { negocios = []; }

    const negocio = negocios.find(n => String(n.ID_PERFIL) === String(perfilActivo.ID_PERFIL)) || null;
    if (!negocio) {
      return { status: "success", estado: "SIN_NEGOCIO", perfil: perfilActivo, negocio: null };
    }

    // 3. Todo completo
    return { status: "success", estado: "COMPLETO", perfil: perfilActivo, negocio: negocio };

  } catch (e) {
    Logger.log("[validarEstadoSistema] " + e.message);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 14 — IMÁGENES EN DRIVE
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Guarda un base64 como archivo en Drive (carpeta FOLDER_IMG_ID) y devuelve URLs.
 */
function guardarImagenEnDrive(base64, nombre) {
  try {
    if (!base64 || typeof base64 !== "string") return getImagenDefault();

    const parts = base64.split(',');
    if (parts.length < 2) return getImagenDefault();

    const meta        = parts[0];
    const contentType = meta.includes("image") ? meta.split(':')[1].split(';')[0] : "image/jpeg";

    const bytes = Utilities.base64Decode(parts[1]);
    const blob  = Utilities.newBlob(bytes, contentType, (nombre || "img") + "_" + Date.now());

    const folder = DriveApp.getFolderById(FOLDER_IMG_ID);
    const file   = folder.createFile(blob);

    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (_) { /* permisos o share restricción — no rompe flujo */ }

    const fileId = file.getId();
    return {
      fileId:   fileId,
      url:      `https://drive.google.com/uc?export=view&id=${fileId}&v=${Date.now()}`,
      thumbUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w200`
    };
  } catch (e) {
    Logger.log("[guardarImagenEnDrive] " + e.message);
    return getImagenDefault();
  }
}

/**
 * Imagen por defecto (placeholder).
 */
function getImagenDefault() {
  const fileId = "1Rv6uNMGDPDZSqT9Qq0J3dTmdhAIAydvT";
  return {
    fileId:   fileId,
    url:      `https://drive.google.com/uc?export=view&id=${fileId}`,
    thumbUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w200`
  };
}

/**
 * Envía un archivo de Drive a la papelera (no lo elimina definitivamente).
 */
function eliminarArchivoDrive(fileId) {
  try {
    if (!fileId) return;
    DriveApp.getFileById(String(fileId).trim()).setTrashed(true);
  } catch (e) {
    Logger.log("[eliminarArchivoDrive] No se pudo eliminar: " + fileId + " — " + e.message);
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 15 — INTEGRIDAD REFERENCIAL Y CASCADAS
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Verifica si una Materia Prima está en uso.
 * @return {string|null}  mensaje de error o null si está libre
 */
function verificarUsoMateriaPrima(idMP) {
  // Revisar en REL_RECETA_MP
  try {
    const relReceta = leerTablaEspecifica("REL_RECETA_MP");
    const uso = relReceta.find(r => String(r.ID_MP || "").trim() === idMP);
    if (uso) {
      return "No se puede eliminar: Esta Materia Prima se usa en la Receta [" +
             (uso.ID_RECETA || "?") + "]. Elimina ese vínculo primero.";
    }
  } catch (_) { /* tabla sin datos o ausente */ }

  // Revisar en CAT_VARIANTES_PRODUCTO
  try {
    const variantes = leerTablaEspecifica("CAT_VARIANTES_PRODUCTO");
    const uso = variantes.find(v => String(v.ID_MP || "").trim() === idMP);
    if (uso) {
      return "No se puede eliminar: Esta Materia Prima se usa en la Variante [" +
             (uso.ID_VARIANTE || "?") + "]. Elimina ese vínculo primero.";
    }
  } catch (_) { /* tabla sin datos o ausente */ }

  return null;
}

/**
 * Borra de Drive la imagen asociada a un registro (busca columna IMAGEN_ID).
 */
function eliminarImagenDeRegistro(tabla, id) {
  const sheet = getSheet(tabla);
  const data  = sheet.getDataRange().getValues();
  if (!Array.isArray(data) || data.length < 2) return;

  const headers = data[0];
  const idxImg  = headers.indexOf("IMAGEN_ID");
  if (idxImg === -1) return;

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0] || "").trim() === String(id).trim()) {
      const fileId = data[i][idxImg];
      if (fileId) eliminarArchivoDrive(fileId);
      return;
    }
  }
}

/**
 * Borra todas las variantes (y sus imágenes) de un producto padre.
 */
function eliminarVariantesPorProducto(idBP) {
  const sheetVar = getSheet("CAT_VARIANTES_PRODUCTO");
  const data     = sheetVar.getDataRange().getValues();
  if (!Array.isArray(data) || data.length < 2) return;

  const headers = data[0];
  const idxImg  = headers.indexOf("IMAGEN_ID");

  for (let i = data.length - 1; i >= 1; i--) {
    if (String(data[i][1] || "").trim() === String(idBP).trim()) {
      if (idxImg !== -1) {
        const fileId = data[i][idxImg];
        if (fileId) eliminarArchivoDrive(fileId);
      }
      sheetVar.deleteRow(i + 1);
    }
  }
}

/**
 * Borra (en cascada) los datos de negocio vinculados a un perfil.
 * También elimina LOGO y BANNER de Drive.
 */
function eliminarNegociosPorPerfil(idPerfil) {
  try {
    const sheet = getSheet("CFG_DATOS_NEGOCIO");
    const data  = sheet.getDataRange().getValues();
    if (!Array.isArray(data) || data.length < 2) return;

    const headers       = data[0];
    const idxIdPerfil   = headers.indexOf("ID_PERFIL");
    const idxLogo       = headers.indexOf("LOGO");
    const idxBanner     = headers.indexOf("BANNER");

    if (idxIdPerfil === -1) return;

    for (let i = data.length - 1; i >= 1; i--) {
      if (String(data[i][idxIdPerfil] || "").trim() === String(idPerfil).trim()) {
        // Derivar fileId desde la URL (formato https://drive.google.com/uc?...id=XXX&...)
        if (idxLogo   !== -1) _borrarArchivoDesdeUrl(data[i][idxLogo]);
        if (idxBanner !== -1) _borrarArchivoDesdeUrl(data[i][idxBanner]);
        sheet.deleteRow(i + 1);
      }
    }
  } catch (e) {
    Logger.log("[eliminarNegociosPorPerfil] " + e.message);
  }
}

/**
 * Borra LOGO y BANNER de Drive al eliminar directamente un negocio.
 */
function eliminarImagenesNegocio(idNegocio) {
  try {
    const sheet = getSheet("CFG_DATOS_NEGOCIO");
    const data  = sheet.getDataRange().getValues();
    if (!Array.isArray(data) || data.length < 2) return;

    const headers   = data[0];
    const idxLogo   = headers.indexOf("LOGO");
    const idxBanner = headers.indexOf("BANNER");

    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0] || "").trim() === String(idNegocio).trim()) {
        if (idxLogo   !== -1) _borrarArchivoDesdeUrl(data[i][idxLogo]);
        if (idxBanner !== -1) _borrarArchivoDesdeUrl(data[i][idxBanner]);
        return;
      }
    }
  } catch (e) {
    Logger.log("[eliminarImagenesNegocio] " + e.message);
  }
}

/**
 * Intenta extraer el fileId de una URL de Drive y manda a papelera.
 * @private
 */
function _borrarArchivoDesdeUrl(url) {
  if (!url) return;
  const s = String(url);
  const m = s.match(/[?&]id=([a-zA-Z0-9_-]+)/) || s.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (m && m[1]) eliminarArchivoDrive(m[1]);
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN 16 — UTILIDADES
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Genera un ID secuencial por tabla con prefijo de 2 letras.
 * Ej: CAT_PRODUCTOS → "PR001", "PR002"; CFG_PERFIL → "PE001"; CFG_DATOS_NEGOCIO → "DA001".
 */
function generarID(sheetName) {
  const prop = PropertiesService.getScriptProperties();
  const key  = "LAST_ID_" + sheetName;
  const last = parseInt(prop.getProperty(key) || "0", 10);

  const prefix = String(sheetName)
    .replace(/(CAT_|LST_|REL_|CFG_)/g, "")
    .substring(0, 2)
    .toUpperCase();

  const nuevo = prefix + String(last + 1).padStart(3, "0");
  prop.setProperty(key, String(last + 1));
  return nuevo;
}

/**
 * Convierte las claves de un objeto a MAYÚSCULAS y recorta espacios.
 * Esencial: el CRUD asume claves UPPER para match con headers.
 */
function normalizarObjeto(obj) {
  const nuevo = {};
  if (!obj || typeof obj !== "object") return nuevo;
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      nuevo[String(key).toUpperCase().trim()] = obj[key];
    }
  }
  return nuevo;
}

/**
 * Invalida el cache de lectura del sistema.
 */
function limpiarCache() {
  CacheService.getScriptCache().remove("ERP_CACHE");
}




/* ════════════════════════════════════════════════════════════════════════════
 * ETAPA 2 — ADICIONES AL BACKEND
 *
 * INSTRUCCIÓN: Agregar al final del archivo codigo.gs ANTES de la línea
 *              "FIN DEL ARCHIVO"
 *
 * Nuevas tablas:
 *   • LST_ESTADOS_PROCESO
 *   • CAT_PROVEEDORES
 *   • TRX_ORDEN_COMPRA
 *   • TRX_ORDEN_COMPRA_DET
 *   • TRX_REGISTRO_GASTO
 *   • TRX_MOV_INV
 *
 * Nuevas acciones en doPost:
 *   • insertar_orden_compra   → cabecera + detalle + movimientos inventario
 *   • insertar_gasto          → gasto simple (no toca inventario)
 *
 * Carpetas Drive:
 *   • OC images : 1pTs9mDlvzzWSLIZkoxDcOiiqMZUqoWTb
 *   • RG images : 11SAbAp1QVQTqOnmCtwkqA4g4esdLCqKk
 * ════════════════════════════════════════════════════════════════════════════ */


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN ET2-1 — SCHEMAS DE TABLAS NUEVAS (Bootstrap automático)
 * ════════════════════════════════════════════════════════════════════════════ */

const FOLDER_OC_ID = "1pTs9mDlvzzWSLIZkoxDcOiiqMZUqoWTb";
const FOLDER_RG_ID = "11SAbAp1QVQTqOnmCtwkqA4g4esdLCqKk";

/**
 * Schemas para las tablas TRX y LST/CAT de Etapa 2.
 * Si la hoja no existe al intentar escribir, se crea automáticamente.
 */
const ET2_SCHEMAS = {
  LST_ESTADOS_PROCESO: [
    "ID_ESTADOPRO", "NOMBRE", "TIPO_PROCESO", "COLOR_ESTADOPRO", "COMENTARIO", "ACTIVO"
  ],
  CAT_PROVEEDORES: [
    "ID_PROVEEDOR", "NOMBRE", "CONTACTO", "TELEFONO", "EMAIL",
    "RAZONSOCIAL", "RFC", "REGIMENFISCAL", "USOCFDI", "MONEDA",
    "DIASCREDITO", "DIRECCION", "GOOGLE_MAPS_LINK", "NOTAS",
    "FECHA_ALTA", "ACTIVO"
  ],
  TRX_ORDEN_COMPRA: [
    "ID_OCOMPRA", "ID_PROVEEDOR", "ID_TP_GASTO", "ID_ALMACEN",
    "SUBTOTAL", "IMPUESTO", "TOTAL_OC", "COMENTARIO",
    "FECHA_ALTA", "IMAGEN_OC", "ID_ESTADOPRO"
  ],
  TRX_ORDEN_COMPRA_DET: [
    "ID_DET_OC", "ID_OCOMPRA", "ID_MP",
    "CANTIDAD", "COSTO_UNITARIO", "SUBTOTAL"
  ],
  TRX_REGISTRO_GASTO: [
    "ID_RGASTO", "ID_TP_GASTO", "MONTO", "METODO_PAGO",
    "REFERENCIA_PAGO", "DESCRIPCION", "ID_PROVEEDOR",
    "FECHA_ALTA", "IMAGEN_RG", "ID_ESTADOPRO"
  ],
  TRX_MOV_INV: [
    "ID_MOV", "ID_MP", "ID_ALMACEN", "TIPO_MOV",
    "CANTIDAD", "COSTO_UNITARIO", "TOTAL_MOV",
    "FECHA_MOV", "ORIGEN_TIPO", "ORIGEN_ID",
    "NOTAS", "FECHA_ALTA"
  ],
};

/**
 * Seed de datos para LST_ESTADOS_PROCESO.
 * Se inserta automáticamente si la hoja está vacía.
 */
const ESTADOS_SEED = [
  ["EP001","BORRADOR",   "OPERACION",  "#6b7280","Registro iniciado, no guardado definitivamente","1"],
  ["EP002","PENDIENTE",  "OPERACION",  "#f59e0b","Registro incompleto, requiere acción del usuario","1"],
  ["EP003","PROCESADO",  "OPERACION",  "#3b82f6","Registro guardado y enviado al sistema","1"],
  ["EP004","CERRADO",    "OPERACION",  "#10b981","Registro finalizado, sin posibilidad de cambios","1"],
  ["EP005","CANCELADO",  "OPERACION",  "#ef4444","Registro anulado","1"],
  ["EP006","ACTIVO",     "PRODUCCION", "#8b5cf6","Orden de producción en proceso","1"],
  ["EP007","CRITICO",    "INVENTARIO", "#dc2626","Stock agotado — requiere reabastecimiento urgente","1"],
  ["EP008","MINIMO",     "INVENTARIO", "#f97316","Stock por debajo del mínimo recomendado","1"],
  ["EP009","OPTIMO",     "INVENTARIO", "#22c55e","Stock en niveles adecuados","1"],
];

/**
 * Crea una hoja ET2 con sus encabezados y formato.
 * @param {string} nombre - Nombre de la hoja
 * @param {SpreadsheetApp.Spreadsheet} ss
 * @return {Sheet}
 * @private
 */
function _crearHojaET2(nombre, ss) {
  const headers = ET2_SCHEMAS[nombre];
  if (!headers) return null;

  const sheet = ss.insertSheet(nombre);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length)
       .setFontWeight("bold")
       .setBackground("#1e293b")
       .setFontColor("#ffffff");
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, headers.length);

  Logger.log("[ET2 BOOTSTRAP] Hoja creada: " + nombre);
  return sheet;
}

/**
 * Obtiene o crea una hoja ET2.
 * @param {string} nombre
 * @return {Sheet}
 */
function getSheetET2(nombre) {
  const ss    = getSpreadsheet();
  let   sheet = ss.getSheetByName(nombre);
  if (!sheet) sheet = _crearHojaET2(nombre, ss);
  if (!sheet) throw new Error("No se pudo crear la tabla: " + nombre);
  return sheet;
}

/**
 * Bootstrap completo ET2: crea todas las hojas nuevas y siembra estados.
 * Llamar manualmente una vez desde el editor Apps Script.
 */
function bootstrapET2() {
  const ss = getSpreadsheet();
  Object.keys(ET2_SCHEMAS).forEach(nombre => {
    if (!ss.getSheetByName(nombre)) _crearHojaET2(nombre, ss);
  });

  // Sembrar estados de proceso si la tabla está vacía
  const sheetEstados = ss.getSheetByName("LST_ESTADOS_PROCESO");
  if (sheetEstados && sheetEstados.getLastRow() < 2) {
    sheetEstados.getRange(2, 1, ESTADOS_SEED.length, ESTADOS_SEED[0].length)
                .setValues(ESTADOS_SEED);
    Logger.log("[ET2 BOOTSTRAP] Estados de proceso sembrados: " + ESTADOS_SEED.length);
  }

  Logger.log("[ET2 BOOTSTRAP] Completado");
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN ET2-2 — NUEVAS ACCIONES EN doPost (agregar al switch existente)
 *
 * INSTRUCCIÓN: Dentro del switch(action) existente en doPost(), agregar
 *              ANTES del default/cierre del switch:
 *
 *   case "insertar_orden_compra":
 *     result = insertarOrdenCompra(dataRaw);
 *     break;
 *
 *   case "insertar_gasto":
 *     result = insertarGasto(data);
 *     break;
 *
 * ════════════════════════════════════════════════════════════════════════════ */


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN ET2-3 — HANDLER: ORDEN DE COMPRA COMPLETA
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Inserta una Orden de Compra completa:
 *   1. Crea cabecera TRX_ORDEN_COMPRA (estado = PROCESADO)
 *   2. Crea cada ítem en TRX_ORDEN_COMPRA_DET
 *   3. Genera movimientos de inventario (+) en TRX_MOV_INV
 *   4. Sube imagen de evidencia a Drive (si existe)
 *
 * @param {object} dataRaw - Payload completo con dataRaw.header y dataRaw.items
 * @return {{ status, message, data }}
 */
function insertarOrdenCompra(dataRaw) {
  try {
    const raw    = dataRaw || {};
    const header = normalizarObjeto(raw.header || {});
    const items  = (raw.items  || []).map(i => normalizarObjeto(i));

    // ── CHANGE 1: IDEMPOTENCY ──────────────────────────────────────────────
    // Problem : duplicate network requests (retry, double-click) create
    //           duplicate OC + inventory movements with no way to detect them.
    // Solution: client sends idempotency_key; backend rejects repeated keys.
    // Safe    : PropertiesService.setProperty is synchronous and script-scoped.
    //           Concurrent calls for the same key: second one finds the key set
    //           by the first and returns an error before writing anything.
    // Failure : if setProperty itself throws, we fall through to the outer
    //           catch and return an error — nothing is written.
    // Cleanup : keys are prefixed IDEM_ and can be bulk-purged with
    //           _limpiarClavesIdempotencia() (defined below). TTL = 48 h by
    //           convention; the prefix makes them easy to identify.
    const idemKey = String(raw.idempotency_key || "").trim();
    if (idemKey) {
      const props   = PropertiesService.getScriptProperties();
      const propKey = "IDEM_" + idemKey;
      if (props.getProperty(propKey)) {
        Logger.log("[OC] Solicitud duplicada rechazada. Key: " + idemKey);
        return { status: "error", message: "Solicitud duplicada — ya fue procesada: " + idemKey };
      }
      // Mark as in-flight BEFORE any write so a concurrent request is blocked.
      props.setProperty(propKey, String(Date.now()));
    }
    // ── END CHANGE 1 ──────────────────────────────────────────────────────

    // Validaciones
    if (!header.ID_TP_GASTO) throw new Error("ID_TP_GASTO es requerido");
    if (!header.ID_ALMACEN)  throw new Error("ID_ALMACEN es requerido");
    if (!items.length)       throw new Error("Debes incluir al menos un ítem");

    const ahora = new Date();

    // 1 — Imagen de evidencia (opcional)
    let urlImagen = "";
    if (header.IMAGEN_OC_BASE64 && String(header.IMAGEN_OC_BASE64).length > 50) {
      try {
        urlImagen = guardarImagenEnCarpeta(
          header.IMAGEN_OC_BASE64,
          "OC_" + ahora.getTime(),
          FOLDER_OC_ID
        );
      } catch (imgErr) {
        Logger.log("[OC] Error guardando imagen: " + imgErr.message);
      }
    }

    // 2 — Insertar cabecera
    const sheetOC  = getSheetET2("TRX_ORDEN_COMPRA");
    const idOC     = generarID("TRX_ORDEN_COMPRA");
    const headersOC = sheetOC.getRange(1, 1, 1, sheetOC.getLastColumn()).getValues()[0];

    const rowOC = headersOC.map(campo => {
      switch (String(campo).toUpperCase()) {
        case "ID_OCOMPRA":   return idOC;
        case "ID_PROVEEDOR": return header.ID_PROVEEDOR  || "";
        case "ID_TP_GASTO":  return header.ID_TP_GASTO;
        case "ID_ALMACEN":   return header.ID_ALMACEN;
        case "SUBTOTAL":     return parseFloat(header.SUBTOTAL)  || 0;
        case "IMPUESTO":     return parseFloat(header.IMPUESTO)  || 0;
        case "TOTAL_OC":     return parseFloat(header.TOTAL_OC)  || 0;
        case "COMENTARIO":   return header.COMENTARIO   || "";
        case "FECHA_ALTA":   return ahora;
        case "IMAGEN_OC":    return urlImagen;
        case "ID_ESTADOPRO": return "EP003";  // PROCESADO
        default:             return "";
      }
    });

    sheetOC.appendRow(rowOC);
    _formatearFila(sheetOC, sheetOC.getLastRow(), headersOC.length);
    Logger.log("[OC] Cabecera creada: " + idOC);

    // ── CHANGE 2: PARTIAL FAILURE TRACKING ────────────────────────────────
    // Problem : if the loop throws midway, TRX_ORDEN_COMPRA exists but
    //           TRX_MOV_INV is incomplete → inventory is inaccurate.
    // Solution: track every ID written. On throw, _compensarOC() marks the
    //           OC as CANCELADO and deletes the orphaned MOV_INV rows.
    //           We do NOT delete TRX_ORDEN_COMPRA (traceability).
    // Safe    : _creados is a plain local object; no external state needed.
    // Failure : if compensation itself throws, it logs without masking the
    //           original error, and re-throws so the outer catch returns it.
    const _creados = { idOC: idOC, movIds: [] };
    // ── END CHANGE 2 setup ────────────────────────────────────────────────

    // 3 — Insertar detalle + movimientos de inventario
    const sheetDet = getSheetET2("TRX_ORDEN_COMPRA_DET");
    const sheetMov = getSheetET2("TRX_MOV_INV");
    const headersDet = sheetDet.getRange(1, 1, 1, sheetDet.getLastColumn()).getValues()[0];
    const headersMov = sheetMov.getRange(1, 1, 1, sheetMov.getLastColumn()).getValues()[0];

    // ── CHANGE 2 continued: wrap loop in try/catch ─────────────────────────
    try {
      items.forEach((item, idx) => {
        const idDet   = generarID("TRX_ORDEN_COMPRA_DET");
        const qty     = parseFloat(item.CANTIDAD)       || 0;
        const costo   = parseFloat(item.COSTO_UNITARIO) || 0;
        const subtotal= qty * costo;

        // Fila detalle
        const rowDet = headersDet.map(campo => {
          switch (String(campo).toUpperCase()) {
            case "ID_DET_OC":      return idDet;
            case "ID_OCOMPRA":     return idOC;
            case "ID_MP":          return item.ID_MP || "";
            case "CANTIDAD":       return qty;
            case "COSTO_UNITARIO": return costo;
            case "SUBTOTAL":       return subtotal;
            default:               return "";
          }
        });
        sheetDet.appendRow(rowDet);
        _formatearFila(sheetDet, sheetDet.getLastRow(), headersDet.length);

        // ── CHANGE 3: VALIDATE TIPO_MOV BEFORE WRITING ──────────────────
        // Problem : unknown types (typos, future callers) were silently treated
        //           as positive, inflating stock with no audit trail.
        // Solution: throw before appendRow so nothing is written.
        // Safe    : hardcoded constant matches exactly what this function writes.
        //           Future movement types must be added here explicitly.
        // Failure : throws → caught by the surrounding try/catch → compensation.
        const TIPOS_MOV_VALIDOS = [
          "COMPRA", "PRODUCCION", "AJUSTE", "AJUSTE_ENTRADA",
          "AJUSTE_SALIDA", "VENTA", "MERMA", "DEVOLUCION"
        ];
        const tipoMovActual = "COMPRA"; // this function always writes COMPRA
        if (!TIPOS_MOV_VALIDOS.includes(tipoMovActual)) {
          throw new Error("TIPO_MOV inválido: " + tipoMovActual);
        }
        // ── END CHANGE 3 ────────────────────────────────────────────────

        const idMov = generarID("TRX_MOV_INV");
        const rowMov = headersMov.map(campo => {
          switch (String(campo).toUpperCase()) {
            case "ID_MOV":         return idMov;
            case "ID_MP":          return item.ID_MP || "";
            case "ID_ALMACEN":     return header.ID_ALMACEN;
            case "TIPO_MOV":       return tipoMovActual;
            case "CANTIDAD":       return qty;
            case "COSTO_UNITARIO": return costo;
            case "TOTAL_MOV":      return subtotal;
            case "FECHA_MOV":      return ahora;
            case "ORIGEN_TIPO":    return "TRX_ORDEN_COMPRA";
            case "ORIGEN_ID":      return idOC;
            case "NOTAS":          return "Compra de insumo — OC: " + idOC;
            case "FECHA_ALTA":     return ahora;
            default:               return "";
          }
        });
        sheetMov.appendRow(rowMov);
        _formatearFila(sheetMov, sheetMov.getLastRow(), headersMov.length);

        // Track this mov ID only AFTER the row is written successfully.
        _creados.movIds.push(idMov);

        Logger.log("[OC] Ítem " + (idx+1) + " / " + items.length + " procesado: ID_MP=" + item.ID_MP);
      });

    } catch (loopErr) {
      // ── CHANGE 2: COMPENSATION ──────────────────────────────────────────
      _compensarOC(_creados, loopErr.message);
      // Re-throw so the outer catch returns the error to the client.
      throw new Error("Fallo en ítems (revertido): " + loopErr.message);
    }
    // ── END CHANGE 2 loop ─────────────────────────────────────────────────

    // Invalidar cache
    limpiarCache();
    SpreadsheetApp.flush();

    // Devolver datos frescos
    const tablasActualizar = [
      "TRX_ORDEN_COMPRA", "TRX_ORDEN_COMPRA_DET",
      "TRX_MOV_INV", "CAT_MATERIA_PRIMA"
    ];
    const data = {};
    tablasActualizar.forEach(t => {
      try { data[t] = leerTablaEspecifica(t); } catch(_) { data[t] = []; }
    });

    return {
      status:  "success",
      message: "Orden de compra " + idOC + " registrada. " + items.length + " ítem(s) procesados.",
      data
    };

  } catch (e) {
    Logger.log("[insertarOrdenCompra] ERROR: " + e.message + "\n" + e.stack);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN ET2-4 — HANDLER: REGISTRO DE GASTO
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Inserta un Registro de Gasto operativo.
 * NO toca inventario (TRX_MOV_INV).
 *
 * @param {object} data - Campos normalizados del gasto
 * @return {{ status, message, data }}
 */
function insertarGasto(data) {
  try {
    if (!data.ID_TP_GASTO) throw new Error("ID_TP_GASTO es requerido");
    const monto = parseFloat(data.MONTO || 0);
    if (monto <= 0)         throw new Error("El monto debe ser mayor a cero");
    if (!data.METODO_PAGO)  throw new Error("METODO_PAGO es requerido");

    const ahora = new Date();

    // Imagen de evidencia (opcional)
    let urlImagen = "";
    if (data.IMAGEN_RG_BASE64 && String(data.IMAGEN_RG_BASE64).length > 50) {
      try {
        urlImagen = guardarImagenEnCarpeta(
          data.IMAGEN_RG_BASE64,
          "RG_" + ahora.getTime(),
          FOLDER_RG_ID
        );
      } catch (imgErr) {
        Logger.log("[RG] Error guardando imagen: " + imgErr.message);
      }
    }

    const sheet   = getSheetET2("TRX_REGISTRO_GASTO");
    const idRG    = generarID("TRX_REGISTRO_GASTO");
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];

    const row = headers.map(campo => {
      switch (String(campo).toUpperCase()) {
        case "ID_RGASTO":       return idRG;
        case "ID_TP_GASTO":     return data.ID_TP_GASTO;
        case "MONTO":           return monto;
        case "METODO_PAGO":     return data.METODO_PAGO || "";
        case "REFERENCIA_PAGO": return data.REFERENCIA_PAGO || "";
        case "DESCRIPCION":     return data.DESCRIPCION     || "";
        case "ID_PROVEEDOR":    return data.ID_PROVEEDOR    || "";
        case "FECHA_ALTA":      return ahora;
        case "IMAGEN_RG":       return urlImagen;
        case "ID_ESTADOPRO":    return "EP003";  // PROCESADO
        default:                return "";
      }
    });

    sheet.appendRow(row);
    _formatearFila(sheet, sheet.getLastRow(), headers.length);

    limpiarCache();
    SpreadsheetApp.flush();

    const result = { TRX_REGISTRO_GASTO: [] };
    try { result.TRX_REGISTRO_GASTO = leerTablaEspecifica("TRX_REGISTRO_GASTO"); } catch(_) {}

    Logger.log("[RG] Gasto registrado: " + idRG + " | Monto: $" + monto);
    return {
      status:  "success",
      message: "Gasto " + idRG + " registrado correctamente",
      data:    result
    };

  } catch (e) {
    Logger.log("[insertarGasto] ERROR: " + e.message);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN ET2-5 — UTILIDAD: GUARDAR IMAGEN EN CARPETA ESPECÍFICA
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Guarda una imagen base64 en una carpeta de Drive específica.
 * Reutiliza el patrón de guardarImagenEnDrive() pero con folderId externo.
 *
 * @param {string} base64     - Data URL completa (data:image/...;base64,...)
 * @param {string} nombre     - Nombre sin extensión
 * @param {string} folderId   - ID de la carpeta Drive
 * @return {string} URL pública del archivo
 */
function guardarImagenEnCarpeta(base64, nombre, folderId) {
  if (!base64 || !String(base64).includes(",")) return "";

  const partes    = base64.split(",");
  const mimeType  = partes[0].match(/:(.*?);/)?.[1] || "image/jpeg";
  const ext       = mimeType.split("/")[1] || "jpg";
  const bytes     = Utilities.base64Decode(partes[1]);
  const blob      = Utilities.newBlob(bytes, mimeType, nombre + "." + ext);

  const folder = DriveApp.getFolderById(folderId);
  const file   = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return "https://drive.google.com/uc?id=" + file.getId();
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN ET2-6 — UTILIDAD: FORMATO DE FILAS
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Aplica formato zebra y autofit a la fila recién insertada.
 * @private
 */
function _formatearFila(sheet, rowIndex, numCols) {
  try {
    const range = sheet.getRange(rowIndex, 1, 1, numCols);
    if (rowIndex % 2 === 0) {
      range.setBackground("#f9fafb");
    }
    sheet.autoResizeColumns(1, numCols);
  } catch(e) {
    // No crítico
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN ET2-7 — ACTUALIZAR doPost (SNIPPET DE INTEGRACIÓN)
 *
 * INSTRUCCIÓN: En la función doPost() del archivo original,
 *              dentro del switch(action), ANTES del cierre del bloque default,
 *              agregar los siguientes cases:
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * case "insertar_orden_compra":
 *   result = insertarOrdenCompra(dataRaw);
 *   break;
 *
 * case "insertar_gasto":
 *   result = insertarGasto(normalizarObjeto(dataRaw));
 *   break;
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * INSTRUCCIÓN: En cargarSistema(), las nuevas tablas se cargan automáticamente
 *              porque la función ya itera TODAS las hojas con ss.getSheets().
 *              Solo asegúrate de llamar bootstrapET2() una vez para crearlas.
 *
 * TAMBIÉN actualizar el case "delete" para soportar nuevos IDs:
 *
 *  const idDel =
 *    data.ID || data.ID_MP || data.ID_BP || data.ID_VARIANTE ||
 *    data.ID_PERFIL || data.ID_NEGOCIO || data.ID_RECETA ||
 *    data.ID_PROVEEDOR || data.ID_OCOMPRA || data.ID_RGASTO ||  // ← ET2
 *    dataRaw.id;
 *
 * ════════════════════════════════════════════════════════════════════════════ */


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN ET2-8 — CONSULTA DE EXISTENCIAS (Motor de Inventario)
 *
 * Calcula la existencia de una materia prima sumando movimientos.
 * Preparado para Etapa 3 (Producción).
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Calcula el inventario actual de una materia prima en un almacén.
 * Suma COMPRA/AJUSTE_ENTRADA como positivo,
 * PRODUCCION/VENTA/MERMA/AJUSTE_SALIDA como negativo.
 *
 * @param {string} idMP      - ID de materia prima
 * @param {string} idAlmacen - ID de almacén (vacío = todos)
 * @return {number} Cantidad total en existencia
 */
function calcularExistencia(idMP, idAlmacen) {
  try {
    const sheet = getSheetET2("TRX_MOV_INV");
    if (sheet.getLastRow() < 2) {
      // ── CHANGE 4 ─────────────────────────────────────────────────────────
      return { existencia: 0, raw: 0, consistente: true };
      // ── END CHANGE 4 ─────────────────────────────────────────────────────
    }

    const data    = sheet.getDataRange().getValues();
    const headers = data[0];
    const iMP  = headers.indexOf("ID_MP");
    const iAlm = headers.indexOf("ID_ALMACEN");
    const iTipo= headers.indexOf("TIPO_MOV");
    const iQty = headers.indexOf("CANTIDAD");

    if (iMP === -1 || iQty === -1) {
      // ── CHANGE 4 ─────────────────────────────────────────────────────────
      return { existencia: 0, raw: 0, consistente: true };
      // ── END CHANGE 4 ─────────────────────────────────────────────────────
    }

    const POSITIVOS = ["COMPRA", "AJUSTE_ENTRADA", "DEVOLUCION"];
    const NEGATIVOS = ["PRODUCCION", "VENTA", "MERMA", "AJUSTE_SALIDA", "AJUSTE"];

    let total = 0;
    for (let r = 1; r < data.length; r++) {
      const row = data[r];
      if (String(row[iMP]) !== String(idMP)) continue;
      if (idAlmacen && iAlm !== -1 && String(row[iAlm]) !== String(idAlmacen)) continue;

      const tipo = String(row[iTipo] || "").toUpperCase();
      const qty  = parseFloat(row[iQty]) || 0;

      if (POSITIVOS.includes(tipo)) total += qty;
      else if (NEGATIVOS.includes(tipo)) total -= qty;
      // ── CHANGE 4: removed "else total += qty" — unknown types are skipped.
      // Problem : silently treated unknown TIPO_MOV as positive, hiding data
      //           errors and inflating stock.
      // Solution: skip the row and log it. Does not throw because this is a
      //           read path — throwing here would break any read that touches
      //           a row written before the validator was added.
      // Safe    : existing valid rows (COMPRA etc.) behave identically.
      // Failure : unknown type is logged, skipped, stock is understated rather
      //           than overstated — the safer failure direction.
      else {
        Logger.log("[calcularExistencia] TIPO_MOV desconocido ignorado — fila "
                   + r + ", tipo: \"" + tipo + "\", ID_MP: " + idMP);
      }
      // ── END CHANGE 4 ─────────────────────────────────────────────────────
    }

    // ── CHANGE 4: return structured object instead of naked number ─────────
    // Problem : Math.max(0, total) hid negative stock, masking data corruption.
    // Solution: expose raw (real sum), existencia (safe floor for UI), and
    //           consistente (flag callers can check for alerts).
    // Safe    : callers that only read .existencia behave as before.
    //           Callers that read .raw see the real number (may be negative).
    // Failure : if raw < 0, consistente = false → caller decides what to do.
    return {
      existencia:  Math.max(0, total),  // safe floor — use for display
      raw:         total,               // real calculated value — use for audit
      consistente: total >= 0           // false = data needs investigation
    };
    // ── END CHANGE 4 ─────────────────────────────────────────────────────

  } catch (e) {
    Logger.log("[calcularExistencia] ERROR: " + e.message);
    return { existencia: 0, raw: 0, consistente: false };
  }
}

/**
 * Genera un reporte de existencias para TODAS las materias primas.
 * Agrupado por ID_MP, suma todos los almacenes.
 *
 * @return {Array<{ID_MP, NOMBRE, EXISTENCIA_TOTAL, UNIDAD}>}
 */
function reporteExistencias() {
  try {
    const ss     = getSpreadsheet();
    const sheetMP  = ss.getSheetByName("CAT_MATERIA_PRIMA");
    const sheetMov = ss.getSheetByName("TRX_MOV_INV");

    if (!sheetMP || !sheetMov) return [];

    const dataMP  = sheetMP.getDataRange().getValues();
    const dataMov = sheetMov.getDataRange().getValues();
    if (dataMP.length < 2 || dataMov.length < 2) return [];

    const headersMP  = dataMP[0];
    const headersMov = dataMov[0];

    const iIDmp    = headersMP.indexOf("ID_MP");
    const iNomMP   = headersMP.indexOf("NOMBRE");
    const iUnidad  = headersMP.indexOf("ID_UNIDAD");

    const iIDmpM   = headersMov.indexOf("ID_MP");
    const iTipoM   = headersMov.indexOf("TIPO_MOV");
    const iQtyM    = headersMov.indexOf("CANTIDAD");

    const POSITIVOS = ["COMPRA", "AJUSTE_ENTRADA", "DEVOLUCION"];
    const NEGATIVOS = ["PRODUCCION", "VENTA", "MERMA", "AJUSTE_SALIDA", "AJUSTE"];

    // Sumar movimientos por MP
    const totales = {};
    for (let r = 1; r < dataMov.length; r++) {
      const row  = dataMov[r];
      const idmp = String(row[iIDmpM] || "");
      const tipo = String(row[iTipoM] || "").toUpperCase();
      const qty  = parseFloat(row[iQtyM]) || 0;
      if (!totales[idmp]) totales[idmp] = 0;
      if (POSITIVOS.includes(tipo)) totales[idmp] += qty;
      else if (NEGATIVOS.includes(tipo)) totales[idmp] -= qty;
      // Unknown types: skip (aligned with calcularExistencia — no silent positive)
      else {
        Logger.log("[reporteExistencias] TIPO_MOV desconocido ignorado — fila "
                   + r + ", tipo: \"" + tipo + "\", ID_MP: " + idmp);
      }
    }

    // Cruzar con catálogo
    return dataMP.slice(1).map(row => {
      const id  = String(row[iIDmp] || "");
      const raw = totales[id] || 0;
      return {
        ID_MP:            id,
        NOMBRE:           row[iNomMP]  || "",
        ID_UNIDAD:        row[iUnidad] || "",
        EXISTENCIA_TOTAL: Math.max(0, raw),
        RAW:              raw,               // real value — negative means inconsistency
        CONSISTENTE:      raw >= 0,
      };
    });

  } catch (e) {
    Logger.log("[reporteExistencias] ERROR: " + e.message);
    return [];
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * SECCIÓN ET2-HARDENING — HELPERS DE INTEGRIDAD
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Compensation handler for partial insertarOrdenCompra failures.
 *
 * What it does:
 *   1. Marks TRX_ORDEN_COMPRA as CANCELADO (preserves traceability).
 *   2. Deletes only the TRX_MOV_INV rows that were successfully written
 *      in the failed transaction (tracked in _creados.movIds).
 *   3. Does NOT delete TRX_ORDEN_COMPRA or TRX_ORDEN_COMPRA_DET rows —
 *      they are kept for audit purposes with CANCELADO state.
 *
 * Why it is safe:
 *   - Only deletes by explicit ID collected during the current call.
 *   - Existing unrelated MOV_INV rows are never touched.
 *   - If this function itself throws, the error is logged and re-thrown
 *     so the outer handler still returns an error to the client.
 *
 * @param {{ idOC: string, movIds: string[] }} _creados
 * @param {string} motivo - Original error message (stored in COMENTARIO)
 */
function _compensarOC(_creados, motivo) {
  try {
    // 1 — Mark OC as CANCELADO
    if (_creados.idOC) {
      const sheetOC   = getSheetET2("TRX_ORDEN_COMPRA");
      const dataOC    = sheetOC.getDataRange().getValues();
      const headersOC = dataOC[0];
      const iID       = headersOC.indexOf("ID_OCOMPRA");
      const iEst      = headersOC.indexOf("ID_ESTADOPRO");
      const iCom      = headersOC.indexOf("COMENTARIO");

      for (let r = 1; r < dataOC.length; r++) {
        if (String(dataOC[r][iID]) === String(_creados.idOC)) {
          if (iEst !== -1) sheetOC.getRange(r + 1, iEst + 1).setValue("EP005"); // CANCELADO
          if (iCom !== -1) sheetOC.getRange(r + 1, iCom + 1).setValue(
            "ERROR: creación parcial — " + (motivo || "fallo desconocido")
          );
          break;
        }
      }
      Logger.log("[COMPENSACION] OC " + _creados.idOC + " marcada CANCELADO");
    }

    // 2 — Delete orphaned TRX_MOV_INV rows (only those created in this call)
    if (_creados.movIds && _creados.movIds.length > 0) {
      const sheetMov   = getSheetET2("TRX_MOV_INV");
      const dataMov    = sheetMov.getDataRange().getValues();
      const headersMov = dataMov[0];
      const iIDmov     = headersMov.indexOf("ID_MOV");

      // Traverse bottom-up so row deletion doesn't shift indices
      for (let r = dataMov.length - 1; r >= 1; r--) {
        if (_creados.movIds.includes(String(dataMov[r][iIDmov]))) {
          sheetMov.deleteRow(r + 1);
          Logger.log("[COMPENSACION] MOV eliminado: " + dataMov[r][iIDmov]);
        }
      }
    }

    SpreadsheetApp.flush();
    Logger.log("[COMPENSACION] Completada para OC: " + _creados.idOC);

  } catch (compErr) {
    // Log but do NOT suppress — caller re-throws the original error.
    Logger.log("[COMPENSACION FALLIDA] " + compErr.message
               + " — OC " + (_creados.idOC || "?") + " requiere revisión manual.");
    throw compErr;
  }
}


/**
 * Purges idempotency keys older than maxAgeMs from PropertiesService.
 *
 * Run this as a time-based trigger (e.g. daily) to prevent the property
 * store from filling up. Apps Script limit: 500 KB total properties.
 *
 * Default TTL: 48 hours. Adjust maxAgeMs as needed.
 */
function _limpiarClavesIdempotencia(maxAgeMs) {
  const ttl   = maxAgeMs || 48 * 60 * 60 * 1000; // 48 h default
  const props = PropertiesService.getScriptProperties();
  const all   = props.getProperties();
  const now   = Date.now();
  let   count = 0;

  Object.keys(all).forEach(key => {
    if (!key.startsWith("IDEM_")) return;
    const ts = parseInt(all[key], 10);
    if (!isNaN(ts) && (now - ts) > ttl) {
      props.deleteProperty(key);
      count++;
    }
  });

  Logger.log("[IDEM CLEANUP] Claves eliminadas: " + count);
  return count;
}

/* ════════════════════════════════════════════════════════════════════════════
 * ETAPA 3 — PRODUCCIÓN (append al final de codigo.gs)
 *
 * INSTRUCCIÓN: Pegar TODO este bloque inmediatamente ANTES de la línea:
 *   "FIN DEL ARCHIVO"
 *
 * No modifica ninguna función existente.
 *
 * Nuevas tablas (creadas por bootstrapET3):
 *   TRX_ORDEN_PRODUCCION
 *   TRX_ORDEN_PRODUCCION_DET
 *   TRX_MOV_INV ← agrega columnas TIPO_ENTIDAD + ID_ENTIDAD
 *
 * Nuevos estados sembrados:
 *   EP010  EN_PROCESO   PRODUCCION
 *   EP011  FINALIZADO   PRODUCCION
 *
 * Nuevas acciones en doPost (ver INSTRUCCIÓN al pie):
 *   insertar_orden_produccion
 *   iniciar_orden_produccion
 *   finalizar_orden_produccion
 *   cancelar_orden_produccion
 *   calcular_stock_comprometido
 * ════════════════════════════════════════════════════════════════════════════ */


/* ════════════════════════════════════════════════════════════════════════════
 * ET3-1  SCHEMAS Y BOOTSTRAP
 * ════════════════════════════════════════════════════════════════════════════ */

const ET3_SCHEMAS = {
  TRX_ORDEN_PRODUCCION: [
    "ID_OP",
    "ID_RECETA",
    "ID_VARIANTE",
    "ID_ALMACEN_ORIGEN",
    "ID_ALMACEN_DESTINO",
    "CANTIDAD_PLANEADA",
    "CANTIDAD_PRODUCIDA",
    "COSTO_TOTAL_MP",
    "COSTO_UNITARIO_RESULTANTE",
    "FECHA_INICIO",
    "FECHA_FIN",
    "FECHA_ALTA",
    "ID_ESTADOPRO",
    "COMENTARIO",
  ],
  TRX_ORDEN_PRODUCCION_DET: [
    "ID_DET_OP",
    "ID_OP",
    "ID_MP",
    "CANTIDAD_REQUERIDA",
    "CANTIDAD_CONSUMIDA",
    "COSTO_UNITARIO",
    "SUBTOTAL",
  ],
};

/**
 * Crea hoja ET3 con encabezados y formato oscuro estándar.
 * Mismo patrón que _crearHojaET2.
 * @private
 */
function _crearHojaET3(nombre, ss) {
  const headers = ET3_SCHEMAS[nombre];
  if (!headers) return null;
  const sheet = ss.insertSheet(nombre);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length)
       .setFontWeight("bold").setBackground("#1e293b").setFontColor("#ffffff");
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, headers.length);
  Logger.log("[ET3] Hoja creada: " + nombre);
  return sheet;
}

/**
 * Obtiene o crea una hoja ET3.
 * Mismo patrón que getSheetET2.
 */
function getSheetET3(nombre) {
  const ss  = getSpreadsheet();
  let sheet = ss.getSheetByName(nombre);
  if (!sheet && ET3_SCHEMAS[nombre]) sheet = _crearHojaET3(nombre, ss);
  if (!sheet) throw new Error("[ET3] Tabla no encontrada: " + nombre);
  return sheet;
}

/**
 * Bootstrap ET3 — ejecutar UNA vez desde el editor Apps Script.
 *
 * 1. Crea TRX_ORDEN_PRODUCCION y TRX_ORDEN_PRODUCCION_DET.
 * 2. Agrega TIPO_ENTIDAD + ID_ENTIDAD a TRX_MOV_INV (migración no destructiva).
 *    - Rellena TIPO_ENTIDAD = "MP" e ID_ENTIDAD = ID_MP en filas existentes.
 * 3. Siembra EP010 (EN_PROCESO) y EP011 (FINALIZADO) en LST_ESTADOS_PROCESO.
 */
function bootstrapET3() {
  const ss = getSpreadsheet();

  // 1 — Crear tablas de producción
  Object.keys(ET3_SCHEMAS).forEach(nombre => {
    if (!ss.getSheetByName(nombre)) _crearHojaET3(nombre, ss);
  });

  // 2 — Migrar TRX_MOV_INV: agregar TIPO_ENTIDAD + ID_ENTIDAD
  const sheetMov = ss.getSheetByName("TRX_MOV_INV");
  if (sheetMov) {
    const lastCol = sheetMov.getLastColumn();
    if (lastCol === 0) {
      Logger.log("[ET3] TRX_MOV_INV vacía, sin migrar");
    } else {
      const headersRow = sheetMov.getRange(1, 1, 1, lastCol).getValues()[0];

      if (!headersRow.includes("TIPO_ENTIDAD")) {
        const col = lastCol + 1;
        sheetMov.getRange(1, col).setValue("TIPO_ENTIDAD")
                 .setFontWeight("bold").setBackground("#1e293b").setFontColor("#ffffff");
        const lastRow = sheetMov.getLastRow();
        if (lastRow > 1)
          sheetMov.getRange(2, col, lastRow - 1, 1).setValue("MP");
        Logger.log("[ET3] TIPO_ENTIDAD agregado a TRX_MOV_INV");
      }

      const lastCol2    = sheetMov.getLastColumn();
      const headersRow2 = sheetMov.getRange(1, 1, 1, lastCol2).getValues()[0];

      if (!headersRow2.includes("ID_ENTIDAD")) {
        const col2    = lastCol2 + 1;
        const idMpCol = headersRow2.indexOf("ID_MP") + 1;
        sheetMov.getRange(1, col2).setValue("ID_ENTIDAD")
                 .setFontWeight("bold").setBackground("#1e293b").setFontColor("#ffffff");
        const lastRow = sheetMov.getLastRow();
        if (lastRow > 1 && idMpCol > 0) {
          const vals = sheetMov.getRange(2, idMpCol, lastRow - 1, 1).getValues();
          sheetMov.getRange(2, col2, lastRow - 1, 1).setValues(vals);
        }
        Logger.log("[ET3] ID_ENTIDAD agregado a TRX_MOV_INV");
      }
    }
  }

  // 3 — Sembrar EP010 y EP011
  const sheetEst = ss.getSheetByName("LST_ESTADOS_PROCESO");
  if (sheetEst) {
    const existentes = sheetEst.getDataRange().getValues()
                               .slice(1).map(r => String(r[0]));
    const nuevos = [
      ["EP010","EN_PROCESO", "PRODUCCION","#8b5cf6","Orden de producción en ejecución","1"],
      ["EP011","FINALIZADO", "PRODUCCION","#10b981","Producción completada — inventario actualizado","1"],
    ];
    nuevos.forEach(row => {
      if (!existentes.includes(row[0])) {
        sheetEst.appendRow(row);
        Logger.log("[ET3] Estado sembrado: " + row[0] + " " + row[1]);
      }
    });
  }

  limpiarCache();
  SpreadsheetApp.flush();
  Logger.log("[ET3] Bootstrap completado");
}


/* ════════════════════════════════════════════════════════════════════════════
 * ET3-2  HELPERS PRIVADOS
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Idempotencia — mismo patrón que ET2.
 * Guarda la clave ANTES de cualquier escritura.
 * Si la clave ya existe devuelve error sin tocar nada.
 * @return {string|null} mensaje de error, o null si se puede proceder
 * @private
 */
function _checkIdem(rawKey, label) {
  const key = String(rawKey || "").trim();
  if (!key) return null;
  const props   = PropertiesService.getScriptProperties();
  const propKey = "IDEM_" + key;
  if (props.getProperty(propKey)) {
    Logger.log("[" + label + "] Duplicado rechazado: " + key);
    return "Solicitud duplicada — ya fue procesada: " + key;
  }
  props.setProperty(propKey, String(Date.now()));
  return null;
}

/**
 * Lee todos los campos de una fila de TRX_ORDEN_PRODUCCION por ID_OP.
 * @return {{ row, rowIndex, headers, sheet } | null}
 * @private
 */
function _leerOP(idOP) {
  const sheet   = getSheetET3("TRX_ORDEN_PRODUCCION");
  const data    = sheet.getDataRange().getValues();
  const headers = data[0];
  const iID     = headers.indexOf("ID_OP");
  if (iID === -1) return null;
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][iID]) === String(idOP)) {
      const row = {};
      headers.forEach((h, i) => { row[h] = data[r][i]; });
      return { row, rowIndex: r + 1, headers, sheet };
    }
  }
  return null;
}

/**
 * Escribe un único campo en una fila de TRX_ORDEN_PRODUCCION.
 * @private
 */
function _setOP(sheet, headers, rowIndex, campo, valor) {
  const col = headers.indexOf(campo);
  if (col === -1) throw new Error("[ET3] Campo no encontrado: " + campo);
  sheet.getRange(rowIndex, col + 1).setValue(valor);
}

/**
 * Calcula los insumos requeridos para idReceta × cantidadPlaneada.
 * Lee REL_RECETA_MP y CAT_RECETAS desde el spreadsheet.
 * @return {Array<{ID_MP, NOMBRE_MP, CANTIDAD_REQUERIDA, COSTO_UNITARIO, SUBTOTAL}>}
 * @private
 */
function _insumosDeReceta(idReceta, cantidadPlaneada) {
  const rels      = leerTablaEspecifica("REL_RECETA_MP");
  const recetas   = leerTablaEspecifica("CAT_RECETAS");
  const catalogMP = leerTablaEspecifica("CAT_MATERIA_PRIMA");

  const receta = recetas.find(r => String(r.ID_RECETA) === String(idReceta));
  if (!receta) throw new Error("Receta no encontrada: " + idReceta);

  const porciones = parseFloat(receta.PORCIONES || 1);
  if (porciones <= 0) throw new Error("PORCIONES inválido en receta: " + idReceta);

  const factor       = cantidadPlaneada / porciones;
  const ingredientes = rels.filter(r => String(r.ID_RECETA) === String(idReceta));
  if (!ingredientes.length) throw new Error("Receta sin ingredientes: " + idReceta);

  return ingredientes.map(ing => {
    const cantReq = parseFloat(ing.CANTIDAD || 0) * factor;
    const mp      = catalogMP.find(m => String(m.ID_MP) === String(ing.ID_MP));
    const costoUn = parseFloat(mp ? mp.COSTO_CALCULADO || 0 : 0);
    return {
      ID_MP:              ing.ID_MP,
      NOMBRE_MP:          mp ? mp.NOMBRE : ing.ID_MP,
      CANTIDAD_REQUERIDA: cantReq,
      COSTO_UNITARIO:     costoUn,
      SUBTOTAL:           cantReq * costoUn,
    };
  });
}

/**
 * Compensación de fallos parciales en finalizarOrdenProduccion.
 *
 * Qué hace:
 *   1. Anota el error en COMENTARIO de la OP (NO la cancela — puede reintentarse).
 *   2. Elimina solo los TRX_MOV_INV cuyo ID está en creados.movIds.
 *      Recorre bottom-up para que deleteRow no desplace índices.
 *
 * Por qué es seguro:
 *   - Solo borra por ID explícito registrado post-appendRow.
 *   - Si esta función lanza, relanza sin suprimir el error original.
 * @private
 */
function _compensarOP(creados, motivo) {
  try {
    if (creados.idOP) {
      const est = _leerOP(creados.idOP);
      if (est) {
        _setOP(est.sheet, est.headers, est.rowIndex, "COMENTARIO",
               "ERROR parcial revertido: " + (motivo || "desconocido") + " — puede reintentarse");
      }
      Logger.log("[COMP-OP] Error anotado en " + creados.idOP);
    }

    if (creados.movIds && creados.movIds.length > 0) {
      const sheetMov   = getSheetET2("TRX_MOV_INV");
      const dataMov    = sheetMov.getDataRange().getValues();
      const iIDmov     = dataMov[0].indexOf("ID_MOV");
      for (let r = dataMov.length - 1; r >= 1; r--) {
        if (creados.movIds.includes(String(dataMov[r][iIDmov]))) {
          sheetMov.deleteRow(r + 1);
          Logger.log("[COMP-OP] MOV eliminado: " + dataMov[r][iIDmov]);
        }
      }
    }

    SpreadsheetApp.flush();
    Logger.log("[COMP-OP] Compensación completa para OP: " + creados.idOP);
  } catch (e) {
    Logger.log("[COMP-OP FALLIDA] " + e.message + " — OP " + (creados.idOP || "?") + " requiere revisión manual");
    throw e;
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * ET3-3  insertarOrdenProduccion  (→ BORRADOR)
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Crea una Orden de Producción en estado BORRADOR.
 * NO toca TRX_MOV_INV.
 *
 * Payload esperado (dataRaw):
 *   ID_RECETA, ID_VARIANTE, CANTIDAD_PLANEADA,
 *   ID_ALMACEN_ORIGEN, ID_ALMACEN_DESTINO,
 *   COMENTARIO (opcional), idempotency_key (recomendado)
 *
 * @return {{ status, message, id, data }}
 */
function insertarOrdenProduccion(dataRaw) {
  try {
    const raw = dataRaw || {};
    const d   = normalizarObjeto(raw);

    // Idempotencia — mismo patrón que insertarOrdenCompra
    const idemErr = _checkIdem(raw.idempotency_key || d.IDEMPOTENCY_KEY, "OP-CREAR");
    if (idemErr) return { status: "error", message: idemErr };

    // Validaciones
    if (!d.ID_RECETA)          throw new Error("ID_RECETA es requerido");
    if (!d.ID_VARIANTE)        throw new Error("ID_VARIANTE es requerido");
    if (!d.ID_ALMACEN_ORIGEN)  throw new Error("ID_ALMACEN_ORIGEN es requerido");
    if (!d.ID_ALMACEN_DESTINO) throw new Error("ID_ALMACEN_DESTINO es requerido");

    const cantPlaneada = parseFloat(d.CANTIDAD_PLANEADA || 0);
    if (cantPlaneada <= 0) throw new Error("CANTIDAD_PLANEADA debe ser mayor a cero");

    // Calcular insumos desde la receta
    const insumos = _insumosDeReceta(d.ID_RECETA, cantPlaneada);

    const ahora  = new Date();
    const idOP   = generarID("TRX_ORDEN_PRODUCCION");

    // Insertar cabecera
    const sheetOP   = getSheetET3("TRX_ORDEN_PRODUCCION");
    const headersOP = sheetOP.getRange(1, 1, 1, sheetOP.getLastColumn()).getValues()[0];

    const rowOP = headersOP.map(h => {
      switch (String(h).toUpperCase()) {
        case "ID_OP":                    return idOP;
        case "ID_RECETA":                return d.ID_RECETA;
        case "ID_VARIANTE":              return d.ID_VARIANTE;
        case "ID_ALMACEN_ORIGEN":        return d.ID_ALMACEN_ORIGEN;
        case "ID_ALMACEN_DESTINO":       return d.ID_ALMACEN_DESTINO;
        case "CANTIDAD_PLANEADA":        return cantPlaneada;
        case "FECHA_ALTA":               return ahora;
        case "ID_ESTADOPRO":             return "EP001";   // BORRADOR
        case "COMENTARIO":               return d.COMENTARIO || "";
        // CANTIDAD_PRODUCIDA, COSTO_*, FECHA_INICIO, FECHA_FIN → vacíos
        default:                         return "";
      }
    });

    sheetOP.appendRow(rowOP);
    _formatearFila(sheetOP, sheetOP.getLastRow(), headersOP.length);
    Logger.log("[OP] Cabecera BORRADOR: " + idOP);

    // Insertar detalle (uno por ingrediente)
    const sheetDet   = getSheetET3("TRX_ORDEN_PRODUCCION_DET");
    const headersDet = sheetDet.getRange(1, 1, 1, sheetDet.getLastColumn()).getValues()[0];

    try {
      insumos.forEach((ins, i) => {
        const idDet = generarID("TRX_ORDEN_PRODUCCION_DET");
        const rowDet = headersDet.map(h => {
          switch (String(h).toUpperCase()) {
            case "ID_DET_OP":          return idDet;
            case "ID_OP":              return idOP;
            case "ID_MP":              return ins.ID_MP;
            case "CANTIDAD_REQUERIDA": return ins.CANTIDAD_REQUERIDA;
            case "COSTO_UNITARIO":     return ins.COSTO_UNITARIO;
            // CANTIDAD_CONSUMIDA y SUBTOTAL se completan al finalizar
            default:                   return "";
          }
        });
        sheetDet.appendRow(rowDet);
        _formatearFila(sheetDet, sheetDet.getLastRow(), headersDet.length);
        Logger.log("[OP] Det " + (i+1) + "/" + insumos.length + ": ID_MP=" + ins.ID_MP);
      });
    } catch (detErr) {
      // La cabecera ya existe — marcarla CANCELADO para no dejar huérfano en BORRADOR
      const iEst = headersOP.indexOf("ID_ESTADOPRO");
      const iCom = headersOP.indexOf("COMENTARIO");
      const lastOpRow = sheetOP.getLastRow();
      if (iEst !== -1) sheetOP.getRange(lastOpRow, iEst + 1).setValue("EP005");
      if (iCom !== -1) sheetOP.getRange(lastOpRow, iCom + 1).setValue("ERROR al crear detalle: " + detErr.message);
      SpreadsheetApp.flush();
      Logger.log("[OP] Cabecera " + idOP + " marcada CANCELADO por fallo en detalle: " + detErr.message);
      throw new Error("Error creando detalle (cabecera cancelada): " + detErr.message);
    }

    limpiarCache();
    SpreadsheetApp.flush();

    const data = {};
    ["TRX_ORDEN_PRODUCCION","TRX_ORDEN_PRODUCCION_DET"].forEach(t => {
      try { data[t] = leerTablaEspecifica(t); } catch(_) { data[t] = []; }
    });

    return {
      status:  "success",
      message: "Orden " + idOP + " creada en BORRADOR con " + insumos.length + " insumo(s)",
      id:      idOP,
      data,
    };

  } catch (e) {
    Logger.log("[insertarOrdenProduccion] " + e.message + "\n" + e.stack);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * ET3-4  iniciarOrdenProduccion  (BORRADOR → EN_PROCESO)
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Cambia una OP de BORRADOR a EN_PROCESO.
 * NO toca TRX_MOV_INV.
 *
 * Payload: { ID_OP, idempotency_key, confirmar_stock_bajo }
 *   confirmar_stock_bajo = "true"  → permite iniciar con stock insuficiente
 *
 * @return {{ status, message, faltantes?, data }}
 */
function iniciarOrdenProduccion(dataRaw) {
  try {
    const raw = dataRaw || {};
    const d   = normalizarObjeto(raw);

    const idemErr = _checkIdem(raw.idempotency_key || d.IDEMPOTENCY_KEY, "OP-INICIAR");
    if (idemErr) return { status: "error", message: idemErr };

    if (!d.ID_OP) throw new Error("ID_OP es requerido");

    const est = _leerOP(d.ID_OP);
    if (!est) throw new Error("Orden no encontrada: " + d.ID_OP);

    if (est.row.ID_ESTADOPRO !== "EP001") {
      return {
        status: "error",
        message: "La orden " + d.ID_OP + " no está en BORRADOR (estado actual: " + est.row.ID_ESTADOPRO + ")",
      };
    }

    // Verificar stock disponible para cada insumo
    const detalle   = leerTablaEspecifica("TRX_ORDEN_PRODUCCION_DET")
                        .filter(r => String(r.ID_OP) === String(d.ID_OP));
    const catalogMP = leerTablaEspecifica("CAT_MATERIA_PRIMA");
    const faltantes = [];

    detalle.forEach(det => {
      const cantReq = parseFloat(det.CANTIDAD_REQUERIDA || 0);
      const stock   = calcularExistencia(det.ID_MP, est.row.ID_ALMACEN_ORIGEN);
      if (stock < cantReq) {
        const mp = catalogMP.find(m => String(m.ID_MP) === String(det.ID_MP));
        faltantes.push({
          ID_MP:      det.ID_MP,
          NOMBRE_MP:  mp ? mp.NOMBRE : det.ID_MP,
          requerido:  cantReq,
          disponible: stock,
          faltante:   cantReq - stock,
        });
      }
    });

    if (faltantes.length > 0) {
      const confirma = String(raw.confirmar_stock_bajo || d.CONFIRMAR_STOCK_BAJO || "").toLowerCase();
      if (confirma !== "true" && confirma !== "1") {
        return {
          status:    "warning",
          code:      "STOCK_BAJO",
          message:   "Stock insuficiente en " + faltantes.length + " insumo(s). Reenvía con confirmar_stock_bajo=true para continuar.",
          faltantes,
        };
      }
      Logger.log("[OP] Iniciada con stock bajo confirmado por usuario: " + d.ID_OP);
    }

    const ahora = new Date();
    _setOP(est.sheet, est.headers, est.rowIndex, "ID_ESTADOPRO", "EP010");
    _setOP(est.sheet, est.headers, est.rowIndex, "FECHA_INICIO",  ahora);
    if (faltantes.length > 0) {
      _setOP(est.sheet, est.headers, est.rowIndex, "COMENTARIO",
             "ADVERTENCIA: iniciada con stock insuficiente en " + faltantes.length + " insumo(s)");
    }

    limpiarCache();
    SpreadsheetApp.flush();
    Logger.log("[OP] " + d.ID_OP + " → EN_PROCESO");

    const data = {};
    try { data.TRX_ORDEN_PRODUCCION = leerTablaEspecifica("TRX_ORDEN_PRODUCCION"); } catch(_) {}

    return {
      status:   "success",
      message:  "Orden " + d.ID_OP + " iniciada — EN_PROCESO",
      id:       d.ID_OP,
      faltantes: faltantes.length > 0 ? faltantes : undefined,
      data,
    };

  } catch (e) {
    Logger.log("[iniciarOrdenProduccion] " + e.message + "\n" + e.stack);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * ET3-5  finalizarOrdenProduccion  (EN_PROCESO → FINALIZADO)
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Finaliza una Orden de Producción.
 * ÚNICO momento en que TRX_MOV_INV es escrito.
 *
 * Movimientos creados (en este orden):
 *   Por cada insumo del detalle:
 *     TIPO_MOV = PRODUCCION   TIPO_ENTIDAD = MP   CANTIDAD = −cantConsumida
 *   Un único movimiento de PT:
 *     TIPO_MOV = PRODUCCION_ENTRADA   TIPO_ENTIDAD = PT   CANTIDAD = +cantProducida
 *
 * Protección doble:
 *   Capa 1 — idempotency_key (rechaza antes de cualquier lectura)
 *   Capa 2 — validación de estado: solo procede si ID_ESTADOPRO = EP010
 *
 * Compensación:
 *   Si el loop lanza tras escribir movimientos parciales,
 *   _compensarOP elimina exactamente los IDs en creados.movIds
 *   y la OP queda en EN_PROCESO para poder reintentarse.
 *
 * FINALIZADO es irreversible: el backend rechaza cualquier intento posterior.
 *
 * Payload: {
 *   ID_OP, CANTIDAD_PRODUCIDA, idempotency_key,
 *   consumos: [{ ID_MP, CANTIDAD_CONSUMIDA }]  // opcional, override por insumo
 * }
 *
 * @return {{ status, message, id, data }}
 */
function finalizarOrdenProduccion(dataRaw) {
  try {
    const raw = dataRaw || {};
    const d   = normalizarObjeto(raw);

    // Capa 1 — idempotencia
    const idemErr = _checkIdem(raw.idempotency_key || d.IDEMPOTENCY_KEY, "OP-FINALIZAR");
    if (idemErr) return { status: "error", message: idemErr };

    if (!d.ID_OP) throw new Error("ID_OP es requerido");

    const cantProducida = parseFloat(d.CANTIDAD_PRODUCIDA || 0);
    if (cantProducida <= 0) throw new Error("CANTIDAD_PRODUCIDA debe ser mayor a cero");

    // Capa 2 — validación de estado (bloquea FINALIZADO duplicado)
    const est = _leerOP(d.ID_OP);
    if (!est) throw new Error("Orden no encontrada: " + d.ID_OP);

    if (est.row.ID_ESTADOPRO === "EP011") {
      return { status: "error", code: "ESTADO_INVALIDO", message: "La orden " + d.ID_OP + " ya está FINALIZADO" };
    }
    if (est.row.ID_ESTADOPRO === "EP005") {
      return { status: "error", code: "ESTADO_INVALIDO", message: "La orden " + d.ID_OP + " está CANCELADO" };
    }
    if (est.row.ID_ESTADOPRO !== "EP010") {
      throw new Error("La orden " + d.ID_OP + " no está EN_PROCESO (estado: " + est.row.ID_ESTADOPRO + ")");
    }

    // Leer detalle
    const detalle = leerTablaEspecifica("TRX_ORDEN_PRODUCCION_DET")
                      .filter(r => String(r.ID_OP) === String(d.ID_OP));
    if (!detalle.length) throw new Error("Orden sin detalle de insumos: " + d.ID_OP);

    // Mapa de override de cantidades consumidas reales (enviado por el frontend)
    const consumosOverride = {};
    if (Array.isArray(raw.consumos)) {
      raw.consumos.forEach(c => {
        if (c && c.ID_MP) consumosOverride[String(c.ID_MP)] = parseFloat(c.CANTIDAD_CONSUMIDA || 0);
      });
    }

    // Tipos válidos — constante local para validar antes de escribir
    const TIPOS_VALIDOS = [
      "COMPRA","PRODUCCION","PRODUCCION_ENTRADA",
      "AJUSTE","AJUSTE_ENTRADA","AJUSTE_SALIDA",
      "VENTA","MERMA","DEVOLUCION",
    ];

    const ahora    = new Date();
    const sheetMov = getSheetET2("TRX_MOV_INV");
    const hdsMov   = sheetMov.getRange(1, 1, 1, sheetMov.getLastColumn()).getValues()[0];

    // Tracker para compensación — IDs registrados solo DESPUÉS de appendRow exitoso
    const creados = { idOP: d.ID_OP, movIds: [] };
    let costoTotalMP = 0;

    try {
      // a) Movimientos PRODUCCION (negativos) — uno por insumo
      detalle.forEach(det => {
        const cantCons = consumosOverride[String(det.ID_MP)] !== undefined
          ? consumosOverride[String(det.ID_MP)]
          : parseFloat(det.CANTIDAD_REQUERIDA || 0);

        const costoUn  = parseFloat(det.COSTO_UNITARIO || 0);
        const subtotal = cantCons * costoUn;
        costoTotalMP  += subtotal;

        const tipoMov = "PRODUCCION";
        if (!TIPOS_VALIDOS.includes(tipoMov)) throw new Error("TIPO_MOV inválido: " + tipoMov);

        const idMov  = generarID("TRX_MOV_INV");
        const rowMov = hdsMov.map(h => {
          switch (String(h).toUpperCase()) {
            case "ID_MOV":         return idMov;
            case "ID_MP":          return det.ID_MP;
            case "TIPO_ENTIDAD":   return "MP";
            case "ID_ENTIDAD":     return det.ID_MP;
            case "ID_ALMACEN":     return est.row.ID_ALMACEN_ORIGEN;
            case "TIPO_MOV":       return tipoMov;
            case "CANTIDAD":       return -cantCons;      // NEGATIVO — consume MP
            case "COSTO_UNITARIO": return costoUn;
            case "TOTAL_MOV":      return -subtotal;
            case "FECHA_MOV":      return ahora;
            case "ORIGEN_TIPO":    return "TRX_ORDEN_PRODUCCION";
            case "ORIGEN_ID":      return d.ID_OP;
            case "NOTAS":          return "Consumo MP — OP: " + d.ID_OP;
            case "FECHA_ALTA":     return ahora;
            default:               return "";
          }
        });

        sheetMov.appendRow(rowMov);
        _formatearFila(sheetMov, sheetMov.getLastRow(), hdsMov.length);
        creados.movIds.push(idMov);   // rastrear DESPUÉS de escribir
      });

      // b) Movimiento PRODUCCION_ENTRADA (positivo) — uno para el PT
      const costoUnitRes = cantProducida > 0 ? costoTotalMP / cantProducida : 0;
      const tipoMovPT    = "PRODUCCION_ENTRADA";
      if (!TIPOS_VALIDOS.includes(tipoMovPT)) throw new Error("TIPO_MOV inválido: " + tipoMovPT);

      const idMovPT  = generarID("TRX_MOV_INV");
      const rowMovPT = hdsMov.map(h => {
        switch (String(h).toUpperCase()) {
          case "ID_MOV":         return idMovPT;
          case "ID_MP":          return "";               // PT no tiene ID_MP
          case "TIPO_ENTIDAD":   return "PT";
          case "ID_ENTIDAD":     return est.row.ID_VARIANTE;
          case "ID_ALMACEN":     return est.row.ID_ALMACEN_DESTINO;
          case "TIPO_MOV":       return tipoMovPT;
          case "CANTIDAD":       return cantProducida;    // POSITIVO — ingresa PT
          case "COSTO_UNITARIO": return costoUnitRes;
          case "TOTAL_MOV":      return costoTotalMP;
          case "FECHA_MOV":      return ahora;
          case "ORIGEN_TIPO":    return "TRX_ORDEN_PRODUCCION";
          case "ORIGEN_ID":      return d.ID_OP;
          case "NOTAS":          return "Ingreso PT — OP: " + d.ID_OP;
          case "FECHA_ALTA":     return ahora;
          default:               return "";
        }
      });

      sheetMov.appendRow(rowMovPT);
      _formatearFila(sheetMov, sheetMov.getLastRow(), hdsMov.length);
      creados.movIds.push(idMovPT);

      Logger.log("[OP] " + creados.movIds.length + " movimientos escritos para " + d.ID_OP);

    } catch (loopErr) {
      // Compensación: elimina los movimientos parcialmente escritos
      // La OP queda en EN_PROCESO para poder reintentar
      _compensarOP(creados, loopErr.message);
      throw new Error("Fallo al escribir movimientos (revertido): " + loopErr.message);
    }

    // Actualizar CANTIDAD_CONSUMIDA + SUBTOTAL en el detalle
    try {
      const sheetDet   = getSheetET3("TRX_ORDEN_PRODUCCION_DET");
      const dataDet    = sheetDet.getDataRange().getValues();
      const hdsDet     = dataDet[0];
      const iIDop      = hdsDet.indexOf("ID_OP");
      const iIDmp      = hdsDet.indexOf("ID_MP");
      const iCantCons  = hdsDet.indexOf("CANTIDAD_CONSUMIDA");
      const iSub       = hdsDet.indexOf("SUBTOTAL");
      const iCantReq   = hdsDet.indexOf("CANTIDAD_REQUERIDA");
      const iCostoUn   = hdsDet.indexOf("COSTO_UNITARIO");

      for (let r = 1; r < dataDet.length; r++) {
        if (String(dataDet[r][iIDop]) !== String(d.ID_OP)) continue;
        const idmp     = String(dataDet[r][iIDmp]);
        const cant     = consumosOverride[idmp] !== undefined
          ? consumosOverride[idmp]
          : parseFloat(dataDet[r][iCantReq] || 0);
        const costoUn  = parseFloat(dataDet[r][iCostoUn] || 0);
        if (iCantCons !== -1) sheetDet.getRange(r+1, iCantCons+1).setValue(cant);
        if (iSub      !== -1) sheetDet.getRange(r+1, iSub+1).setValue(cant * costoUn);
      }
    } catch (detErr) {
      // No crítico: inventario ya actualizado; el detalle puede corregirse manualmente
      Logger.log("[OP] Error actualizando detalle (no crítico): " + detErr.message);
    }

    // Actualizar cabecera de la OP
    const costoUnitFinal = cantProducida > 0 ? costoTotalMP / cantProducida : 0;
    _setOP(est.sheet, est.headers, est.rowIndex, "ID_ESTADOPRO",             "EP011");
    _setOP(est.sheet, est.headers, est.rowIndex, "CANTIDAD_PRODUCIDA",        cantProducida);
    _setOP(est.sheet, est.headers, est.rowIndex, "COSTO_TOTAL_MP",            costoTotalMP);
    _setOP(est.sheet, est.headers, est.rowIndex, "COSTO_UNITARIO_RESULTANTE", costoUnitFinal);
    _setOP(est.sheet, est.headers, est.rowIndex, "FECHA_FIN",                 ahora);

    limpiarCache();
    SpreadsheetApp.flush();
    Logger.log("[OP] " + d.ID_OP + " → FINALIZADO | " + cantProducida + " uds | $" + costoUnitFinal.toFixed(2) + "/ud");

    const data = {};
    ["TRX_ORDEN_PRODUCCION","TRX_ORDEN_PRODUCCION_DET","TRX_MOV_INV"].forEach(t => {
      try { data[t] = leerTablaEspecifica(t); } catch(_) { data[t] = []; }
    });

    return {
      status:  "success",
      message: "Producción " + d.ID_OP + " finalizada. " + cantProducida + " uds. $" + costoUnitFinal.toFixed(2) + "/ud",
      id:      d.ID_OP,
      data,
    };

  } catch (e) {
    Logger.log("[finalizarOrdenProduccion] " + e.message + "\n" + e.stack);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * ET3-6  cancelarOrdenProduccion  (BORRADOR|EN_PROCESO → CANCELADO)
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Cancela una Orden de Producción.
 *
 * Inventario: NO se toca.
 * El consumo de MP solo ocurre en FINALIZADO, por lo que cancelar desde
 * BORRADOR o EN_PROCESO no requiere reversas — nunca hubo movimientos.
 *
 * FINALIZADO no puede cancelarse. El backend lo rechaza.
 *
 * Payload: { ID_OP, COMENTARIO }
 * @return {{ status, message, data }}
 */
function cancelarOrdenProduccion(dataRaw) {
  try {
    const raw = dataRaw || {};
    const d   = normalizarObjeto(raw);

    const idemErr = _checkIdem(raw.idempotency_key || d.IDEMPOTENCY_KEY, "OP-CANCELAR");
    if (idemErr) return { status: "error", message: idemErr };

    if (!d.ID_OP) throw new Error("ID_OP es requerido");

    const est = _leerOP(d.ID_OP);
    if (!est) throw new Error("Orden no encontrada: " + d.ID_OP);

    if (est.row.ID_ESTADOPRO === "EP011") {
      return {
        status:  "error",
        code:    "ESTADO_INVALIDO",
        message: "No se puede cancelar una orden FINALIZADO. Use ajuste manual de inventario si es necesario.",
      };
    }
    if (est.row.ID_ESTADOPRO === "EP005") {
      return { status: "error", message: "La orden " + d.ID_OP + " ya está CANCELADO" };
    }

    const ahora  = new Date();
    const motivo = d.COMENTARIO || "Cancelada por el usuario";
    _setOP(est.sheet, est.headers, est.rowIndex, "ID_ESTADOPRO", "EP005");
    _setOP(est.sheet, est.headers, est.rowIndex, "FECHA_FIN",    ahora);
    _setOP(est.sheet, est.headers, est.rowIndex, "COMENTARIO",   motivo);

    limpiarCache();
    SpreadsheetApp.flush();
    Logger.log("[OP] " + d.ID_OP + " → CANCELADO desde " + est.row.ID_ESTADOPRO);

    const data = {};
    try { data.TRX_ORDEN_PRODUCCION = leerTablaEspecifica("TRX_ORDEN_PRODUCCION"); } catch(_) {}

    return { status: "success", message: "Orden " + d.ID_OP + " cancelada", id: d.ID_OP, data };

  } catch (e) {
    Logger.log("[cancelarOrdenProduccion] " + e.message + "\n" + e.stack);
    return { status: "error", message: e.message };
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * ET3-7  calcularStockComprometido
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Stock "comprometido" de una materia prima:
 * suma CANTIDAD_REQUERIDA de todas las órdenes EN_PROCESO (EP010).
 *
 * No modifica calcularExistencia().
 * El frontend puede calcular: disponible_real = stock − comprometido.
 *
 * @param {string} idMP
 * @return {number}
 */
function calcularStockComprometido(idMP) {
  try {
    const sheetOP  = getSpreadsheet().getSheetByName("TRX_ORDEN_PRODUCCION");
    const sheetDet = getSpreadsheet().getSheetByName("TRX_ORDEN_PRODUCCION_DET");
    if (!sheetOP || !sheetDet || sheetOP.getLastRow() < 2 || sheetDet.getLastRow() < 2) return 0;

    // IDs de órdenes EN_PROCESO
    const dataOP  = sheetOP.getDataRange().getValues();
    const hOP     = dataOP[0];
    const iID     = hOP.indexOf("ID_OP");
    const iEst    = hOP.indexOf("ID_ESTADOPRO");
    const enProceso = new Set();
    for (let r = 1; r < dataOP.length; r++) {
      if (String(dataOP[r][iEst]) === "EP010") enProceso.add(String(dataOP[r][iID]));
    }
    if (!enProceso.size) return 0;

    // Sumar CANTIDAD_REQUERIDA del detalle para esas órdenes
    const dataDet = sheetDet.getDataRange().getValues();
    const hDet    = dataDet[0];
    const iIDop   = hDet.indexOf("ID_OP");
    const iIDmp   = hDet.indexOf("ID_MP");
    const iCantR  = hDet.indexOf("CANTIDAD_REQUERIDA");

    let total = 0;
    for (let r = 1; r < dataDet.length; r++) {
      if (!enProceso.has(String(dataDet[r][iIDop]))) continue;
      if (String(dataDet[r][iIDmp]) !== String(idMP))  continue;
      total += parseFloat(dataDet[r][iCantR] || 0);
    }
    return total;

  } catch (e) {
    Logger.log("[calcularStockComprometido] ERROR: " + e.message);
    return 0;
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * ET3-8  calcularExistenciaPT
 *
 * Stock de un Producto Terminado (variante) desde TRX_MOV_INV.
 * Filtra por TIPO_ENTIDAD = "PT" e ID_ENTIDAD = idVariante.
 * NO modifica calcularExistencia() (que opera solo sobre MP por ID_MP).
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * @param {string} idVariante
 * @return {number} existencia actual del PT (>= 0)
 */
function calcularExistenciaPT(idVariante) {
  try {
    const sheet = getSheetET2("TRX_MOV_INV");
    if (sheet.getLastRow() < 2) return 0;

    const data    = sheet.getDataRange().getValues();
    const headers = data[0];
    const iTE     = headers.indexOf("TIPO_ENTIDAD");
    const iIE     = headers.indexOf("ID_ENTIDAD");
    const iTipo   = headers.indexOf("TIPO_MOV");
    const iQty    = headers.indexOf("CANTIDAD");

    // Si las columnas ET3 aún no existen (antes del bootstrap), retornar 0
    if (iTE === -1 || iIE === -1) return 0;

    const POSITIVOS = ["PRODUCCION_ENTRADA", "AJUSTE_ENTRADA", "DEVOLUCION"];
    const NEGATIVOS = ["VENTA", "MERMA", "AJUSTE_SALIDA"];

    let total = 0;
    for (let r = 1; r < data.length; r++) {
      if (String(data[r][iTE]) !== "PT")                continue;
      if (String(data[r][iIE]) !== String(idVariante))  continue;
      const tipo = String(data[r][iTipo] || "").toUpperCase();
      const qty  = parseFloat(data[r][iQty]) || 0;
      if (POSITIVOS.includes(tipo))      total += qty;
      else if (NEGATIVOS.includes(tipo)) total -= qty;
      else Logger.log("[calcularExistenciaPT] TIPO_MOV desconocido en fila " + r + ": " + tipo);
    }
    return Math.max(0, total);

  } catch (e) {
    Logger.log("[calcularExistenciaPT] ERROR: " + e.message);
    return 0;
  }
}


/* ════════════════════════════════════════════════════════════════════════════
 * ET3-9  INTEGRACIÓN CON doPost
 *
 * INSTRUCCIÓN OBLIGATORIA:
 * Dentro de doPost(), en el switch(action), agregar los siguientes cases
 * INMEDIATAMENTE DESPUÉS del bloque ET2 existente:
 *
 *   // ── ET3: Producción ──────────────────────────────────────────────────
 *   case "insertar_orden_produccion":
 *     result = insertarOrdenProduccion(dataRaw);
 *     break;
 *
 *   case "iniciar_orden_produccion":
 *     result = iniciarOrdenProduccion(dataRaw);
 *     break;
 *
 *   case "finalizar_orden_produccion":
 *     result = finalizarOrdenProduccion(dataRaw);
 *     break;
 *
 *   case "cancelar_orden_produccion":
 *     result = cancelarOrdenProduccion(dataRaw);
 *     break;
 *
 *   case "calcular_stock_comprometido":
 *     result = { status:"success", comprometido: calcularStockComprometido(data.ID_MP||"") };
 *     break;
 *
 * También actualizar el case "delete" para soportar ID_OP:
 *   data.ID_OP || data.ID_DET_OP ||    // ← ET3
 *
 * ════════════════════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════════════════════
 * FIN DEL ARCHIVO
 * ════════════════════════════════════════════════════════════════════════════ */
