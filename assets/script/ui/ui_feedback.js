/* =====================================================
   5. UI FEEDBACK — /assets/script/ui/ui_feedback.js
   TIPO: UI GLOBAL — FUENTE ÚNICA
   Loader global y sistema de notificaciones toast.
   NO duplicar en helpers.js ni en módulos.
===================================================== */

function showLoader(msg = 'Procesando...') {
  const loader = document.getElementById('globalLoader');
  const text   = document.getElementById('loaderText');
  if (!loader || !text) return;
  loader.style.display = 'flex';
  text.innerText = msg;
}

function hideLoader() {
  const loader = document.getElementById('globalLoader');
  if (loader) loader.style.display = 'none';
}

/**
 * @param {string} msg - Mensaje a mostrar
 * @param {'success'|'error'|'info'} type - Tipo de toast
 */
function showToast(msg, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = {
    success: 'fa-check-circle',
    error:   'fa-times-circle',
    info:    'fa-info-circle',
  };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}" style="font-size:14px;"></i> ${msg}`;

  container.appendChild(toast);

  // Fade out antes de eliminar
  setTimeout(() => {
    toast.style.transition = 'opacity .3s, transform .3s';
    toast.style.opacity    = '0';
    toast.style.transform  = 'translateX(20px)';
  }, 2700);

  setTimeout(() => toast.remove(), 3100);
}
