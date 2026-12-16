/* Construye la app independiente en docs/ (GitHub Pages): copia el código del tablero y los datos JSON.
 * El libro de control sale de docs/data/notion/*.json si existe (lo escribe datos/exportar_notion.js con la API de Notion);
 * si no, de la semilla del repositorio más los pagos confirmados y datos/libro_novedades.json (filas agregadas a Notion después de la carga; mismo contenido que Notion).
 * Uso: node datos/construir_app.js */
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), T = path.join(R, 'tablero/draft'), S = path.join(R, 'tablero/store'), D = path.join(R, 'docs'), DATA = path.join(D, 'data');
fs.mkdirSync(path.join(D, 'js'), { recursive: true }); fs.mkdirSync(DATA, { recursive: true });
['motor.js', 'app.js', 'operacion.js'].forEach(f => fs.copyFileSync(path.join(T, f), path.join(D, 'js', f)));

// Datos de archivo: mismo nombre que en tablero/store
const ARCH = { pagos_contrato: 'pagos_contrato', alzas: 'alzas_contrato', plan_pago: 'plan_pago', df_pagos: 'disposicion_final_pagos', df_alzas: 'disposicion_final_alzas', catalogo: 'catalogo',
  manifolds: 'manifolds', correos: 'correos', flota: 'flota', personal: 'personal', subdere: 'subdere', antecedentes: 'antecedentes', ciclo_fechas: 'ciclo_fechas', resumenes: 'resumenes', imposiciones: 'imposiciones', vigencias: 'vigencias' };
const mapa = {};
// El catálogo del tablero se regenera desde datos/catalogo.js (evita copias desfasadas).
fs.writeFileSync(path.join(__dirname, '../tablero/store/catalogo.json'), JSON.stringify(JSON.parse(JSON.stringify(require('./catalogo.js'))), null, 1));
// Última corrida del vigilante (sin contenido de correos), para el encabezado de la app.
try { fs.copyFileSync(path.join(__dirname, 'auto/ultima_corrida.json'), path.join(DATA, 'corrida.json')); mapa.corrida = 'data/corrida.json'; } catch (e) {}
Object.keys(ARCH).forEach(id => { fs.copyFileSync(path.join(S, ARCH[id] + '.json'), path.join(DATA, ARCH[id] + '.json')); mapa[id] = 'data/' + ARCH[id] + '.json'; });

