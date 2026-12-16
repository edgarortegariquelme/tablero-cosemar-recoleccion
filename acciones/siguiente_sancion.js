/* Paso siguiente de cada proceso sancionatorio · Cosemar Recolección (P.P. 060/2023 · ID 3447-86-LR23)
   Para cada proceso abierto lee su último hito acreditado (motor.derivarSanciones), decide la etapa que sigue según el
   Título XXXII–XXXIV de las Bases (BA 144–145, 172, 176–190) y redacta en BORRADOR los documentos de esa etapa, para que
   la Unidad Técnica los vise antes de avanzar. Nada se envía a Cosemar ni a otras unidades desde aquí: el vigilante manda
   los borradores solo al correo del encargado. Los borradores NO se guardan en el repositorio (es público).

   Regla de oro (lección del proceso 7): el decreto del BA 178 solo se propone si los cargos (infracción, hechos y monto,
   BA 176) se notificaron y vencieron los 5 días hábiles de descargos (BA 177). Un manifold o correo con plazo para
   regularizar es la NOTIFICACIÓN del BA 144, no la notificación de cargos.

   Uso: node acciones/siguiente_sancion.js [AAAA-MM-DD] [carpetaSalida]   → imprime las propuestas y, con carpeta, escribe los HTML */
const fs = require('fs'), path = require('path');
const M = require('../tablero/draft/motor.js');
const GS = require('./generar_sancion');

