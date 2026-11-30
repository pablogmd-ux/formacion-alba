/**
 * Formación Alba · puente entre las apps y la hoja "Formación Alba · Rendimiento".
 *
 * Instalación (una vez):
 *  1. Abre la hoja > Extensiones > Apps Script. Borra lo que haya y pega este archivo.
 *  2. Guardar. Implementar > Nueva implementación > tipo "Aplicación web".
 *     Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario.
 *  3. Autoriza los permisos y copia la URL que acaba en /exec.
 *  4. Pégala en progreso.js (constante ENDPOINT) y sube el archivo a GitHub.
 *
 * POST  -> añade las respuestas de Alba a la pestaña "Respuestas" (sin duplicar).
 * GET ?plan=1 -> devuelve el plan de repaso de la pestaña "Plan" para el panel.
 */
const HOJA_RESP = 'Respuestas';
const HOJA_PLAN = 'Plan';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const datos = JSON.parse(e.postData.contents);
    const items = (datos.items || []).slice(0, 500);
    if (!items.length) return json_({ ok: true, n: 0 });

    const hoja = SpreadsheetApp.getActive().getSheetByName(HOJA_RESP);
    const ult = hoja.getLastRow();
    const desde = Math.max(2, ult - 3000);
    const vistos = new Set(ult >= 2 ? hoja.getRange(desde, 1, ult - desde + 1, 1).getValues().map(r => String(r[0])) : []);

    const filas = items
      .filter(x => x && x.id && !vistos.has(String(x.id)))
      .map(x => [
        String(x.id), new Date(x.fecha), String(datos.dispositivo || '').slice(0, 20),
        txt_(x.app, 30), txt_(x.area, 20), txt_(x.tema, 80), x.ok ? 1 : 0, txt_(x.detalle, 160)
      ]);
    if (filas.length) hoja.getRange(hoja.getLastRow() + 1, 1, filas.length, 8).setValues(filas);
    return json_({ ok: true, n: filas.length });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const hoja = SpreadsheetApp.getActive().getSheetByName(HOJA_PLAN);
  const v = hoja.getDataRange().getValues();
  const mensaje = String((v[0] || [])[1] || '');
  const actualizado = (v[1] || [])[1] || '';
  const items = v.slice(3)
    .filter(r => r[2] && String(r[5]).toLowerCase() !== 'no')
    .sort((a, b) => (Number(a[0]) || 99) - (Number(b[0]) || 99))
    .slice(0, 6)
    .map(r => ({ area: String(r[1]), tema: String(r[2]), motivo: String(r[3]), app: String(r[4]) }));
  return json_({ mensaje, actualizado: String(actualizado), items });
}

function txt_(s, n) { return String(s == null ? '' : s).replace(/^[=+\-@]/, "'$&").slice(0, n); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