// Libro de control: Notion exportado o semilla
const G = { libro_san: ['Sanción', 'Hallazgo'], libro_pag: ['Pago', 'Reajuste'], libro_ven: ['Vencimiento'], libro_sis: ['Sistema', 'Control', 'Revisión', 'Error', 'Aviso'] };
const NOT = path.join(DATA, 'notion'); let origen;
if (Object.keys(G).every(k => fs.existsSync(path.join(NOT, k + '.json')))) {
  Object.keys(G).forEach(k => { mapa[k] = 'data/notion/' + k + '.json'; }); origen = 'Notion (datos/exportar_notion.js)';
} else {
  const libro = require('./semilla.js').concat(require('../pruebas/pagos_confirmados.json'), require('./libro_novedades.json'));
  // Marca de sincronización (fila «Sistema» del libro): la escribe cada corrida del vigilante. La leen los paneles de salud
  // de la app y del tablero de Claude; sin ella, muestran la sincronización como detenida.
  try {
    const c = JSON.parse(fs.readFileSync(path.join(__dirname, 'auto/ultima_corrida.json'), 'utf8'));
    const t = new Date(c.corrida), dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(t);
    const hora = t.toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' });
    const gmailOk = /^ok/.test(c.gmail || ''), drv = /^ok/.test(c.drive || ''), ok = gmailOk && drv;
    libro.push({ clave: ok ? 'SIS|vigilante' : 'ERR|vigilante', modulo: ok ? 'Sistema' : 'Error', entidad: 'sincronizacion', hito: ok ? 'ultima_exitosa' : 'falla_lectura', fecha: dia,
      fechaTipo: 'Acto acreditado', verificacion: 'Acreditado', documento: ok ? 'Revisión automática (GitHub Actions)' : 'La última revisión automática no confirmó ambas fuentes',
      detalle: 'Corrida ' + dia + ' ' + hora + ' · Gmail: ' + (gmailOk ? 'ok' : c.gmail) + ' · Drive: ' + (drv ? 'ok' : (c.drive || 'sin dato')) + ' · alertas abiertas: ' + ((c.alertas || {}).total ?? '—'),
      origen: 'GitHub Actions · vigilante', vigente: true, version: 1 });
  } catch (e) {}
  const esc = s => typeof s === 'string' ? s.replace(/([_|$.\\])/g, '\\$1') : s;
  const fila = e => { const r = { 'Clave': esc(e.clave), 'Módulo': e.modulo, 'Entidad': e.entidad || '', 'Hito': esc(e.hito || ''), 'Tipo de fecha': e.fechaTipo, 'Verificación': e.verificacion,
    'Documento': esc(e.documento || ''), 'Respaldo': e.respaldo || '', 'Obligación': e.obligacion || '', 'Detalle': esc(e.detalle || ''), 'Origen': e.origen || '', 'N°': e.numero || '',
    'Patente': e.patente || '', 'Sector': e.sector || '', 'Vigente': '__YES__', 'Versión': e.version || 1 };
    if (e.fecha) r['date:Fecha:start'] = e.fecha; if (e.monto != null) { r['Monto'] = e.monto; r['Unidad'] = e.unidadMonto; } return r; };
  Object.keys(G).forEach(k => { fs.writeFileSync(path.join(DATA, k + '.json'), JSON.stringify({ results: libro.filter(e => G[k].includes(e.modulo)).map(fila) })); mapa[k] = 'data/' + k + '.json'; });
  origen = 'Semilla del repositorio + pagos confirmados + novedades del libro';
}
// La fecha de construcción solo cambia si cambian los datos (evita commits vacíos cada hora)
const crypto = require('crypto'), huella = crypto.createHash('sha1');
Object.values(mapa).filter(f => !/corrida\.json$/.test(f)).sort().forEach(f => huella.update(fs.readFileSync(path.join(D, f), 'utf8').replace(/"exportado":"[^"]*"/, '')));
const h = huella.digest('hex'), MAN = path.join(DATA, 'manifiesto.json'), prev = fs.existsSync(MAN) ? JSON.parse(fs.readFileSync(MAN, 'utf8')) : {};
fs.writeFileSync(MAN, JSON.stringify({ construido: prev.huella === h ? prev.construido : new Date().toISOString(), huella: h, libro: origen, archivos: mapa }, null, 1));

// Página: index del tablero con cabecera propia, tokens de color y scripts locales
let cuerpo = fs.readFileSync(path.join(T, 'index.html'), 'utf8').replace('<meta name="dash-one-writer">', '').replace(/<script src="[^"]+"><\/script>\s*/g, '');
const head = fs.readFileSync(path.join(__dirname, 'app_head.html'), 'utf8');
// Vincular la página al contenido exacto de los scripts; las revisiones de datos no cambian su clave.
const versionJS = crypto.createHash('sha256');
for (const f of ['runtime','motor','app','operacion']) versionJS.update(fs.readFileSync(path.join(D, 'js', f+'.js')));
const revision = versionJS.digest('hex').slice(0,12);
fs.writeFileSync(path.join(D, 'index.html'), head + cuerpo + '\n<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.8.5/d3.min.js"></script>\n<script src="js/runtime.js?v=' + revision + '"></script>\n<script src="js/motor.js?v=' + revision + '"></script>\n<script src="js/app.js?v=' + revision + '"></script>\n<script src="js/operacion.js?v=' + revision + '"></script>\n<script>Tablero.iniciar();</script>\n<script>if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});</script>\n</body>\n</html>\n');
fs.writeFileSync(path.join(D, '.nojekyll'), '');

// Versión de un solo archivo (sin publicar): datos y scripts incrustados; se abre con doble clic.
const incr = { 'data/manifiesto.json': JSON.parse(fs.readFileSync(path.join(DATA, 'manifiesto.json'), 'utf8')) };
Object.values(mapa).forEach(f => { incr[f] = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')); });
// Imágenes de la flota incrustadas en la versión de un solo archivo
const fl = incr[mapa.flota]; (fl.rows || []).forEach(r => { if (r.imagen && fs.existsSync(path.join(D, r.imagen))) r.imagen = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(D, r.imagen)).toString('base64'); });
const js = f => '<script>' + fs.readFileSync(path.join(D, 'js', f), 'utf8').replace(/<\/script/gi, '<\\/script') + '</script>';
const datos = '<script>window.__DATOS=' + JSON.stringify(incr).replace(/</g, '\\u003c') + ';</script>';
fs.writeFileSync(path.join(R, 'entregables', 'Control_Cosemar.html'), head + cuerpo + '\n<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.8.5/d3.min.js"></script>\n' + datos + '\n' + ['runtime.js', 'motor.js', 'app.js', 'operacion.js'].map(js).join('\n') + '\n<script>Tablero.iniciar();</script>\n</body>\n</html>\n');
console.log('App construida en docs/ · libro:', origen, '· datasets:', Object.keys(mapa).length);
