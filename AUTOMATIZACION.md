# Control Cosemar · cómo funciona solo

Cada hora, GitHub Actions (`.github/workflows/actualizar-app.yml`) corre `acciones/vigilante.js`:

1. **Lee Gmail** por el puente de Apps Script (`acciones/gmail.js` + `acciones/puente_gmail.gs`). Toma los correos de Cosemar/Grupo EBI, de la ITS y los que citan los ID de licitación, desde la última lectura.
   - **Correos**: una fila por hilo. Si el último mensaje es de Cosemar y pide algo, queda en «Responder» y aparece como alerta. Si lo envió el municipio, queda «En curso». Los tickets diarios del relleno quedan como «Informativo» y no generan aviso.
   - **Manifolds**: se detectan por un adjunto o un asunto que diga «manifold N». Entran como «Abierto» para que revises el motivo y el plazo.
   - **Revisiones técnicas**: se detectan por el asunto «Revisión Técnica M-922». El certificado PDF se lee, con OCR si es escaneado; la fecha «válida hasta» se carga en Flota y la imagen se guarda en `docs/fotos/`.
1b. **Lee Drive** (`acciones/drive.js` + función `drive_` del puente): archivos nuevos o modificados en las carpetas del expediente (Licitación, Multas, Pagos 2026, Pólizas, Fiscalización, con subcarpetas). Los clasifica con el mismo motor que usaba n8n (memo de OC, OC, factura, informe GPS, recepción conforme, pago, hitos de multas, pólizas y documentos vehiculares) y los agrega al libro de control (`datos/libro_novedades.json`), sin duplicar.
   - La consulta parte del día chileno en que comenzó la última lectura completa, con una hora de margen al cambiar la fecha. Drive entrega lotes de hasta 400 archivos de la cuenta y el puente selecciona los del expediente. La continuación dura hasta diez minutos. Si falla una página, el sistema conserva el punto de control anterior. La web muestra el error de esa fuente.
   - Con el secreto opcional `COSEMAR_EXPEDIENTE_ID`, el lector coteja también el expediente ordenado. Para estos archivos guarda solo una huella del identificador y la fecha de modificación. El aviso indica cuántos requieren revisión. El cotejo por sí solo no acredita un pago, una notificación ni un cierre.
   - Para probar la paginación sin conexión ni envíos, ejecutar `node pruebas/t6_drive.js`. Al actualizar el puente, conservar la implementación existente y comprobar que el enlace siga siendo el mismo.
2. **Regenera los datos y la app** (`datos/operacion.js` y `datos/construir_app.js`). Lo curado a mano en `datos/operacion.js` siempre manda sobre lo automático (`datos/auto/gmail.json`).
3. **Calcula las alertas** (`acciones/alertas.js`). Es el mismo cálculo que muestra la app: OC atrasadas, facturas y pagos fuera de plazo, RT por vencer, manifolds vencidos y correos urgentes.
4. **Envía un solo correo, y solo si hay algo nuevo.** Recibes novedades de Gmail más las alertas que no se habían avisado (`datos/auto/avisados.json`). Si no hay nada nuevo, no llega correo.

## Activación (una sola vez, ~10 minutos)

La conexión con Gmail se hace con un **puente de Google Apps Script** (`acciones/puente_gmail.gs`). Corre dentro de tu cuenta de Google y no usa contraseñas: lee los correos del contrato y envía los avisos desde tu Gmail.

| Paso | Dónde | Qué |
|---|---|---|
| 1 | https://script.google.com → **Nuevo proyecto** | Borrar lo que trae, pegar todo `acciones/puente_gmail.gs` y guardar con el nombre «Puente Cosemar» |
| 2 | **Implementar → Nueva implementación** → engranaje → **Aplicación web** | Ejecutar como: **Yo** · Quién tiene acceso: **Cualquier usuario** → Implementar → **Autorizar acceso**. Si Google advierte «app no verificada», ir a *Configuración avanzada → Ir a Puente Cosemar* (es tu propio script) |
| 3 | Arriba, elegir la función **enlace** → **Ejecutar** | En el registro aparece `?k=...`: el enlace es la URL de la aplicación web (termina en **/exec**) seguida de ese `?k=...`. Si el enlace se compartió, ejecutar **nuevaClave** |
| 4 | GitHub → repo → Settings → Secrets and variables → Actions → **New repository secret** | `GMAIL_PUENTE_URL` = ese enlace · `AVISOS_CC` = el correo institucional @maho.cl |
| 5 | GitHub → Settings → General → Change visibility | **Public**, para que el enlace de la app abra sin cuenta |
| 6 | GitHub → Settings → Pages | Branch `main`, carpeta `/docs` → Save |
| 7 | GitHub → Actions → «Actualizar app Cosemar» → **Run workflow** | Llega el primer correo con las alertas abiertas |

El enlace del puente es secreto: sin la clave `?k=` el script no entrega nada, y solo envía correos a tu propia cuenta (con copia únicamente a direcciones @maho.cl).
Alternativa si algún día tienes contraseña de aplicación de Google: secretos `GMAIL_USUARIO`, `GMAIL_CLAVE_APP` y `AVISOS_PARA` en vez del puente.

Sin secretos la app igual se reconstruye cada hora; solo se omiten la lectura de Gmail y el correo.

