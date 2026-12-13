# Demo interactiva · Retenciones + Conciliación · AI-Q

**Abrir:** https://dingirfecho.github.io/demo-retencionesyconciliacion/ (una vez activado GitHub Pages) o `index.html` directo en el navegador.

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

## Para grabar

- `?auto=1` arranca el recorrido solo. `?lang=en` lo pone en inglés. Ejemplo: `index.html?lang=en&auto=1`.
- Teclas: `P` reproduce o pausa, `←` `→` cambian de paso, `C` oculta o muestra los subtítulos. `?cap=0` arranca sin subtítulos.
- Ventana recomendada: 1440×900 o pantalla completa (F11). Ver `GUION.md`.

## Archivos

- `index.html` · página.
- `assets/logic.js` · reglas de negocio (controles, recálculo, conciliación, resumen, el número). Es el mismo código que va en los nodos de código del orquestador: si se cambia una regla, cambiarla en los dos lados.
- `assets/data.js` · lote ficticio (empresa, clientes, órdenes de pago, constancias y lo que "leyó" el LLM).
- `assets/app.js`, `assets/app.css` · interfaz y recorrido.

## Qué es de ejemplo

Empresas, CUIT, números de constancia y montos son ficticios. Las alícuotas de padrón, el régimen de Ganancias (2% sobre el excedente del mínimo, por pago), el porcentaje de IVA y el plan de cuentas son **parámetros de ejemplo**: en cada cliente se cargan los vigentes. La lectura del LLM está simulada (no hay llamadas externas), así que la demo funciona sin conexión. No se envían mails.