const fCL = s => s ? s.slice(8, 10) + '-' + s.slice(5, 7) + '-' + s.slice(0, 4) : '__-__-____';
const fLarga = s => { const m = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']; return (+s.slice(8, 10)) + ' de ' + m[+s.slice(5, 7) - 1] + ' de ' + s.slice(0, 4); };
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const num = n => Number(n).toLocaleString('es-CL');
const pesos = n => '$' + Math.round(n).toLocaleString('es-CL');
const UTM = { valor: 72802, mes: 'diciembre de 2026', fuente: 'SII, www.sii.cl/valores_y_fechas/utm/utm2026.htm (verificado el 16-12-2026)' };
const CONTRATO = '«Servicio de Recolección, Transporte y Disposición Final de Residuos Sólidos Domiciliarios y Asimilables de la Comuna de Alto Hospicio» (P.P. N° 060/2023, ID 3447-86-LR23), adjudicado a COSEMAR SpA, RUT 96.827.370-1';
const DIRECTORA = ['ANDREA LEÓN VÁSQUEZ', 'DIRECTORA DE MEDIO AMBIENTE, ASEO Y ORNATO', 'MUNICIPALIDAD DE ALTO HOSPICIO'];
const SECMUN = ['JOSÉ VALENZUELA DIAZ', 'SECRETARIO MUNICIPAL', 'MUNICIPALIDAD DE ALTO HOSPICIO'];
const DAF = ['PATRICIO GALLARDO MARTINEZ', 'DIRECTOR DE ADMINISTRACIÓN Y FINANZAS', 'MUNICIPALIDAD DE ALTO HOSPICIO'];
const EMPRESA = ['JESÚS MARÍA CHINCHAYÁN ALFARO', 'JEFE DE PROYECTO RECOLECCIÓN ALTO HOSPICIO', 'COSEMAR SpA'];

// Casos con cálculo completo en generar_sancion.js, por proceso.
const CASO_DE = {}; Object.keys(GS.CASOS).forEach(k => { const c = GS.CASOS[k]; if (c.ps) CASO_DE[c.ps] = k; });

// ---------- Etapa siguiente ----------
const CERRADO = new Set(['cierre_sin_multa', 'cobro_efectivo']);
function plantillaDe(s) {
  const h = s.ultimo && s.ultimo.hito, venc = s.plazo && s.plazo.estado === 'vencido';
  if (!h || CERRADO.has(h)) return null;
  switch (h) {
    case 'manifold': return { p: 'comunicar', espera: false };
    case 'requerimiento': return venc ? { p: 'inicio' } : { p: null, espera: true };
    case 'comunicacion_empresa': if (!venc) return { p: null, espera: true }; return s.cargosNotificados ? { p: 'memo178' } : { p: 'inicio' };
    case 'informe_tecnico': case 'revision_edgar': case 'ratificacion':
      return M.H_SAN[h] && s.eventos.some(e => e.hito === 'respuesta_empresa') ? { p: 'memo179' } : { p: 'oficio' };
    case 'oficio_cargos': return venc ? { p: 'memo178' } : { p: null, espera: true };
    case 'sin_descargos': return { p: 'memo178' };
    case 'respuesta_empresa': return s.cargosNotificados ? { p: 'resolucion179' } : { p: 'decision' };
    case 'informe_evaluacion': return { p: 'decision' };
    case 'memo_secmun': case 'visado_alcaldia': case 'remision_secmun': case 'borrador_decreto': case 'revision_control': return { p: null, espera: true, quien: 'Secretaría Municipal' };
    case 'decreto_multa': return { p: 'publicacion' };
    case 'publicacion_mp': case 'notificacion': return venc ? { p: 'firmeza' } : { p: null, espera: true };
    case 'reposicion_recibida': case 'analisis_reposicion': return { p: 'reposicion' };
    case 'memo_reposicion': case 'visado_juridico': case 'visado_alcaldia_rep': return { p: null, espera: true, quien: 'Jurídico / Alcaldía' };
    case 'decreto_final': case 'rectificacion_decreto': case 'comunicacion_final': case 'sin_reposicion': case 'decreto_firme':
      // Si ya hay una derivación a cobro citada (aunque falte acreditarla), no se redacta otra: se pide verificarla.
      return s.eventos.some(e => e.hito === 'derivacion_cobro') ? { p: 'verificar_cobro' } : { p: 'cobro' };
    case 'derivacion_cobro': return { p: 'verificar_cobro' };
  }
  return null;
}

const ACCION = {
  comunicar: ['Comunicar el manifold a Cosemar por correo (BA 147) para que corra su plazo', 'BA 144 y 147'],
  inicio: ['Iniciar el procedimiento: ratificación en el Libro de Servicio (BA 145), informe técnico fundado (BA 172) y oficio de cargos (BA 176)', 'BA 145, 172, 176 y 177'],
  oficio: ['Notificar los cargos: ratificación (BA 145) y oficio con infracción, hechos y monto, por Libro de Servicio, correo y Mercado Público (BA 176, 180 y 182)', 'BA 145, 176, 177, 180 y 182'],
  memo178: ['Plazo de descargos vencido sin descargos: constancia y memo a Secretaría Municipal que solicita el decreto que aplica la multa', 'BA 177 y 178'],
  resolucion179: ['Resolver los descargos dentro de 20 días hábiles: informe técnico que los acoge o rechaza (total o parcialmente) y memo para el decreto', 'BA 179'],
  memo179: ['Con el informe que resuelve los descargos: memo a Secretaría Municipal para el decreto (BA 179)', 'BA 179'],
  decision: ['Decidir con la respuesta de la empresa: cierre respaldado sin multa, o iniciar cargos (ratificación y oficio, BA 145 y 176)', 'BA 143–145, 167 y 176'],
  publicacion: ['Verificar la publicación del decreto en la ficha del contrato (BA 178) y comunicarlo a Cosemar: desde ahí corren 5 días hábiles de reposición (BA 184)', 'BA 178 y 184'],
  firmeza: ['Plazo de reposición vencido sin recurso: constancia, multa firme (BA 187) e instrucción de descuento a DAF (BA 188 a)', 'BA 184, 187 y 188'],
  reposicion: ['Resolver la reposición dentro de 20 días hábiles: informe que la acoge o rechaza y memo (BA 186)', 'BA 183–186'],
  cobro: ['Multa firme: instruir a DAF el descuento en el estado de pago más próximo (BA 188 a); el descuento es requisito del memo de pago de ese mes', 'BA 187–190'],
  verificar_cobro: ['Verificar el descuento efectivo en el estado de pago y archivar el comprobante', 'BA 188 a)']
};

// ---------- Piezas de redacción ----------
const CSS = '<style>body{font-family:Arial,sans-serif;font-size:11pt;line-height:1.5}table{border-collapse:collapse;width:100%}td,th{border:1px solid #888;padding:4px 6px;vertical-align:top;font-size:10pt}th{background:#e8e8e8}.nota{background:#fff3cd;border:1px solid #e0c060;padding:6px}.der{text-align:right}.enc td{border:none;padding:1px 4px}</style>';
const aviso = '<p class="nota"><b>BORRADOR para visado de la Unidad Técnica.</b> No ha sido enviado ni firmado. Completar los campos «___» y revisar contra el expediente antes de usar.</p>';
const doc = (titulo, cuerpo) => ({ titulo, html: '<html><head><meta charset="utf-8">' + CSS + '</head><body>' + aviso + cuerpo + '</body></html>' });
const enc = (tipo, mat, a, cc) => '<p><b>' + tipo + ' N° ____/' + new Date().getFullYear() + '</b> &nbsp; <b>' + (tipo === 'ORD.' ? 'MAT.' : 'REF.') + ':</b> ' + esc(mat) + '</p><p class="der">Alto Hospicio, ' + fLarga(HOY) + '</p><table class="enc"><tr><td><b>A</b></td><td>: <b>' + a.map(esc).join('</b><br>&nbsp; <b>') + '</b></td></tr>' + (cc ? '<tr><td><b>CC</b></td><td>: ' + cc.map(esc).join('<br>&nbsp; ') + '</td></tr>' : '') + '<tr><td><b>DE</b></td><td>: <b>' + DIRECTORA.map(esc).join('</b><br>&nbsp; <b>') + '</b></td></tr></table><hr>';
const firma = (dist) => '<p>Sin otro particular, saluda atentamente,</p><br><p><b>' + DIRECTORA.map(esc).join('<br>') + '</b></p><p>ALV/eor</p><p>Distribución:<br>' + dist.map(esc).join('<br>') + '</p>';
let HOY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());

