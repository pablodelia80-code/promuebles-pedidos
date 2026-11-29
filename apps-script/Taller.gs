/**
 * App Taller (empleados): ve qué camas hay que armar y marca las que terminó.
 * Usa otra clave, y con ella solo puede leer lo necesario para armar
 * (sin cliente, teléfono, dirección ni precios) y cambiar el estado de una cama.
 *
 * Despiece: en la hoja "Despiece" Pedro anota, una sola vez por modelo, qué piezas lleva
 * cada cama, de qué medida y qué puesto las prepara. La app Taller arma sola la lista de
 * cada puesto con las camas pendientes, y cada empleado marca lo que ya tiene listo
 * (eso se guarda en "Avance taller (no tocar)").
 */

const H_DESPIECE = 'Despiece';
const H_AVANCE = 'Avance taller (no tocar)';
const DESP_COLS = [['Modelo', 120], ['Tamaño', 115], ['Puesto', 120], ['Pieza', 170], ['Cantidad', 80], ['Largo (cm)', 90], ['Ancho (cm)', 90], ['Nota', 260]];
const MODELOS_CAMA = ['1 Plaza Vip', 'Esquinero', '4 Vip', '6 Vip', '8 Vip', '10 Vip', '12 Vip', '14 Vip', '18 Vip', '21 Vip', 'Estantes Vip'];
const TAMANOS_CAMA = ['1 Plaza', 'Plaza y Media', '2 Plazas', 'Queen', 'King 180', 'King 200'];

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

// ---------- Hoja Despiece ----------
// Menú ProMuebles → "Preparar la hoja Despiece". No borra nada de lo que ya esté cargado.
function prepararDespiece() {
  const h = hoja_(H_DESPIECE);
  if (h.getLastRow() === 0) {
    h.getRange(1, 1, 1, DESP_COLS.length).setValues([DESP_COLS.map(c => c[0])]);
    // Ejemplo real que pasó Pablo: plaza y media esquinero
    h.getRange(2, 1, 3, DESP_COLS.length).setValues([
      ['Esquinero', 'Plaza y Media', 'Tapas', 'Tapa del techo', 2, 51, 45, ''],
      ['Esquinero', 'Plaza y Media', 'Laterales', 'Lateral', 3, 39, 45, ''],
      ['Esquinero', 'Plaza y Media', 'Laterales', 'Lateral', 1, 71, 45, '']
    ]);
  }
  const filas = Math.max(h.getMaxRows(), 200);
  if (h.getMaxRows() < filas) h.insertRowsAfter(h.getMaxRows(), filas - h.getMaxRows());
  h.setFrozenRows(1);
  h.getRange(1, 1, 1, DESP_COLS.length).setBackground(MARRON).setFontColor('#ffffff').setFontWeight('bold').setFontFamily('Montserrat').setVerticalAlignment('middle');
  h.setRowHeight(1, 34);
  DESP_COLS.forEach((c, i) => h.setColumnWidth(i + 1, c[1]));
  h.getRange(2, 1, filas - 1, DESP_COLS.length).setFontFamily('Poppins').setFontSize(10);
  h.getRange(2, 5, filas - 1, 3).setHorizontalAlignment('center');
  const lista = v => SpreadsheetApp.newDataValidation().requireValueInList(v, true).setAllowInvalid(false).build();
  h.getRange(2, 1, filas - 1, 1).setDataValidation(lista(MODELOS_CAMA));
  h.getRange(2, 2, filas - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Todos'].concat(TAMANOS_CAMA), true).setAllowInvalid(false).build());
  h.getRange(2, 5, filas - 1, 3).setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThan(0).setAllowInvalid(false).setHelpText('Un número, por ejemplo 45').build());
  h.getRange(1, 10).setValue('Cómo se carga').setFontWeight('bold').setFontFamily('Montserrat').setFontColor(MARRON);
  h.getRange(2, 10, 5, 1).setValues([
    ['Una fila por cada tipo de pieza de la cama.'],
    ['Tamaño "Todos" = la pieza es igual en todos los tamaños de ese modelo.'],
    ['Puesto = quién la prepara (Tapas, Laterales, Cajones, Base…). Cada empleado ve solo lo de su puesto.'],
    ['Cantidad = piezas para UNA cama. La app multiplica sola.'],
    ['Medidas en centímetros.']
  ]).setFontFamily('Poppins').setFontSize(9).setFontColor(MARRON_CLARO);
  h.setColumnWidth(9, 30); h.setColumnWidth(10, 420);
  SpreadsheetApp.getActive().setActiveSheet(h);
}

const norm_ = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

