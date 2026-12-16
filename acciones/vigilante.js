/* Vigilante del control Cosemar: lo corre GitHub Actions cada hora (.github/workflows/actualizar-app.yml).
   1) Lee Gmail (acciones/gmail.js)  2) regenera datos y la app (datos/operacion.js, datos/construir_app.js)
   3) calcula las alertas de la app (acciones/alertas.js)  4) envía UN correo solo si hay novedades o alertas que no se habían avisado.
   Secretos: GMAIL_USUARIO, GMAIL_CLAVE_APP (lectura IMAP y envío SMTP), AVISOS_PARA, AVISOS_CC (opcional).
   Prueba sin enviar: VIGILANTE_CORREO_PRUEBA=<archivo> escribe el correo ahí en vez de mandarlo. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '..'), AVISADOS = path.join(RAIZ, 'datos/auto/avisados.json');
const APP = 'https://edgarortegariquelme.github.io/tablero-cosemar-recoleccion/';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function construir() { for (const f of ['datos/operacion.js', 'datos/construir_app.js']) execFileSync(process.execPath, [path.join(RAIZ, f)], { stdio: 'inherit', cwd: RAIZ }); }

function correoHTML(novedades, nuevas, abiertas) {
  const nom = { rec: 'Recolección', df: 'Disposición final' }, col = { alta: '#b3261e', media: '#9a6700', info: '#2f6db3' };
  let h = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1f2328;max-width:680px">';
  if (novedades.length) h += '<h3 style="margin:0 0 8px">Novedades en Gmail y Drive</h3><ul>' + novedades.map(n => '<li><b>' + esc(n.tipo) + ':</b> ' + esc(n.texto) + (n.enlace ? ' · <a href="' + esc(n.enlace) + '">abrir</a>' : '') + '</li>').join('') + '</ul>';
  if (nuevas.length) h += '<h3 style="margin:16px 0 8px">Alertas nuevas</h3><ul>' + nuevas.map(a => '<li><span style="color:' + col[a.nivel] + ';font-weight:bold">' + (a.nivel === 'alta' ? 'Urgente' : a.nivel === 'media' ? 'Atento' : 'Próximo') + '</span> · ' + nom[a.contrato] + ': ' + esc(a.texto) + '</li>').join('') + '</ul>';
  h += '<p style="color:#59636e">Alertas abiertas en total: ' + abiertas + '. Detalle, pagos, multas, flota y personal en la app: <a href="' + APP + '">' + APP + '</a></p>';
  return h + '<p style="color:#59636e;font-size:12px">Aviso automático del control contractual Cosemar (DMAO). Solo llega cuando hay algo nuevo.</p></div>';
}

async function enviar(asunto, html, ccExtra, soloYo) {   // soloYo: sin AVISOS_CC ni copias (borradores para visado)
  const E = process.env, ccTodos = soloYo ? '' : [E.AVISOS_CC, ccExtra].filter(Boolean).join(',');
  if (E.VIGILANTE_CORREO_PRUEBA) { fs.writeFileSync(E.VIGILANTE_CORREO_PRUEBA, JSON.stringify({ para: E.AVISOS_PARA, cc: ccTodos, asunto, html }, null, 1)); return 'prueba'; }
  if (E.GMAIL_PUENTE_URL) {   // el puente de Apps Script envía desde tu Gmail a ti mismo, con copia @maho.cl
    const r = await fetch(require('./gmail').puenteURL(), { method: 'POST', redirect: 'follow', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ asunto, html, cc: ccTodos }) });
    const j = await r.json().catch(() => ({})); if (!j.enviado) throw new Error('El puente no envió el correo: ' + (j.error || r.status));
    return 'puente';
  }
  if (!E.GMAIL_USUARIO || !E.GMAIL_CLAVE_APP || !E.AVISOS_PARA) return null;
  const t = require('nodemailer').createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: E.GMAIL_USUARIO, pass: E.GMAIL_CLAVE_APP } });
  const r = await t.sendMail({ from: '"Control Cosemar" <' + E.GMAIL_USUARIO + '>', to: E.AVISOS_PARA, cc: ccTodos || undefined, subject: asunto, html });
  return r.messageId;
}

(async () => {
  const informe = {};
  // Vigía: si la corrida anterior fue hace más de 6 horas, la sincronización estuvo detenida; se informa en el correo.
  let pausa = null;
  try { const prev = JSON.parse(fs.readFileSync(path.join(RAIZ, 'datos/auto/ultima_corrida.json'), 'utf8')); const h = (Date.now() - new Date(prev.corrida)) / 36e5; if (h > 6) pausa = { horas: Math.round(h), desde: prev.corrida }; } catch (e) {}
  try { informe.gmail = await require('./gmail').ingestar(); }
  catch (e) { informe.gmail = { error: e.message, novedades: [] }; console.error('Gmail:', e.message); }   // si Gmail falla, la app igual se reconstruye
  try { informe.drive = await require('./drive').ingestarDrive(); }
  catch (e) { informe.drive = { error: e.message, novedades: [] }; console.error('Drive:', e.message); }
  construir();
  // Guardar la marca definitiva después del envío y volver a generar las vistas.
  const { alertas, clave } = require('./alertas'), hoyCL = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
  const todas = alertas().concat(require('./drive').avisosPlazos(hoyCL));
  let av = {}; try { av = JSON.parse(fs.readFileSync(AVISADOS, 'utf8')); } catch (e) {}
  const nuevas = todas.filter(a => !av[clave(a)]), novedades = (pausa ? [{ tipo: 'Sistema', texto: 'La sincronización estuvo detenida ' + pausa.horas + ' horas (última corrida anterior: ' + new Date(pausa.desde).toLocaleString('es-CL', { timeZone: 'America/Santiago' }) + '). Se reanudó la ejecución. Compruebe el estado de cada fuente.' }] : []).concat(informe.gmail.novedades || [], informe.drive.novedades || []);
  informe.alertas = { total: todas.length, nuevas: nuevas.length }; informe.novedades = novedades.length;
  if (nuevas.length || novedades.length) {
    const asunto = 'Cosemar · ' + [novedades.length && novedades.length + (novedades.length === 1 ? ' novedad' : ' novedades'), nuevas.length && nuevas.length + (nuevas.length === 1 ? ' alerta nueva' : ' alertas nuevas')].filter(Boolean).join(' y ');
    let id = null; try { id = await enviar(asunto, correoHTML(novedades, nuevas, todas.length)); } catch (e) { informe.errorCorreo = e.message; console.error('Correo:', e.message); }
    informe.correo = id ? 'enviado: ' + asunto : informe.errorCorreo ? 'error: ' + informe.errorCorreo : 'no enviado: falta el secreto GMAIL_PUENTE_URL';
    if (id) { const hoy = new Date().toISOString().slice(0, 10); nuevas.forEach(a => { av[clave(a)] = hoy; }); }
  } else informe.correo = 'sin novedades: no se envía nada';
  // Recordatorio semanal de cierre de manifolds a la ITS (acciones/recordatorio_its.js).
  try {
    const REC = require('./recordatorio_its'), F = path.join(RAIZ, 'datos/auto/recordatorios_its.json');
    let env = {}; try { env = JSON.parse(fs.readFileSync(F, 'utf8')); } catch (e) {}
    const mfs = JSON.parse(fs.readFileSync(path.join(RAIZ, 'docs/data/manifolds.json'), 'utf8')).rows;
    const sel = REC.seleccionar(mfs, env, new Date());
    if (sel.enviar) {
      const id = await enviar(REC.ASUNTO, REC.correo(sel.items, sel.hoy, APP), REC.ITS);
      if (id) { sel.items.forEach(m => { env[m.id] = sel.hoy; }); informe.recordatorioITS = 'enviado: ' + sel.items.map(m => m.id).join(', '); }
      else informe.recordatorioITS = 'no enviado: falta el secreto GMAIL_PUENTE_URL';
    } else informe.recordatorioITS = sel.motivo;
    // Se olvidan los manifolds ya cerrados, para recordar de nuevo si alguno se reabre.
    const abiertos = new Set(mfs.filter(m => m.estado === 'Abierto').map(m => m.id)); Object.keys(env).forEach(k => { if (!abiertos.has(k)) delete env[k]; });
    fs.writeFileSync(F, JSON.stringify(env, null, 1) + '\n');
  } catch (e) { informe.recordatorioITS = 'error: ' + e.message; console.error('Recordatorio ITS:', e.message); }
  // Paso siguiente de cada proceso sancionatorio, redactado en borrador, solo a tu correo para visado (acciones/siguiente_sancion.js).
  // Una vez por etapa nueva. Nada va a Cosemar ni a otras unidades, y los borradores no se guardan en el repositorio (es público).
  try {
    const SIG = require('./siguiente_sancion'), F = path.join(RAIZ, 'datos/auto/siguientes_san.json');
    let env = {}; try { env = JSON.parse(fs.readFileSync(F, 'utf8')); } catch (e) {}
    const props = SIG.proponer(SIG.libro(), hoyCL), sel = SIG.seleccionar(props, env, new Date()), hechos = [];
    for (const p of sel.enviar) {
      const id = await enviar('Cosemar · paso siguiente ' + p.id + ' · ' + p.accion.split(':')[0] + ' · borrador para tu visado', SIG.correo(p, APP), null, true);
      if (!id) { informe.pasoSiguiente = 'no enviado: falta el secreto GMAIL_PUENTE_URL'; break; }
      env[p.clave] = sel.hoy; hechos.push(p.id + ' ' + p.etapa);
    }
    if (!informe.pasoSiguiente) informe.pasoSiguiente = hechos.length ? 'enviado: ' + hechos.join(', ') : sel.motivo;
    // Se olvidan las etapas que ya no están vigentes (el proceso avanzó o cerró).
    const vivas = new Set(props.map(p => p.clave).filter(Boolean)); Object.keys(env).forEach(k => { if (!vivas.has(k)) delete env[k]; });
    fs.mkdirSync(path.dirname(F), { recursive: true }); fs.writeFileSync(F, JSON.stringify(env, null, 1) + '\n');
  } catch (e) { informe.pasoSiguiente = 'error: ' + e.message; console.error('Paso siguiente:', e.message); }
  // Se olvidan las alertas que ya no están, para avisar de nuevo si reaparecen.
  const vivas = new Set(todas.map(clave)); Object.keys(av).forEach(k => { if (!vivas.has(k)) delete av[k]; });
  fs.mkdirSync(path.dirname(AVISADOS), { recursive: true }); fs.writeFileSync(AVISADOS, JSON.stringify(av, null, 1) + '\n');
  // Registro de la corrida (sin contenido de correos) para revisar desde el repositorio que todo anduvo.
  const reg = { corrida: new Date().toISOString(), gmail: informe.gmail.error ? 'error: ' + informe.gmail.error : informe.gmail.omitido ? 'omitido: ' + informe.gmail.omitido : 'ok: ' + informe.gmail.mensajes + ' mensajes leídos' + (informe.gmail.aviso ? ' · ATENCIÓN: ' + informe.gmail.aviso : ''),
    drive: informe.drive.error ? 'error: ' + informe.drive.error : informe.drive.omitido ? 'omitido: ' + informe.drive.omitido : 'ok: ' + JSON.stringify(informe.drive.resumen),
    novedades: informe.novedades, alertas: informe.alertas, correo: informe.correo, recordatorioITS: informe.recordatorioITS, pasoSiguiente: informe.pasoSiguiente };
  fs.writeFileSync(path.join(RAIZ, 'datos/auto/ultima_corrida.json'), JSON.stringify(reg, null, 1) + '\n');
  execFileSync(process.execPath, [path.join(RAIZ, 'datos/construir_app.js')], { stdio: 'inherit', cwd: RAIZ });
  console.log(JSON.stringify(informe, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
