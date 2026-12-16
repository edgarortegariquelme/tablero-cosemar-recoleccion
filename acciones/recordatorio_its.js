/* Recordatorio de cierre de manifolds a la ITS del contrato de recolección (regla pedida por el encargado el 16-12-2026).
   Todo manifold de recolección que siga abierto y tenga el plazo vencido o 5 días o más desde su anotación se incluye en UN correo
   consolidado a la ITS, en días hábiles entre 08:00 y 18:00 (hora de Chile), y se repite cada 7 días por manifold mientras siga abierto.
   La ITS responde en el mismo correo «MF-2026-X6168: cerrado» o «pág. 28: se da por cerrado» y el lector de Gmail
   (acciones/gmail.js · cierresDeRecordatorio) cierra esos manifolds solo.
   El correo sale por el puente de Apps Script desde el Gmail del encargado, con copia a la ITS (@maho.cl). */
const ITS = 'hgomez@maho.cl';
const ASUNTO = 'Manifolds abiertos · confirmación de cierre · Contrato ID 3447-86-LR23';
const ES_RECORDATORIO = /confirmaci[oó]n de cierre/i;
const DIAS_MINIMOS = 5, CADA_DIAS = 7;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fCL = s => s ? s.slice(8, 10) + '-' + s.slice(5, 7) + '-' + s.slice(0, 4) : '—';
const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

// Manifolds del contrato de recolección que corresponden a la ITS (fuera: disposición final y gestiones internas).
function deRecoleccion(m) {
  return m.estado === 'Abierto' && m.tipo !== 'Gestión interna' && !/DF|disposici[oó]n final/i.test(String(m.pagina) + ' ' + m.motivo);
}
/* manifolds: filas de docs/data/manifolds.json; enviados: { id: 'AAAA-MM-DD' }; ahora: Date.
   → { enviar: bool, motivo, items: [manifolds a recordar] } */
function seleccionar(manifolds, enviados, ahora) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false, weekday: 'short' });
  const p = Object.fromEntries(f.formatToParts(ahora).map(x => [x.type, x.value]));
  const hoy = p.year + '-' + p.month + '-' + p.day, hora = +p.hour % 24;
  if (!require('../motor/motor').esHabil(hoy) || /Sat|Sun/.test(p.weekday) || hora < 8 || hora >= 18) return { enviar: false, motivo: 'fuera de horario hábil', items: [], hoy };
  const items = (manifolds || []).filter(deRecoleccion).filter(m => (m.vence && m.vence < hoy) || dias(m.fecha, hoy) >= DIAS_MINIMOS)
    .filter(m => !enviados[m.id] || dias(enviados[m.id], hoy) >= CADA_DIAS);
  return { enviar: items.length > 0, motivo: items.length ? items.length + ' manifold(s)' : 'sin manifolds por recordar', items, hoy };
}
function correo(items, hoy, app) {
  let h = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1f2328;max-width:760px">';
  h += '<p>Hernán:</p><p>Junto con saludar, te pido confirmar si los siguientes manifolds del contrato de recolección (P.P. 060/2023, ID 3447-86-LR23) se pueden dar por cerrados. Siguen abiertos en el control del contrato al ' + fCL(hoy) + '.</p>';
  h += '<table style="border-collapse:collapse;width:100%"><tr>' + ['Manifold', 'Fecha', 'Motivo', 'Plazo', 'Último estado registrado'].map(t => '<th style="border:1px solid #ccc;padding:4px 6px;background:#f2f2f2;text-align:left">' + t + '</th>').join('') + '</tr>';
  items.forEach(m => {
    const plazo = m.vence ? (m.vence < hoy ? 'Vencido el ' + fCL(m.vence) : 'Vence el ' + fCL(m.vence)) : 'Sin plazo registrado';
    const ref = esc(m.id) + (m.pagina && m.pagina !== '?' ? ' (pág. ' + esc(m.pagina) + ')' : '');
    h += '<tr>' + [m.respaldo && /^https:\/\//.test(m.respaldo) ? '<a href="' + esc(m.respaldo) + '">' + ref + '</a>' : ref, fCL(m.fecha), esc(m.motivo), plazo, esc(String(m.nota || '').replace(/^Ingresado automáticamente desde Gmail \([^)]*\)\.\s*/, '').slice(0, 180))]
      .map(t => '<td style="border:1px solid #ccc;padding:4px 6px;vertical-align:top">' + t + '</td>').join('') + '</tr>';
  });
  h += '</table><p>Para dejarlo registrado, responde a este correo con una línea por manifold, por ejemplo:<br><b>' + esc(items[0].id) + ': cerrado</b><br>o, si sigue abierto, <b>' + esc(items[0].id) + ': abierto, falta …</b></p>';
  h += '<p>Gracias.</p><p style="color:#59636e;font-size:12px">Recordatorio automático del control del contrato Cosemar (DMAO). Se repite cada 7 días mientras el manifold siga abierto. Control: <a href="' + esc(app) + '">' + esc(app) + '</a></p></div>';
  return h;
}
/* Respuesta de la ITS al recordatorio: una línea por manifold. → [{ id?, pagina?, cerrado: bool, texto }] */
function cierresDeRecordatorio(texto) {
  const out = [];
  String(texto || '').split(/\n/).forEach(l => {
    const ref = l.trim().match(/^(MF-\d{4}-[0-9A-Za-z]+|p[áa]g(?:ina)?\.?\s*\d{1,3})\s*:\s*(.+)$/i);
    if (!ref) return;
    const id = /^MF-/i.test(ref[1]) ? ref[1] : null, pag = id ? null : ref[1].match(/\d+/)[0];
    if (!id && !pag) return;
    const cerrado = /^(?:cerrad[oa]|se da por cerrad[oa]|se cierra|subsanad[oa]|atendid[oa])\.?$/i.test(ref[2]);
    out.push({ id: id || null, pagina: pag || null, cerrado, texto: l.trim().slice(0, 200) });
  });
  return out.filter(x => out.filter(y => x.id ? x.id === y.id : x.pagina === y.pagina).length === 1);
}
module.exports = { ITS, ASUNTO, ES_RECORDATORIO, seleccionar, correo, cierresDeRecordatorio, deRecoleccion };