## Autonomía: cómo se evita que la sincronización se detenga (27-11-2026)
- **Cadena propia de corridas:** cada corrida programa la siguiente unos 20 minutos después (job `siguiente` en `actualizar-app.yml`). No depende del horario de GitHub, que en la práctica descartaba la mayoría de las corridas programadas (solo 2 a 4 por día).
- **Horarios de respaldo** (minutos 17 y 47 de cada hora): reinician la cadena si algo la corta. La concurrencia del grupo `app-cosemar` evita corridas duplicadas.
- Si entre dos corridas pasan más de 6 horas, el siguiente correo informa de la pausa. Para comprobar la recuperación, revisar por separado el estado de Gmail y el de Drive en la última corrida.
- **Marca de sincronización:** cada corrida escribe una fila «Sistema» en el libro de control. Los paneles de salud la leen; sin ella mostraban «detenida» aunque el sistema funcionara.
- **Mantenimiento automático de Claude** (tarea programada «Mantenimiento tablero Cosemar», 07:23 y 19:23 hora de Chile):
  - revisa la frescura y las fallas de GitHub, reactiva la cadena y repara el código si hace falta;
  - sincroniza el tablero de Claude (https://claude.ai/artifact/FqSZ9xCaUeVFhjHQPZhtMG) con `docs/data/`;
  - si un problema solo lo puede resolver Edgar, abre un issue «Mantenimiento: requiere tu atención», y GitHub lo avisa por correo.
- **El descargable `entregables/Control_Cosemar.html` (2,9 MB) ya no se guarda en cada corrida**, para que el repositorio no crezca sin control. Se regenera a mano cuando se necesita (`node datos/construir_app.js`).
- **Dos tableros, una sola fuente:** la app pública (GitHub Pages) y el tablero de Claude leen los mismos datos de `docs/data/`. Las fuentes del libro del tablero de Claude ya no leen Notion.

## Reglas automáticas de seguimiento (diciembre de 2026)
- **Recordatorio de cierre a la ITS** (`acciones/recordatorio_its.js`): todo manifold de recolección abierto con plazo vencido o con 5 días o más se incluye en un correo consolidado a la ITS (Hernán Gómez), con copia al encargado, en días hábiles de 08:00 a 18:00, y se repite cada 7 días por manifold. La ITS responde «MF-…: cerrado» o «pág. N: se da por cerrado» y el lector cierra ese manifold. Estado en `datos/auto/recordatorios_its.json`.
- **Cruce de cierres con Drive** (`acciones/cruce_cierres.js`): un documento de Drive que indica cierre y comparte una palabra distintiva con un tema abierto lo marca «Revisar cierre», con alerta.
- **Paso siguiente de cada proceso sancionatorio** (`acciones/siguiente_sancion.js`, 16-12-2026): para cada proceso abierto el vigilante determina la etapa que sigue (Bases, arts. 144–145, 172, 176–190) y la redacta en borrador: oficio de cargos con texto del manifold y correo de notificación; constancia sin descargos y memo a Secretaría Municipal (art. 178); informe y memo que resuelven descargos (art. 179); comunicación del decreto; constancia de firmeza y memo a DAF (arts. 187–190); análisis de reposición (art. 186). Llega **solo a tu correo** (sin copias), una vez por etapa nueva, en días hábiles de 08:00 a 18:00, para tu visado. Nada se envía a Cosemar ni a otras unidades, y los borradores no se guardan en el repositorio (es público). Estado en `datos/auto/siguientes_san.json`. Regla de oro: el decreto del art. 178 solo se propone con los cargos notificados (art. 176: infracción, hechos y monto) y el plazo de descargos vencido; un manifold con plazo para regularizar es la notificación del art. 144, no la de cargos. Para ver las propuestas a mano: `node acciones/siguiente_sancion.js`.
- Pruebas de regresión con casos reales: `pruebas/t1_gmail_manifold.js`, `t2_cruce_cierres.js`, `t3_recordatorio_its.js`, `t4_paso_siguiente.js` (corren en el workflow antes de cada lectura).

## n8n quedó archivado
Lo que hacían los flujos de n8n vive ahora en GitHub:
| Flujo n8n | Ahora |
|---|---|
| 1 · Ingesta (Drive + Notion → libro) | `acciones/drive.js` (Drive vía puente) y `acciones/gmail.js` (correos); el libro está en el repositorio |
| 2 · Vencimientos y avisos (Gmail) | `acciones/alertas.js` + plazos sancionatorios del motor (`drive.js · avisosPlazos`), un correo solo con lo nuevo |
| 3 · Reproceso de errores | Cada corrida horaria reintenta; el resultado queda en `datos/auto/ultima_corrida.json` |
La carpeta `n8n/` y `.github/workflows/cosemar-flujos.yml` quedan como respaldo (sin horarios). Ya no se necesitan n8n, Notion ni contraseñas.

## Mantención
- **Corregir o completar algo** (motivo de un manifold, estado de un correo): editar la fila en `datos/operacion.js`. Lo curado manda.
- **Nuevo proceso sancionatorio**: agregarlo en `datos/catalogo.js` (`sanciones`) y sus hitos en `datos/libro_novedades.json`.
