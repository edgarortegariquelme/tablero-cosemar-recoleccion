/**
 * Puente Gmail ↔ Control Cosemar (Google Apps Script, corre en tu propia cuenta de Google; no usa contraseñas).
 * - GET  ?k=CLAVE&desde=AAAA-MM-DD  → devuelve en JSON los correos del contrato desde esa fecha (con los adjuntos de RT y manifolds).
 * - POST ?k=CLAVE  {asunto, html, cc} → envía el aviso desde tu Gmail A TI MISMO (cc solo a direcciones @maho.cl).
 * Instalación (una vez): pegar este código en script.google.com → Implementar → Nueva implementación → Aplicación web
 * (Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario) → autorizar → ejecutar «enlace» y guardar en el secreto
 * GMAIL_PUENTE_URL de GitHub la URL de la aplicación web (termina en /exec) seguida de ?k=CLAVE. Quien no tenga la clave del enlace no obtiene nada.
 */
var BUSQUEDA = '(from:grupoebi.cl OR to:grupoebi.cl OR cc:grupoebi.cl OR from:hgomez@maho.cl OR subject:cosemar OR "3447-86-LR23" OR "3447-187-LR24" OR subject:manifold)';
var CON_ADJUNTOS = /revisi[oó]n\s+t[eé]cnica|manifold/i;
// Versión del puente: el vigilante avisa si el script desplegado en Google es anterior a la del repositorio.
// 2 (30-11-2026): descarta borradores (isDraft) e informa su versión.
var VERSION_PUENTE = 2;

function clave_() {
  var p = PropertiesService.getScriptProperties(), k = p.getProperty('CLAVE');
  if (!k) { k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); p.setProperty('CLAVE', k); }
  return k;
}
function salida_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function autorizado_(e) { return e && e.parameter && e.parameter.k === clave_(); }

/** Ejecuta esta función después de implementar: deja en el registro la clave que va al final del enlace para GitHub.
 *  El enlace completo es la «URL de la aplicación web» (Implementar → Gestionar implementaciones; termina en /exec) + ?k=CLAVE. */
function enlace() {
  Logger.log('Agrega esto al final de la URL de la aplicación web (la que termina en /exec):\n?k=' + clave_());
  DriveApp.getRootFolder();   // pide el permiso de Drive al ejecutarla
}

/** Cambia la clave (por ejemplo, si se compartió el enlace). El enlace anterior deja de funcionar al instante. */
function nuevaClave() {
  PropertiesService.getScriptProperties().deleteProperty('CLAVE');
  enlace();
}

function doGet(e) {
  if (!autorizado_(e)) return salida_({ error: 'no autorizado' });
  if (e.parameter.accion === 'drive') return salida_(drive_(e.parameter.desde, e.parameter.carpetas || '', e.parameter.pagina || ''));
  var desde = String(e.parameter.desde || '').match(/^\d{4}-\d{2}-\d{2}$/) ? e.parameter.desde : Utilities.formatDate(new Date(Date.now() - 2 * 864e5), 'America/Santiago', 'yyyy-MM-dd');
  var limite = new Date(desde + 'T00:00:00-04:00'), out = [];
  GmailApp.search('after:' + desde.replace(/-/g, '/') + ' ' + BUSQUEDA, 0, 100).forEach(function (t) {
    t.getMessages().forEach(function (m) {
      if (m.getDate() < limite || m.isInTrash() || m.isDraft()) return;   // los borradores no son correos enviados
      var de = m.getFrom(), mm = de.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>/), asunto = m.getSubject() || '';
      var adj = [];
      if (CON_ADJUNTOS.test(asunto) || m.getAttachments({ includeInlineImages: false }).some(function (a) { return /manifold/i.test(a.getName()); })) {
        m.getAttachments({ includeInlineImages: false }).forEach(function (a) {
          if (a.getSize() < 8e6 && /pdf|jpe?g|png/i.test(a.getName() + ' ' + a.getContentType())) adj.push({ nombre: a.getName(), tipo: a.getContentType(), b64: Utilities.base64Encode(a.getBytes()) });
        });
      }
      out.push({ id: m.getId(), hilo: t.getId(), fecha: m.getDate().toISOString(), de: { nombre: mm ? mm[1].trim() : '', correo: (mm ? mm[2] : de).trim().toLowerCase() }, para: ((m.getTo() || '') + ',' + (m.getCc() || '')).toLowerCase(),
        asunto: asunto, texto: (m.getPlainBody() || '').slice(0, 6000), adjuntos: adj });
    });
  });
  return salida_({ version: VERSION_PUENTE, desde: desde, mensajes: out });
}

