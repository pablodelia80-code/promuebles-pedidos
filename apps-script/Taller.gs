/**
 * App Taller (empleados): ve qué camas hay que armar y marca las que terminó.
 * Usa otra clave, y con ella solo puede leer lo necesario para armar
 * (sin cliente, teléfono, dirección ni precios) y cambiar el estado de una cama.
 */

function cambiarClaveTaller() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Clave de la app Taller', 'Escribí la clave que van a usar los empleados (mínimo 4 caracteres, distinta de la de Pedro).', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const clave = r.getResponseText().trim();
  if (clave.length < 4) { ui.alert('La clave tiene que tener al menos 4 caracteres.'); return; }
  if (clave === PropertiesService.getScriptProperties().getProperty('CLAVE')) { ui.alert('Tiene que ser distinta de la clave de Pedro.'); return; }
  PropertiesService.getScriptProperties().setProperty('CLAVE_TALLER', clave);
  ui.alert('Clave de Taller guardada.');
}

function esClaveTaller_(c) {
  const t = PropertiesService.getScriptProperties().getProperty('CLAVE_TALLER');
  return !!t && c === t;
}

// Lo que ve el taller: solo datos para armar. Las notas van sin el bloque de Mercado Libre (chat del comprador).
function camasTaller_() {
  return leerPedidos_().filter(p => p.estado !== 'entregada').map(p => ({
    uid: p.uid, num: p.num, modelo: p.modelo, tam: p.tam, color: p.color, cierre: p.cierre,
    fecha: p.fecha, estado: p.estado,
    nota: String(p.nota || '').replace(/\[ML\][\s\S]*?\[\/ML\]/, '').replace(/\s+/g, ' ').trim()
  }));
}

function taller_(req) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    migrar_();
    switch (req.accion) {
      case 'listar': return json_({ ok: true, camas: camasTaller_() });
      case 'estado': {
        if (['pedido', 'armado', 'lista'].indexOf(req.estado) === -1) return json_({ ok: false, error: 'Estado no válido' });
        const h = hoja_(H_PEDIDOS), n = h.getLastRow() - 1;
        const filas = n > 0 ? h.getRange(2, 1, n, COLS.length).getValues() : [];
        const i = filas.findIndex(r => String(r[C.uid]) === String(req.uid));
        if (i < 0) return json_({ ok: false, error: 'No encontré esa cama' });
        if (filas[i][C.estado] === ESTADOS.entregada) return json_({ ok: false, error: 'Esa cama ya se entregó' });
        h.getRange(i + 2, C.estado + 1).setValue(ESTADOS[req.estado]);
        return json_({ ok: true, camas: camasTaller_() });
      }
      default: return json_({ ok: false, error: 'Acción desconocida' });
    }
  } finally { lock.releaseLock(); }
}