function leerDespiece_() {
  const h = SpreadsheetApp.getActive().getSheetByName(H_DESPIECE);
  if (!h || h.getLastRow() < 2) return [];
  return h.getRange(2, 1, h.getLastRow() - 1, DESP_COLS.length).getValues()
    .filter(r => r[0] && r[2] && r[3] && Number(r[4]) > 0)
    .map(r => ({
      modelo: String(r[0]).trim(), tam: /^todos$/i.test(String(r[1]).trim()) ? '' : String(r[1] || '').trim(),
      puesto: String(r[2]).trim(), pieza: String(r[3]).trim(), cant: Number(r[4]),
      largo: Number(r[5]) || 0, ancho: Number(r[6]) || 0, nota: String(r[7] || '').trim()
    }));
}

// ---------- Avance por puesto ----------
function hojaAvance_() {
  const ss = SpreadsheetApp.getActive();
  let h = ss.getSheetByName(H_AVANCE);
  if (!h) { h = ss.insertSheet(H_AVANCE); h.getRange(1, 1, 1, 3).setValues([['Código interno', 'Puesto', 'Listo el']]); h.hideSheet(); }
  return h;
}
function leerAvance_(uids) {
  const h = hojaAvance_(), n = h.getLastRow() - 1, out = {};
  if (n < 1) return out;
  h.getRange(2, 1, n, 2).getValues().forEach(r => {
    const u = String(r[0]); if (!uids[u]) return;
    (out[u] = out[u] || []).push(String(r[1]));
  });
  return out;
}
function marcarPuesto_(uid, puesto, hecho) {
  const h = hojaAvance_(), n = h.getLastRow() - 1;
  const filas = n > 0 ? h.getRange(2, 1, n, 2).getValues() : [];
  const i = filas.findIndex(r => String(r[0]) === String(uid) && norm_(r[1]) === norm_(puesto));
  if (hecho && i < 0) h.appendRow([String(uid), puesto, new Date()]);
  if (!hecho && i >= 0) h.deleteRow(i + 2);
}

// Lo que ve el taller: solo datos para armar. Las notas van sin el bloque de Mercado Libre (chat del comprador).
function camasTaller_() {
  return leerPedidos_().filter(p => p.estado !== 'entregada').map(p => ({
    uid: p.uid, num: p.num, modelo: p.modelo, tam: p.tam, color: p.color, cierre: p.cierre,
    fecha: p.fecha, estado: p.estado,
    nota: String(p.nota || '').replace(/\[ML\][\s\S]*?\[\/ML\]/, '').replace(/\s+/g, ' ').trim()
  }));
}

function respuestaTaller_() {
  const camas = camasTaller_(), uids = {};
  camas.forEach(c => uids[c.uid] = true);
  return json_({ ok: true, camas: camas, despiece: leerDespiece_(), avance: leerAvance_(uids) });
}

function taller_(req) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    migrar_();
    switch (req.accion) {
      case 'listar': return respuestaTaller_();
      case 'estado': {
        if (['pedido', 'armado', 'lista'].indexOf(req.estado) === -1) return json_({ ok: false, error: 'Estado no válido' });
        const h = hoja_(H_PEDIDOS), n = h.getLastRow() - 1;
        const filas = n > 0 ? h.getRange(2, 1, n, COLS.length).getValues() : [];
        const i = filas.findIndex(r => String(r[C.uid]) === String(req.uid));
        if (i < 0) return json_({ ok: false, error: 'No encontré esa cama' });
        if (filas[i][C.estado] === ESTADOS.entregada) return json_({ ok: false, error: 'Esa cama ya se entregó' });
        h.getRange(i + 2, C.estado + 1).setValue(ESTADOS[req.estado]);
        return respuestaTaller_();
      }
      case 'puesto': {
        const puesto = String(req.puesto || '').trim();
        if (!puesto || puesto.length > 60) return json_({ ok: false, error: 'Puesto no válido' });
        const p = leerPedidos_().find(x => x.uid === String(req.uid));
        if (!p) return json_({ ok: false, error: 'No encontré esa cama' });
        if (p.estado === 'entregada') return json_({ ok: false, error: 'Esa cama ya se entregó' });
        marcarPuesto_(p.uid, puesto, !!req.hecho);
        // Si arrancaron a preparar piezas, la cama pasa a "En armado" (Pedro lo ve en su app)
        if (req.hecho && p.estado === 'pedido') {
          const h = hoja_(H_PEDIDOS), n = h.getLastRow() - 1;
          const ids = h.getRange(2, C.uid + 1, n, 1).getValues();
          const i = ids.findIndex(r => String(r[0]) === p.uid);
          if (i >= 0) h.getRange(i + 2, C.estado + 1).setValue(ESTADOS.armado);
        }
        return respuestaTaller_();
      }
      default: return json_({ ok: false, error: 'Acción desconocida' });
    }
  } finally { lock.releaseLock(); }
}
