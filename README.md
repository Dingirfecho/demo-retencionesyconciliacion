# Demo interactiva · Retenciones + Conciliación · AI-Q

**Abrir:** https://retenciones.ai-q.fit/ (GitHub Pages con dominio propio; el link viejo de github.io redirige ahí) o `index.html` directo en el navegador.

Demo de la solución 02 del catálogo de AI-Q: constancias de retención (IIBB, Ganancias, IVA) que llegan por mail o a una carpeta compartida, leídas por un LLM, controladas con reglas fijas y conciliadas contra las órdenes de pago de los clientes. Una persona aprueba solo las excepciones.

Pensada para grabar un video corto para inversores: **recorrido automático de ~2 minutos**, con subtítulos y versión en inglés.

## Recorrido

| Paso | Qué muestra |
|---|---|
| 00 · Inicio | El problema y el lote de la demo (6 clientes, 8 órdenes de pago, 18 constancias). |
| 01 · Recepción | Mails con adjuntos, carpeta compartida y órdenes de pago entrando solas. |
| 02 · Lectura | El LLM extrae cada campo con su confianza. Una foto con poca luz queda marcada (62%). |
| 03 · Controles | 7 reglas por constancia: duplicado, CUIT (dígito verificador), retenido, período, confianza, importe recalculado con padrón o régimen, cuenta. |
| 04 · Conciliación | Facturado = transferido + retenciones, y cada retención con su constancia. 5 de 8 cierran solas. |
| 05 · Excepciones | Alícuota mayor a la del padrón (borrador de reclamo), constancia faltante (borrador de pedido), lectura dudosa (confirmar importe). |
| 06 · Resultado | Órdenes conciliadas, crédito fiscal por impuesto y jurisdicción, asiento resumido y descarga en CSV/Excel. |
| § · El número | Horas recuperadas por mes con supuestos editables. |
| + · Probá la tuya | Subir una constancia propia (PDF, foto o texto pegado): se lee, se puede corregir, pasa por los mismos controles y se concilia contra una OP editable. No entra en el recorrido automático. |

## Para grabar

- `?auto=1` arranca el recorrido solo. `?lang=en` lo pone en inglés. Ejemplo: `index.html?lang=en&auto=1`.
- Teclas: `P` reproduce o pausa, `←` `→` cambian de paso, `C` oculta o muestra los subtítulos. `?cap=0` arranca sin subtítulos.
- Ventana recomendada: 1440×900 o pantalla completa (F11). Ver `GUION.md`.

## Probá la tuya: cómo se lee

- **PDF digital o texto pegado:** se lee en el navegador con pdf.js (`assets/vendor/pdfjs`) y reglas de lectura (`assets/lector.js`). El archivo no sale de la computadora.
- **Foto o escaneo** (o el modo «LLM vía orquestador»): se manda al webhook `aiq-retenciones-lector` del orquestador, donde un LLM lo lee y devuelve los campos con su confianza. Escenario publicado en el orquestador («AI-Q · Lector de constancias de retención (demo)», id nY5G0Hmr9FMiPL12) y exportado (versión base, sin credenciales) en `orquestador/lector-retenciones.n8n.json`. El escenario publicado además: solo acepta pedidos desde la página de la demo, rechaza archivos de más de 3 MB, corta en 150 lecturas por día y no guarda las ejecuciones, así que las constancias no quedan almacenadas. Eso sí envía la constancia al orquestador y al LLM.
- Necesita abrirse por URL (GitHub Pages o un servidor local), no como archivo suelto, para poder cargar pdf.js.
- Constancias de prueba ficticias en `muestras/`.

## Archivos

- `index.html` · página.
- `assets/logic.js` · reglas de negocio (controles, recálculo, conciliación, resumen, el número). Es el mismo código que va en los nodos de código del orquestador: si se cambia una regla, cambiarla en los dos lados.
- `assets/lector.js` · lector local de constancias y controles de una constancia suelta.
- `orquestador/lector-retenciones.n8n.json` · escenario del lector con LLM (webhook → LLM → normalización → respuesta).
- `muestras/` · constancias de prueba.
- `assets/data.js` · lote ficticio (empresa, clientes, órdenes de pago, constancias y lo que "leyó" el LLM).
- `assets/app.js`, `assets/app.css` · interfaz y recorrido.

## Qué es de ejemplo

Empresas, CUIT, números de constancia y montos son ficticios. Las alícuotas de padrón, el régimen de Ganancias (2% sobre el excedente del mínimo, por pago), el porcentaje de IVA y el plan de cuentas son **parámetros de ejemplo**: en cada cliente se cargan los vigentes. En el recorrido, la lectura del LLM está simulada para que el video salga siempre igual y funcione sin conexión; solo «Probá la tuya» llama al orquestador, y únicamente para fotos o escaneos. No se envían mails.
