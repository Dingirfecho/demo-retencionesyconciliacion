/* Lector local de constancias de retención (sin LLM, sin enviar datos).
 * Recibe el texto de la constancia (de un PDF digital o pegado) y devuelve
 * los campos con su confianza: 0.95 leído con etiqueta, 0.7 leído sin etiqueta,
 * 0.6 calculado a partir de otros campos, 0 no encontrado.
 */
var JURIS = [
  ['CABA', /\bAGIP\b|ciudad aut[oó]noma|\bC\.?A\.?B\.?A\b|ciudad de buenos aires/i],
  ['Buenos Aires', /\bARBA\b|provincia de buenos aires|pcia\.? (de )?bs\.? ?as|buenos aires/i],
  ['Córdoba', /c[oó]rdoba|\bDGR\s*C[oó]rdoba/i],
  ['Santa Fe', /santa fe|\bAPI\b/i],
  ['Mendoza', /mendoza|\bATM\b/i], ['Tucumán', /tucum[aá]n/i], ['Entre Ríos', /entre r[ií]os|\bATER\b/i],
  ['Salta', /\bsalta\b/i], ['Neuquén', /neuqu[eé]n/i], ['Misiones', /misiones/i], ['Chubut', /chubut/i],
  ['Corrientes', /corrientes/i], ['San Juan', /san juan/i], ['Río Negro', /r[ií]o negro/i], ['Jujuy', /jujuy/i],
  ['La Pampa', /la pampa/i], ['San Luis', /san luis/i], ['Santiago del Estero', /santiago del estero/i],
  ['Chaco', /chaco/i], ['Formosa', /formosa/i], ['Catamarca', /catamarca/i], ['La Rioja', /la rioja/i],
  ['Santa Cruz', /santa cruz/i], ['Tierra del Fuego', /tierra del fuego/i]
];

function lectorNum(s) {
  if (s == null) return null;
  s = String(s).replace(/[^\d.,-]/g, '');
  if (!s) return null;
  var c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c > d) s = s.replace(/\./g, '').replace(',', '.');            // 1.234,56
  else if (d > c && c > -1) s = s.replace(/,/g, '');                 // 1,234.56
  else if (d > -1 && s.length - d - 1 === 3 && s.split('.').length > 1 && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, ''); // 1.234
  var n = parseFloat(s);
  return isNaN(n) ? null : n;
}
var RX_MONTO = /\$?\s*-?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})|\$\s*-?\d+(?:[.,]\d{1,2})?|\b\d{4,}(?:[.,]\d{1,2})\b/g;
var RX_CUIT = /\b(20|23|24|27|30|33|34)[-\s.]?(\d{8})[-\s.]?(\d)\b/g;
var RX_FECHA = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\b/;