/** Archivos modificados desde una fecha dentro de las carpetas del expediente (incluidas subcarpetas), con su ruta. */
function drive_(desde, carpetas, pagina) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(desde || ''))) desde = Utilities.formatDate(new Date(Date.now() - 2 * 864e5), 'America/Santiago', 'yyyy-MM-dd');
  var raices = {}; String(carpetas).split(',').forEach(function (id) { if (id) raices[id] = true; });
  var it, cachePaginas = CacheService.getScriptCache();
  if (pagina) {
    var guardado = /^[a-f0-9-]{36}$/i.test(pagina) && cachePaginas.get('drive:' + pagina);
    if (!guardado) return { error: 'Página caducada. Reintentar la lectura completa.' };
    var cursor = JSON.parse(guardado);
    if (cursor.desde !== desde || cursor.carpetas !== carpetas) return { error: 'La consulta de Drive cambió.' };
    it = DriveApp.continueFileIterator(cursor.token);
  } else {
    it = DriveApp.searchFiles("modifiedDate > '" + desde + "T00:00:00' and trashed = false and mimeType != 'application/vnd.google-apps.folder'");
  }
  var out = [], cache = {}, n = 0;
  while (it.hasNext() && n < 400) {
    var f = it.next(); n++;
    var padres = f.getParents(); if (!padres.hasNext()) continue;
    var r = ruta_(padres.next(), raices, cache, 0);
    if (r) out.push({ id: f.getId(), nombre: f.getName(), modificado: f.getLastUpdated().toISOString(), enlace: f.getUrl(), raiz: r.raiz, ruta: r.ruta });
  }
  var siguiente = '';
  if (it.hasNext()) {
    siguiente = Utilities.getUuid();
    cachePaginas.put('drive:' + siguiente, JSON.stringify({ desde: desde, carpetas: carpetas, token: it.getContinuationToken() }), 600);
  }
  return { desde: desde, revisados: n, archivos: out, siguiente: siguiente };
}
function ruta_(carpeta, raices, cache, prof) {
  var id = carpeta.getId();
  if (cache.hasOwnProperty(id)) return cache[id];
  var res = null;
  if (raices[id]) res = { raiz: id, ruta: carpeta.getName() };
  else if (prof < 8) { var ps = carpeta.getParents(); if (ps.hasNext()) { var arriba = ruta_(ps.next(), raices, cache, prof + 1); if (arriba) res = { raiz: arriba.raiz, ruta: arriba.ruta + '/' + carpeta.getName() }; } }
  cache[id] = res; return res;
}

function doPost(e) {
  if (!autorizado_(e)) return salida_({ error: 'no autorizado' });
  var d = JSON.parse(e.postData.contents || '{}'), yo = Session.getEffectiveUser().getEmail();
  var cc = String(d.cc || '').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return /^[^@\s]+@maho\.cl$/i.test(x); }).join(',');
  GmailApp.sendEmail(yo, String(d.asunto || 'Control Cosemar').slice(0, 200), 'Abre este correo en formato HTML.', { htmlBody: String(d.html || ''), cc: cc || undefined, name: 'Control Cosemar' });
  return salida_({ enviado: true, cc: cc });
}