function datos(s, meta) {
  const m = (s.montos && (s.montos.decretado || s.montos.propuesto)) || null;
  const pend = (s.eventos || []).filter(e => e.hito === 'informe_tecnico' && e.monto != null).sort((a, b) => (a.fecha || '') < (b.fecha || '') ? -1 : 1).pop();
  const utm = m && m.unidad === 'UTM' ? m.valor : pend && pend.unidadMonto === 'UTM' ? pend.monto : null;
  const n = s.id.replace(/^PS0?/, '');
  return { n, titulo: (meta && meta.titulo) || s.id, utm, informe: pend, decretado: s.montos && s.montos.decretado };
}
const montoTxt = d => d.utm != null ? '<b>' + num(d.utm) + ' UTM</b> (referencial ' + pesos(d.utm * UTM.valor) + ' a la UTM de ' + UTM.mes + ', $' + num(UTM.valor) + '; el monto definitivo se convierte a la UTM de la fecha en que se cursa la multa, BA 171)' : '<b>___ UTM</b> (completar según el informe técnico fundado y el BA 169)';
const cobro500 = d => d.utm != null && d.utm > 500 ? ' Por superar 500 UTM, podrá rebajarse en los 3 estados de pago siguientes al mes en que se curse (BA 189), siempre que la empresa no tenga otra multa pendiente de cobro (BA 190): verificar con DAF.' : '';