function _sinAcentos(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
function _cuitFmt(m) { return m[1] + '-' + m[2] + '-' + m[3]; }
function _montos(linea) {
  var out = [], m; RX_MONTO.lastIndex = 0;
  var sinCuit = linea.replace(RX_CUIT, ' ').replace(/\b\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\b/g, ' ').replace(/\d+[,.]?\d*\s*%/g, ' ');
  while ((m = RX_MONTO.exec(sinCuit))) { var n = lectorNum(m[0]); if (n != null && n > 0) out.push(n); }
  return out;
}
/* Busca la primera línea que cumple rx y devuelve el valor según fn (en la línea o en la siguiente) */
function _buscar(lineas, rx, fn) {
  for (var i = 0; i < lineas.length; i++) {
    if (!rx.test(_sinAcentos(lineas[i]))) continue;
    var v = fn(lineas[i], true);
    if (v != null) return v;
    if (i + 1 < lineas.length) { v = fn(lineas[i + 1], false); if (v != null) return v; }
  }
  return null;
}
function _tras(linea, rx) {
  var s = linea.split(/:\s*/); if (s.length > 1) return s.slice(1).join(': ').trim();
  return null;
}

function leerConstanciaTexto(texto) {
  var t = String(texto || '').replace(/\r/g, '');
  var lineas = t.split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  var plano = _sinAcentos(t);
  var R = {}, C = {};
  function set(k, v, conf) { if (v != null && v !== '' && R[k] == null) { R[k] = v; C[k] = conf; } }

  /* impuesto */
  if (/ingresos brutos|\biibb\b|\barba\b|\bagip\b|\bsircar\b|\bsirtac\b|\bdgr\b/.test(plano)) set('impuesto', 'IIBB', 0.95);
  else if (/ganancias|\bsicore\b|rg\s*830/.test(plano)) set('impuesto', 'GAN', 0.95);
  else if (/\biva\b|valor agregado|\bsire\b/.test(plano)) set('impuesto', 'IVA', 0.95);
  /* jurisdicción (solo IIBB) */
  if (R.impuesto === 'IIBB') for (var j = 0; j < JURIS.length; j++) if (JURIS[j][1].test(t)) { set('jurisdiccion', JURIS[j][0], 0.9); break; }

  /* CUIT: con etiqueta primero */
  var cuits = [], m; RX_CUIT.lastIndex = 0;
  lineas.forEach(function (l, i) { var r; RX_CUIT.lastIndex = 0; while ((r = RX_CUIT.exec(l))) cuits.push({ c: _cuitFmt(r), i: i, l: _sinAcentos(l), prev: i ? _sinAcentos(lineas[i - 1]) : '' }); });
  function cuitCon(rx) { for (var k = 0; k < cuits.length; k++) if (rx.test(cuits[k].l) || rx.test(cuits[k].prev)) return cuits[k].c; return null; }
  set('cuitAgente', cuitCon(/agente|retenedor|pagador|emisor/), 0.95);
  set('cuitRetenido', cuitCon(/retenido|sujeto|contribuyente|proveedor|beneficiario|cobrador/), 0.95);
  var libres = cuits.map(function (x) { return x.c; }).filter(function (c, i, a) { return a.indexOf(c) === i && c !== R.cuitAgente && c !== R.cuitRetenido; });
  if (!R.cuitAgente && libres.length) set('cuitAgente', libres.shift(), 0.7);
  if (!R.cuitRetenido && libres.length) set('cuitRetenido', libres.shift(), 0.7);

  /* nombres */
  function nombre(lbl) {
    return function (l, misma) {
      var v = misma ? (_tras(l) || l.replace(lbl, '')) : l;
      v = (v || '').replace(/\s*c\.?\s*u\.?\s*i\.?\s*t\.?.*$/i, '').replace(RX_CUIT, '').trim();
      RX_CUIT.lastIndex = 0;
      return v.length > 3 && /[a-z]/i.test(v) && !/^\d/.test(v) ? v : null;
    };
  }
  set('agente', _buscar(lineas, /agente de retencion|^agente\b|retenedor|razon social del agente/, nombre(/^.*?(agente de retenci[oó]n|agente|retenedor|raz[oó]n social del agente)\s*/i)), 0.9);
  set('retenido', _buscar(lineas, /sujeto retenido|^retenido\b|contribuyente|proveedor|beneficiario|^razon social/, nombre(/^.*?(sujeto retenido|retenido|contribuyente|proveedor|beneficiario|raz[oó]n social)\s*/i)), 0.9);

  /* número */
  var mn = t.match(/(certificado|constancia|comprobante)[^\n]{0,25}?(n[°ºo]\.?|nro\.?|n[uú]mero)\s*:?\s*([A-Z0-9][A-Z0-9\-\/.]{3,})/i);
  if (mn) set('numero', mn[3].replace(/\.$/, ''), 0.95);
  else { mn = t.match(/\b(n[°º]|nro\.?)\s*:?\s*([0-9][0-9\-\/]{4,})/i); if (mn) set('numero', mn[2], 0.7); }

  /* fecha */
  var fecha = _buscar(lineas, /fecha/, function (l) { var r = l.match(RX_FECHA); return r ? r : null; }) || t.match(RX_FECHA);
  if (fecha) { var y = fecha[3].length === 2 ? '20' + fecha[3] : fecha[3]; set('fecha', y + '-' + ('0' + fecha[2]).slice(-2) + '-' + ('0' + fecha[1]).slice(-2), /fecha/i.test(fecha.input || '') ? 0.95 : 0.7); }

  /* alícuota */
  var al = _buscar(lineas, /alicuota|tasa|porcentaje/, function (l) { var r = l.match(/(\d{1,2}(?:[.,]\d{1,4})?)\s*%/); return r ? lectorNum(r[1]) / 100 : null; });
  if (al != null) set('alic', al, 0.95);
  else { var rp = t.match(/(\d{1,2}(?:[.,]\d{1,4})?)\s*%/); if (rp) set('alic', lectorNum(rp[1]) / 100, 0.7); }

  /* importes */
  var ultimo = function (l) { var a = _montos(l); return a.length ? a[a.length - 1] : null; };
  set('importe', _buscar(lineas, /importe retenido|monto retenido|total retenido|retencion practicada|retencion efectuada|importe de la retencion|monto de la retencion|retenido \$|^retencion:|importe a retener/, ultimo), 0.95);
  set('base', _buscar(lineas, /base imponible|base de calculo|monto sujeto|importe sujeto|monto imponible|base sujeta|importe neto|monto del pago|importe pagado|importe de la operacion|monto de la operacion|base:/, ultimo), 0.95);

  /* lo que falta, calculado */
  if (R.importe == null && R.base != null && R.alic != null) set('importe', Math.round(R.base * R.alic * 100) / 100, 0.6);
  if (R.base == null && R.importe != null && R.alic) set('base', Math.round(R.importe / R.alic * 100) / 100, 0.6);
  if (R.alic == null && R.importe != null && R.base) set('alic', Math.round(R.importe / R.base * 10000) / 10000, 0.6);
  if (R.importe == null) { var todos = []; lineas.forEach(function (l) { todos = todos.concat(_montos(l)); }); if (todos.length) set('importe', Math.min.apply(null, todos), 0.5); }

  var campos = ['agente', 'cuitAgente', 'retenido', 'cuitRetenido', 'impuesto', 'jurisdiccion', 'numero', 'fecha', 'base', 'alic', 'importe'];
  campos.forEach(function (k) { if (R[k] == null) { R[k] = ''; C[k] = 0; } });
  if (R.impuesto !== 'IIBB') C.jurisdiccion = 1;
  return { campos: R, confianza: C, texto: t, vacio: t.replace(/\s/g, '').length < 40 };
}

/* Controles de una constancia suelta (no pertenece al lote): mismas reglas, sin OP */
function controlarSuelta(c, lote, padronAlic, origenRef) {
  var out = [];
  var dup = lote.filter(function (x) { return x.cuitAgente === c.cuitAgente && x.numero === c.numero; })[0];
  out.push({ k: 'dup', ok: !dup, txt: dup ? 'Duplicada: ya está en el lote (' + dup.id + ')' : 'Única en el lote' });
  out.push({ k: 'cuitA', ok: cuitValido(c.cuitAgente), txt: 'CUIT del agente ' + (c.cuitAgente || '—') + (cuitValido(c.cuitAgente) ? ': dígito verificador correcto' : ': dígito verificador incorrecto o falta') });
  out.push({ k: 'cuitR', ok: cuitValido(c.cuitRetenido), txt: 'CUIT del retenido ' + (c.cuitRetenido || '—') + (cuitValido(c.cuitRetenido) ? ': dígito verificador correcto' : ': dígito verificador incorrecto o falta') });
  var f = new Date(c.fecha + 'T12:00:00'), fok = !isNaN(f) && f <= new Date(Date.now() + 86400000);
  out.push({ k: 'per', ok: fok, lv: !fok, txt: fok ? 'Fecha válida (' + c.fecha.split('-').reverse().join('/') + ')' : 'Fecha ausente o futura' });
  var calc = c.base && c.alic ? Math.round(c.base * c.alic * 100) / 100 : null;
  var difC = calc == null ? null : Math.round((c.importe - calc) * 100) / 100;
  out.push({ k: 'cuenta', ok: calc != null && Math.abs(difC) <= Math.max(PARAM.tolerancia, c.importe * 0.001), lv: true,
    txt: calc == null ? 'No se puede recalcular: falta base o alícuota' : 'Base × alícuota = ' + calc.toLocaleString('es-AR', { minimumFractionDigits: 2 }) + (Math.abs(difC) <= Math.max(PARAM.tolerancia, c.importe * 0.001) ? ' (coincide)' : ' (diferencia ' + difC.toLocaleString('es-AR', { minimumFractionDigits: 2 }) + ')'), dif: difC });
  if (c.impuesto === 'IIBB' || c.impuesto === 'GAN') {
    var pa = padronAlic, nomRef = c.impuesto === 'GAN' ? 'Régimen' : (origenRef === 'padrón' ? 'Padrón' : 'Alícuota de referencia');
    if (pa == null || pa === '') out.push({ k: 'alic', ok: false, lv: true, txt: 'Sin alícuota de referencia para ' + (c.jurisdiccion || 'la jurisdicción') });
    else {
      var esp = Math.round(c.base * pa * 100) / 100, d = Math.round((c.importe - esp) * 100) / 100;
      out.push({ k: 'alic', ok: Math.abs(d) <= PARAM.tolerancia, lv: true, esperado: esp, dif: d,
        txt: Math.abs(d) <= PARAM.tolerancia ? 'Alícuota igual a la de referencia (' + nomRef.toLowerCase() + ' ' + (pa * 100).toFixed(2) + '%)' : nomRef + ' ' + (pa * 100).toFixed(2) + '% → correspondía ' + esp.toLocaleString('es-AR', { minimumFractionDigits: 2 }) + ' (' + (d > 0 ? 'retenido de más ' : 'retenido de menos ') + Math.abs(d).toLocaleString('es-AR', { minimumFractionDigits: 2 }) + ')' });
    }
  }
  out.push({ k: 'cta', ok: !!PARAM.cuentas[c.impuesto], txt: 'Cuenta: ' + (PARAM.cuentas[c.impuesto] || 'falta el impuesto') });
  return out;
}

/* Control de coherencia de lo leído: el importe retenido nunca puede parecerse a la base.
 * Si el lector (local o LLM) tomó la base como importe, se recalcula base × alícuota y se marca para confirmar. */
function sanearLectura(c, conf) {
  var notas = [];
  var b = Number(c.base) || 0, i = Number(c.importe) || 0, a = Number(c.alic) || 0;
  if (a > 0.2) { c.alic = a = a / 100; notas.push('alícuota leída como porcentaje entero: se pasó a fracción'); conf.alic = Math.min(conf.alic || 1, 0.6); }
  if (b > 0 && i > 0 && a > 0 && i > b * 0.25) {
    var nuevo = Math.round(b * a * 100) / 100;
    if (Math.abs(i - b) / b < 0.05 || i > b) { c.base = Math.max(b, i); nuevo = Math.round(c.base * a * 100) / 100; }
    notas.push('el importe leído (' + i.toLocaleString('es-AR', { minimumFractionDigits: 2 }) + ') se parece a la base: se usa base × alícuota = ' + nuevo.toLocaleString('es-AR', { minimumFractionDigits: 2 }));
    c.importe = nuevo; conf.importe = 0.6;
  } else if (!b && i > 0 && a > 0) { c.base = Math.round(i / a * 100) / 100; conf.base = 0.6; }
  return notas;
}

if (typeof module !== 'undefined') module.exports = { sanearLectura: sanearLectura, leerConstanciaTexto: leerConstanciaTexto, lectorNum: lectorNum, controlarSuelta: controlarSuelta };