function textoManifold(d) {
  return doc('Texto para el Libro de Servicio (ratificación y notificación de cargos)',
    '<p><b>MANIFOLD N° ____ · Fecha: __-__-____ · Contrato ID 3447-86-LR23 · COSEMAR SpA</b></p><p><b>RATIFICACIÓN (BA 145) Y NOTIFICACIÓN DE INFRACCIÓN (BA 176).</b> Se deja constancia de que el plazo otorgado en el requerimiento que origina el Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ' (' + esc(d.titulo) + ') venció sin cumplimiento acreditado. Se notifica el inicio del procedimiento de aplicación de multas por las infracciones del BA 169 indicadas en el Informe Técnico Fundado N° ' + d.n + '/' + HOY.slice(0, 4) + ' y en el Oficio N° ____, que se remiten por correo electrónico, por un total de ' + montoTxt(d) + '.</p><p>Plazo para descargos: 5 días hábiles desde la notificación (BA 177). La notificación por este libro se entiende practicada a las 24 horas (BA 180).</p><p>Firma y timbre Unidad Técnica / ITS: ____________ &nbsp; Recibe empresa (nombre, firma, fecha y hora): ____________</p>');
}
function correoCargos(d) {
  return doc('Correo de notificación a Cosemar (para enviar tú, con el oficio firmado en PDF)',
    '<p><b>Para:</b> Jefe de Proyecto Cosemar · <b>CC:</b> ITS, Unidad Técnica<br><b>Asunto:</b> Notificación Oficio N° ___/' + HOY.slice(0, 4) + ' · Inicio Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ' · Contrato ID 3447-86-LR23</p>' +
    '<p>Junto con saludar, y conforme al artículo 176 de las Bases Administrativas, se notifica a COSEMAR SpA el Oficio N° ___/' + HOY.slice(0, 4) + ', que comunica las infracciones, los hechos y el monto de la multa del Proceso Sancionatorio N° ' + d.n + ' (' + esc(d.titulo) + '). Se adjuntan el oficio y el Informe Técnico Fundado. La notificación se practica también en el Libro de Servicio (Manifold N° ____) y en la ficha del contrato en www.mercadopublico.cl.</p><p>Conforme al artículo 177, la empresa dispone de cinco (05) días hábiles para presentar descargos por escrito. Para el cómputo se considerará la última de las notificaciones en practicarse (BA 180 y 182). Se solicita acusar recibo.</p>');
}
function oficioGenerico(d) {
  return doc('Oficio de cargos (BA 176)', enc('ORD.', 'Comunica infracciones, hechos y monto de la multa, e inicia procedimiento de aplicación de multas – Proceso Sancionatorio N° ' + d.n + ' – ' + d.titulo, EMPRESA) +
    '<p>Junto con saludar, y en el marco del contrato ' + CONTRATO + ', esta Dirección, en su calidad de Unidad Técnica, notifica a la empresa, conforme al artículo 176 de las Bases Administrativas, las infracciones cometidas, los hechos que las constituyen y el monto de la multa, según lo calificado en el Informe Técnico Fundado N° ' + d.n + '/' + HOY.slice(0, 4) + ', que se adjunta.</p>' +
    '<p><b>I. HECHOS.</b> ___ (fecha, constatación y respaldo de cada hecho: manifold, correo, acta o GPS).</p><p><b>II. INFRACCIONES Y MONTO.</b> ___ (ítem del BA 169, cálculo y total). Total: ' + montoTxt(d) + '.</p>' +
    '<p><b>III. DESCARGOS.</b> Conforme al artículo 177, la empresa dispone de cinco (05) días hábiles, contados desde la notificación, para presentar sus descargos por escrito. Vencido el plazo sin descargos, se solicitará el Decreto Alcaldicio que aplica la multa (BA 178); presentados, la Unidad Técnica los resolverá dentro de veinte (20) días hábiles (BA 179). El oficio se notifica por el Libro de Servicio (BA 180), correo electrónico y la ficha del contrato en www.mercadopublico.cl (BA 182); para el cómputo se considerará la última notificación practicada.</p>' +
    firma(['COSEMAR SpA (Libro de Servicio, correo y ficha de contrato)', 'Inspección Técnica del Servicio', 'Archivo DMAO']));
}
function oficioCaso(s, d) {
  const k = CASO_DE[s.id]; if (!k) return [oficioGenerico(d)];
  const caso = GS.CASOS[k], r = GS.generar(k, caso.corte || HOY), out = [];
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'san-'));
  GS.generar(k, caso.corte || HOY, tmp);
  const leer = f => fs.readFileSync(path.join(tmp, f), 'utf8').replace(/<p class="nota">.*?<\/p>/, '').replace(/^<html><head>.*?<\/head><body>/, '').replace(/<\/body><\/html>$/, '');
  if (!d.informe) out.push(doc('Informe técnico fundado (BA 172)', leer('1_informe_tecnico.html')));
  out.push(doc('Oficio de cargos (BA 176) · ' + num(r.totalUTM) + ' UTM', leer('3_oficio_comunica_infraccion.html')));
  fs.rmSync(tmp, { recursive: true, force: true });
  return out;
}
function memo178(s, d) {
  const of = s.eventos.filter(e => e.hito === 'oficio_cargos' || e.hito === 'comunicacion_empresa').pop();
  return [doc('Constancia de la Unidad Técnica: sin descargos', '<p><b>CONSTANCIA</b></p><p>La Unidad Técnica del contrato ID 3447-86-LR23 certifica que, notificados a COSEMAR SpA los cargos del Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ' (' + esc(d.titulo) + ') mediante ' + esc(of ? of.documento : 'Oficio N° ___') + ', notificación practicada el ' + (of ? fCL(M.sumarDias(of.fecha, 1)) : '__-__-____') + ', venció el ' + (s.plazo && s.plazo.vence ? fCL(s.plazo.vence) : '__-__-____') + ' el plazo de cinco días hábiles del artículo 177 sin que la empresa presentara descargos por el Libro de Servicio, correo electrónico ni la ficha del contrato.</p><p>Alto Hospicio, ' + fLarga(HOY) + '.</p><p><b>EDGAR IGNACIO ORTEGA RIQUELME</b><br>Encargado de Contrato / Unidad Técnica</p>'),
    doc('Memo a Secretaría Municipal (BA 178)', enc('MEMORANDUM', 'Solicita dictación de Decreto Alcaldicio que aplica multa contractual – Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ' – COSEMAR SpA', SECMUN) +
      '<p>Por medio del presente, esta Dirección, en su calidad de Unidad Técnica del contrato ' + CONTRATO + ', solicita a usted someter a firma el Decreto Alcaldicio que aplica la multa del Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ' (' + esc(d.titulo) + '), conforme al artículo 178 de las Bases Administrativas, por haber vencido el plazo de descargos sin que la empresa los presentara.</p>' +
      '<p><b>I. HISTORIAL.</b></p><table><tr><th>Fecha</th><th>Hito</th></tr>' + s.eventos.filter(e => M.H_SAN[e.hito]).map(e => '<tr><td>' + fCL(e.fecha) + '</td><td>' + esc(M.H_SAN[e.hito].nombre) + ': ' + esc(e.documento) + '</td></tr>').join('') + '<tr><td>' + (s.plazo && s.plazo.vence ? fCL(s.plazo.vence) : '__-__-____') + '</td><td>Vence el plazo de 5 días hábiles sin descargos (BA 177)</td></tr></table>' +
      '<p><b>II. CONSIDERANDOS.</b> 1° Hechos y normas infringidas: ___ (según el informe técnico fundado). 2° La empresa no invocó caso fortuito ni fuerza mayor (BA 167). 3° Tipificación: ___ (ítems del BA 169 y categoría del BA 168). 4° El procedimiento se tramitó conforme a los artículos 176 a 178: notificación escrita de la infracción, los hechos y el monto, y plazo de 5 días hábiles vencido sin descargos.</p>' +
      '<p><b>III. MULTA.</b> ' + montoTxt(d) + '. Cobro: rebaja del estado de pago más próximo (BA 188 a).' + cobro500(d) + ' Notificación del decreto: publicación en la ficha del contrato en www.mercadopublico.cl (BA 178). Recurso: reposición en 5 días hábiles por la ficha de contrato, sección «Gestión de Sanciones» (BA 183–185).</p>' +
      '<p><b>IV. SOLICITUD.</b> Redactar y someter a la firma del Sr. Alcalde el Decreto Alcaldicio que aplica la multa; publicarlo en la ficha del contrato y remitir copia a esta Dirección y a DAF. Se adjuntan: informe técnico fundado, manifolds, oficio de cargos con su constancia de notificación y la constancia de no haberse recibido descargos.</p>' + firma(['Secretaría Municipal', 'Administración Municipal', 'Dirección de Administración y Finanzas', 'Archivo DMAO']))];
}
function resolucion179(s, d) {
  const r = s.eventos.filter(e => e.hito === 'respuesta_empresa').pop();
  return [doc('Informe técnico de resolución de descargos (BA 179)', '<p><b>INFORME TÉCNICO N° ___/' + HOY.slice(0, 4) + ' · RESOLUCIÓN DE DESCARGOS · PROCESO SANCIONATORIO N° ' + d.n + '</b></p><p>Descargos recibidos: ' + esc(r ? r.documento : '___') + ' (' + fCL(r && r.fecha) + '). Plazo para resolver: 20 días hábiles, vence el ' + (s.plazo && s.plazo.vence ? fCL(s.plazo.vence) : '__-__-____') + ' (BA 179).</p>' +
      '<p><b>1. Síntesis de los descargos.</b> ___</p><p><b>2. Análisis punto por punto.</b> Para cada alegación: acoge / rechaza, con fundamento en las Bases y el expediente. Caso fortuito o fuerza mayor (BA 167): ___</p>' +
      '<table><tr><th>Atenuante / agravante</th><th>Respaldo</th><th>Efecto propuesto (UTM)</th></tr><tr><td>___</td><td>___</td><td>___</td></tr><tr><td>___</td><td>___</td><td>___</td></tr></table>' +
      '<p><b>3. Propuesta.</b> Monto base según Bases: ' + montoTxt(d) + '. Multa propuesta tras ponderación: ___ UTM (la moderación se hace aquí, como en el Proceso N° 5/2026: base 95, final 60 UTM). Si se acogen totalmente: cierre sin multa.</p><p><b>EDGAR IGNACIO ORTEGA RIQUELME</b> · Encargado de Contrato &nbsp;&nbsp; <b>ANDREA LEÓN VÁSQUEZ</b> · Directora DMAO</p>')]
    .concat(memo179(s, d));
}
function memo179(s, d) {
  return [doc('Memo a Secretaría Municipal (BA 179)', enc('MEMORANDUM', 'Solicita dictación de Decreto Alcaldicio que resuelve descargos y aplica multa – Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ' – COSEMAR SpA', SECMUN) +
    '<p>Por medio del presente, esta Dirección, en su calidad de Unidad Técnica del contrato ' + CONTRATO + ', solicita someter a firma el Decreto Alcaldicio que resuelve los descargos presentados por la empresa en el Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ' (' + esc(d.titulo) + ') y aplica la multa que se indica, conforme al artículo 179 de las Bases y al Informe Técnico de resolución de descargos N° ___ que se adjunta.</p><p><b>Multa propuesta:</b> ___ UTM (base según Bases: ' + montoTxt(d) + '). Cobro: BA 188 a).' + cobro500(d) + ' Notificación: ficha del contrato en www.mercadopublico.cl. Recurso: reposición, 5 días hábiles (BA 183–185).</p>' + firma(['Secretaría Municipal', 'Administración Municipal', 'Dirección de Administración y Finanzas', 'Archivo DMAO']))];
}
function publicacion(s, d) {
  const dec = s.eventos.filter(e => /decreto/.test(e.hito)).pop();
  return [doc('Comunicación del decreto a Cosemar (manifold y correo)', '<p><b>MANIFOLD N° ____ · __-__-____.</b> Se informa a COSEMAR SpA el ' + esc(dec ? dec.documento : 'Decreto Alcaldicio N° ___') + ', que aplica multa de ' + montoTxt(d) + ' en el Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ', publicado en la ficha del contrato en www.mercadopublico.cl el __-__-____. Contra él procede recurso de reposición dentro de 5 días hábiles desde su notificación, por la ficha de contrato, sección «Gestión de Sanciones» (BA 183–185).</p><p>Verificar antes: publicación efectiva en Mercado Público (fecha y hora), porque desde ella corre el plazo del BA 184.</p>')];
}
function firmeza(s, d) {
  return [doc('Constancia: sin reposición (BA 184 y 187)', '<p><b>CONSTANCIA</b></p><p>La Unidad Técnica certifica que, notificado el decreto que aplica la multa del Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ', venció el ' + (s.plazo && s.plazo.vence ? fCL(s.plazo.vence) : '__-__-____') + ' el plazo de 5 días hábiles del artículo 184 sin que COSEMAR SpA interpusiera recurso de reposición por la ficha del contrato. Conforme al artículo 187, la multa produce sus efectos desde esa fecha.</p><p>Alto Hospicio, ' + fLarga(HOY) + '.</p><p><b>EDGAR IGNACIO ORTEGA RIQUELME</b><br>Encargado de Contrato / Unidad Técnica</p>')].concat(cobro(s, d));
}
function reposicion(s, d) {
  const r = s.eventos.filter(e => e.hito === 'reposicion_recibida').pop();
  return [doc('Informe de análisis de la reposición (BA 186)', '<p><b>INFORME TÉCNICO N° ___/' + HOY.slice(0, 4) + ' · RECURSO DE REPOSICIÓN · PROCESO SANCIONATORIO N° ' + d.n + '</b></p><p>Recurso: ' + esc(r ? r.documento : '___') + ' (' + fCL(r && r.fecha) + '). ¿Ingresó por la ficha de contrato, sección «Gestión de Sanciones», dentro de 5 días hábiles? (BA 184–185): ___. Plazo para resolver: 20 días hábiles (BA 186), vence el ' + (s.plazo && s.plazo.vence ? fCL(s.plazo.vence) : '__-__-____') + '.</p><p><b>Argumentos y análisis:</b> ___</p><p><b>Propuesta:</b> mantener firme / acoger total o parcialmente: ___ UTM.</p>'),
    doc('Memo que propone resolver la reposición', enc('MEMORANDUM', 'Propone resolver recurso de reposición – Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ' – COSEMAR SpA', SECMUN, ['NORMA CÓRDOVA CORREA · DIRECTORA JURÍDICA']) + '<p>Se remite el informe técnico N° ___ que analiza el recurso de reposición interpuesto por COSEMAR SpA contra el decreto que aplicó la multa del Proceso Sancionatorio N° ' + d.n + ', y se propone ___ (mantener firme / acoger) conforme al artículo 186 de las Bases y a la Ley N° 19.880, para su visado jurídico y la dictación del decreto correspondiente.</p>' + firma(['Secretaría Municipal', 'Dirección Jurídica', 'Archivo DMAO']))];
}
function cobro(s, d, meta) {
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const per = meta && meta.cobroEn && /^\d{4}-\d{2}$/.test(meta.cobroEn.periodo) ? MES[+meta.cobroEn.periodo.slice(5) - 1] + ' de ' + meta.cobroEn.periodo.slice(0, 4) : meta && meta.cobroEn && meta.cobroEn.periodo;
  const en = per ? 'el estado de pago de ' + per + ' (' + (meta.cobroEn.contrato === 'rec' ? 'contrato de recolección' : meta.cobroEn.contrato) + ')' : 'el estado de pago más próximo';
  const dec = s.montos && s.montos.decretado;
  return [doc('Memo a DAF: instrucción de descuento (BA 188 a)', enc('MEMORANDUM', 'Instruye descuento de multa firme en estado de pago – Proceso Sancionatorio N° ' + d.n + '/' + HOY.slice(0, 4) + ' – COSEMAR SpA', DAF) +
    '<p>Junto con saludar, se informa que la multa aplicada a COSEMAR SpA en el Proceso Sancionatorio N° ' + d.n + ' (' + esc(d.titulo) + '), por ' + (dec ? '<b>' + num(dec.valor) + ' ' + esc(dec.unidad) + '</b> (' + esc(dec.documento) + ')' : montoTxt(d)) + ', se encuentra firme conforme al artículo 187 de las Bases. Se solicita descontarla d' + (en.startsWith('el ') ? 'el ' + en.slice(3) : 'e ' + en) + ', al valor de la UTM de la fecha en que se cursó (BA 171), rebajándola del monto bruto de la factura al momento del pago (BA 188 a); la orden de compra se mantiene por el valor íntegro del servicio.' + cobro500(d) + ' Se solicita remitir a esta Dirección el comprobante del descuento.</p>' + firma(['Dirección de Administración y Finanzas', 'Archivo DMAO']))];
}

function documentos(pl, s, d, meta) {
  switch (pl) {
    case 'inicio': case 'oficio': return oficioCaso(s, d).concat([textoManifold(d), correoCargos(d)]);
    case 'memo178': return memo178(s, d);
    case 'resolucion179': return resolucion179(s, d);
    case 'memo179': return memo179(s, d);
    case 'publicacion': return publicacion(s, d);
    case 'firmeza': return firmeza(s, d).map((x, i) => i ? cobro(s, d, meta)[0] : x);
    case 'reposicion': return reposicion(s, d);
    case 'cobro': return cobro(s, d, meta);
    default: return [];
  }
}

// ---------- API ----------
// Mismo libro que la app (datos/construir_app.js): el export de Notion si existe; si no, la semilla del repositorio.
function libro() {
  const R = path.join(__dirname, '..'), N = path.join(R, 'docs/data/notion/libro_san.json');
  if (fs.existsSync(N)) { const j = JSON.parse(fs.readFileSync(N, 'utf8')); return Array.isArray(j) ? j : j.rows || j.eventos || []; }
  return require(path.join(R, 'datos/semilla.js')).concat(require(path.join(R, 'pruebas/pagos_confirmados.json')), require(path.join(R, 'datos/libro_novedades.json')));
}
function proponer(eventos, hoy, meta) {
  HOY = hoy || HOY; meta = meta || require('../datos/catalogo.js').sanciones;
  return M.derivarSanciones(eventos, HOY, meta).filter(s => /^PS\d/.test(s.id)).map(s => {
    const t = plantillaDe(s), d = datos(s, meta[s.id]);
    const base = { id: s.id, titulo: d.titulo, estado: s.estado, ultimo: s.ultimo && s.ultimo.hito, plazo: s.plazo, cargosNotificados: !!s.cargosNotificados };
    if (!t) return Object.assign(base, { etapa: 'cerrado', accion: null, documentos: [] });
    if (!t.p) return Object.assign(base, { etapa: 'espera', accion: 'En espera de ' + (t.quien || (s.plazo && s.plazo.quien) || 'la empresa') + (s.plazo && s.plazo.vence ? ' hasta el ' + fCL(s.plazo.vence) : ''), documentos: [] });
    if (t.p === 'decision' || t.p === 'comunicar' || t.p === 'verificar_cobro') return Object.assign(base, { etapa: t.p, accion: ACCION[t.p][0], articulos: ACCION[t.p][1], documentos: [], requiereDecision: t.p === 'decision' });
    const docs = documentos(t.p, s, d, meta[s.id]);
    return Object.assign(base, { etapa: t.p, accion: ACCION[t.p][0], articulos: ACCION[t.p][1], documentos: docs, clave: s.id + '|' + t.p + '|' + (s.ultimo ? s.ultimo.clave : '') });
  });
}

// Correo al encargado (solo a sí mismo): una propuesta con sus borradores.
function correo(p, app) {
  let h = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#1f2328;max-width:760px"><p>Edgar: el proceso <b>' + esc(p.id) + '</b> (' + esc(p.titulo) + ') está en «' + esc(p.estado) + '». Paso siguiente propuesto, ya redactado para tu visado:</p>';
  h += '<p style="background:#eef4ff;border-left:4px solid #2f6db3;padding:8px"><b>' + esc(p.accion) + '</b><br>Artículos: ' + esc(p.articulos) + (p.plazo && p.plazo.vence ? '<br>Plazo de la etapa anterior: ' + esc(p.plazo.regla) + ', vence ' + fCL(p.plazo.vence) : '') + '</p>';
  h += '<p>Nada se ha enviado a Cosemar ni a otras unidades. Revisa, completa los «___», firma y avanza tú. Al registrar el hito en Drive o Gmail, el sistema propondrá la etapa siguiente.</p>';
  p.documentos.forEach((x, i) => { h += '<hr><h3 style="margin:12px 0 4px">' + (i + 1) + '. ' + esc(x.titulo) + '</h3>' + x.html.replace(/^.*?<body>/s, '').replace(/<\/body>.*$/s, ''); });
  return h + '<hr><p style="color:#59636e;font-size:12px">Propuesta automática del control contractual Cosemar (acciones/siguiente_sancion.js). Detalle en la app: <a href="' + app + '">' + app + '</a></p></div>';
}

// Selección para el vigilante: propuestas con borradores no enviadas aún, en horario hábil de Chile.
function seleccionar(props, enviados, ahora) {
  const t = new Date(ahora || Date.now()), hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(t);
  const hora = +new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santiago', hour: '2-digit', hour12: false }).format(t);
  if (!M.esHabil(hoy) || hora < 8 || hora >= 18) return { enviar: [], motivo: 'fuera de horario hábil (' + hoy + ' ' + hora + ' h)' };
  const nuevas = props.filter(p => p.clave && p.documentos.length && !enviados[p.clave]);
  return { enviar: nuevas, hoy, motivo: nuevas.length ? null : 'sin pasos nuevos' };
}

module.exports = { proponer, plantillaDe, correo, seleccionar, libro, ACCION };
if (require.main === module) {
  const [hoy, salida] = process.argv.slice(2);
  const props = proponer(libro(), hoy);
  props.forEach(p => console.log(p.id.padEnd(5), '|', (p.etapa || '').padEnd(14), '|', p.accion || '—', p.documentos.length ? '| borradores: ' + p.documentos.map(x => x.titulo).join(' · ') : ''));
  if (salida) { fs.mkdirSync(salida, { recursive: true }); props.filter(p => p.documentos.length).forEach(p => fs.writeFileSync(path.join(salida, p.id + '_' + p.etapa + '.html'), correo(p, 'https://edgarortegariquelme.github.io/tablero-cosemar-recoleccion/'))); }
}
