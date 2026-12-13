/* Retenciones + Conciliación · AI-Q — reglas de negocio
 *
 * Todo lo que es número o decisión sale de acá, no del LLM.
 * El LLM solo lee la constancia y devuelve los campos con su confianza.
 * Estas mismas funciones van en los nodos de código del orquestador:
 * si se cambia una regla, cambiarla en los dos lados.
 *
 * Parámetros de ejemplo (alícuotas, mínimos, cuentas): se reemplazan
 * por los vigentes y el plan de cuentas de cada cliente.
 */
var PARAM = {
  tolerancia: 1,             // $ de diferencia aceptada por redondeo
  confianzaMin: 0.85,        // debajo de esto la lectura la confirma una persona
  periodo: '2026-12',        // período abierto
  padronIIBB: {              // alícuota que nos corresponde según padrón de cada jurisdicción (ejemplo)
    'Buenos Aires': 0.0175, 'CABA': 0.015, 'Córdoba': 0.03, 'Santa Fe': 0.02
  },
  // Alícuota básica de referencia de retención IIBB por jurisdicción (ejemplo editable; se reemplaza por el padrón de cada cliente)
  alicBaseIIBB: {
    'Buenos Aires': 0.0175, 'CABA': 0.015, 'Córdoba': 0.03, 'Santa Fe': 0.02, 'Mendoza': 0.025, 'Tucumán': 0.025,
    'Entre Ríos': 0.0225, 'Salta': 0.026, 'Neuquén': 0.02, 'Misiones': 0.0331, 'Chubut': 0.02, 'Corrientes': 0.0225,
    'San Juan': 0.02, 'Río Negro': 0.02, 'Jujuy': 0.02, 'La Pampa': 0.02, 'San Luis': 0.02, 'Santiago del Estero': 0.02,
    'Chaco': 0.025, 'Formosa': 0.02, 'Catamarca': 0.02, 'La Rioja': 0.02, 'Santa Cruz': 0.02, 'Tierra del Fuego': 0.02,
    _general: 0.02
  },
  ganancias: {               // régimen de retención de Ganancias (ejemplo, por pago)
    bienes: { alic: 0.02, minimo: 224000, nombre: 'Bienes de cambio' },
    servicios: { alic: 0.02, minimo: 67170, nombre: 'Locaciones y servicios' }
  },
  ivaPctSobreIVA: 0.5,       // retención de IVA como % del IVA facturado (ejemplo)
  cuentas: {
    IIBB: '1.1.4.03 Retenciones IIBB sufridas',
    GAN: '1.1.4.01 Retenciones Ganancias sufridas',
    IVA: '1.1.4.02 Retenciones IVA sufridas'
  }
};

function redondear(n) { return Math.round(n * 100) / 100; }

/* Alícuota de referencia para una constancia suelta: padrón del cliente, si no la básica de la jurisdicción */
function alicReferencia(c) {
  if (c.impuesto === 'IIBB') {
    if (PARAM.padronIIBB[c.jurisdiccion] != null) return { alic: PARAM.padronIIBB[c.jurisdiccion], origen: 'padrón' };
    return { alic: PARAM.alicBaseIIBB[c.jurisdiccion] != null ? PARAM.alicBaseIIBB[c.jurisdiccion] : PARAM.alicBaseIIBB._general, origen: 'básica de referencia' };
  }
  if (c.impuesto === 'GAN') return { alic: PARAM.ganancias.bienes.alic, origen: 'régimen general' };
  return null;
}

/* CUIT: dígito verificador módulo 11 */
function cuitValido(cuit) {
  var d = String(cuit || '').replace(/\D/g, '');
  if (d.length !== 11) return false;
  var w = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2], s = 0;
  for (var i = 0; i < 10; i++) s += +d[i] * w[i];
  var v = 11 - (s % 11); if (v === 11) v = 0; if (v === 10) return false;
  return v === +d[10];
}

/* Retención esperada según la factura y el régimen */
function retencionEsperada(c, op) {
  var neto = op.neto;
  if (c.impuesto === 'IIBB') {
    var a = PARAM.padronIIBB[c.jurisdiccion];
    return a == null ? null : { base: neto, alic: a, importe: redondear(neto * a), regla: 'padrón ' + c.jurisdiccion + ' ' + (a * 100).toFixed(2) + '%' };
  }
  if (c.impuesto === 'GAN') {
    var r = PARAM.ganancias[op.tipo] || PARAM.ganancias.bienes;
    var base = Math.max(0, neto - r.minimo);
    return { base: base, alic: r.alic, importe: redondear(base * r.alic), regla: r.nombre + ': (neto − mínimo ' + r.minimo.toLocaleString('es-AR') + ') × ' + (r.alic * 100) + '%' };
  }
  if (c.impuesto === 'IVA') {
    return { base: op.iva, alic: PARAM.ivaPctSobreIVA, importe: redondear(op.iva * PARAM.ivaPctSobreIVA), regla: (PARAM.ivaPctSobreIVA * 100) + '% del IVA facturado' };
  }
  return null;
}

/* Controles de una constancia ya leída. vistos = set de claves ya cargadas. */
function controlarConstancia(c, ctx) {
  var op = ctx.ops[c.op], out = [], esp = op ? retencionEsperada(c, op) : null;
  var clave = c.cuitAgente + '|' + c.impuesto + '|' + c.numero;
  var dup = ctx.vistos[clave];
  out.push({ k: 'dup', ok: !dup, txt: dup ? 'Duplicada: ya entró por ' + dup : 'Única (agente + número de constancia)' });
  if (!dup) ctx.vistos[clave] = c.origen;
  out.push({ k: 'cuitA', ok: cuitValido(c.cuitAgente) && (!op || op.cuit === c.cuitAgente), txt: 'CUIT del agente válido y coincide con el cliente' });
  out.push({ k: 'cuitR', ok: c.cuitRetenido === ctx.nuestroCuit, txt: 'CUIT del retenido es el nuestro' });
  out.push({ k: 'per', ok: String(c.fecha).slice(0, 7) === PARAM.periodo, txt: 'Fecha dentro del período abierto' });
  out.push({ k: 'conf', ok: c.confianza >= PARAM.confianzaMin, lv: c.confianza < PARAM.confianzaMin, txt: 'Lectura con confianza ' + Math.round(c.confianza * 100) + '%' });
  if (esp) {
    var dif = redondear(c.importe - esp.importe);
    out.push({ k: 'alic', ok: Math.abs(dif) <= PARAM.tolerancia, lv: Math.abs(dif) > PARAM.tolerancia, dif: dif, esperado: esp.importe, regla: esp.regla,
      txt: Math.abs(dif) <= PARAM.tolerancia ? 'Importe recalculado: ' + esp.regla : 'No coincide con ' + esp.regla });
  }
  out.push({ k: 'cta', ok: !!PARAM.cuentas[c.impuesto], txt: 'Cuenta: ' + (PARAM.cuentas[c.impuesto] || '—') });
  return { controles: out, duplicada: !!dup, esperado: esp };
}

/* Conciliación de una orden de pago contra sus constancias.
 * facturado = transferido + Σ retenciones. Cada retención del detalle de la OP
 * tiene que tener su constancia (mismo impuesto, jurisdicción e importe).        */
function conciliarOP(op, constancias) {
  var cs = constancias.filter(function (c) { return c.op === op.id && !c.duplicada; });
  var usadas = {}, lineas = [], excepciones = [];
  op.retenciones.forEach(function (r) {
    var m = null;
    cs.forEach(function (c) {
      if (m || usadas[c.id]) return;
      if (c.impuesto === r.impuesto && (c.jurisdiccion || '') === (r.jurisdiccion || '')) m = c;
    });
    if (m) usadas[m.id] = 1;
    var dif = m ? redondear(m.importe - r.importe) : null;
    lineas.push({ ret: r, constancia: m, dif: dif });
    if (!m) excepciones.push({ tipo: 'falta', op: op.id, ret: r, monto: r.importe });
    else if (Math.abs(dif) > PARAM.tolerancia) excepciones.push({ tipo: 'lectura', op: op.id, ret: r, constancia: m, monto: dif });
    else if (m.check && m.check.esperado && Math.abs(m.importe - m.check.esperado.importe) > PARAM.tolerancia)
      excepciones.push({ tipo: 'alicuota', op: op.id, ret: r, constancia: m, monto: redondear(m.importe - m.check.esperado.importe) });
  });
  var sumaConst = cs.reduce(function (s, c) { return s + (usadas[c.id] ? c.importe : 0); }, 0);
  var sumaOP = op.retenciones.reduce(function (s, r) { return s + r.importe; }, 0);
  var saldo = redondear(op.total - op.transferido - sumaConst);
  return {
    op: op, lineas: lineas, excepciones: excepciones,
    sumaConstancias: redondear(sumaConst), sumaRetOP: redondear(sumaOP), saldo: saldo,
    balancea: Math.abs(op.total - op.transferido - sumaOP) <= PARAM.tolerancia,
    estado: excepciones.length ? 'excepcion' : 'conciliada'
  };
}

/* Créditos fiscales y asiento resumido del lote */
function resumenLote(constancias) {
  var porCuenta = {}, total = 0;
  constancias.forEach(function (c) {
    if (c.duplicada || c.estado === 'pendiente') return;
    var k = c.impuesto + (c.jurisdiccion ? ' · ' + c.jurisdiccion : '');
    porCuenta[k] = porCuenta[k] || { impuesto: c.impuesto, jurisdiccion: c.jurisdiccion, cuenta: PARAM.cuentas[c.impuesto], importe: 0, n: 0 };
    porCuenta[k].importe = redondear(porCuenta[k].importe + c.importe); porCuenta[k].n++;
    total = redondear(total + c.importe);
  });
  return { lineas: Object.keys(porCuenta).sort().map(function (k) { return porCuenta[k]; }), total: total };
}

/* El número: horas por mes, manual vs. con la solución */
function elNumero(p) {
  var manualMin = p.constancias * p.minManual + p.ops * p.minOPManual;
  var excep = Math.round(p.constancias * p.pctExcep);
  var aiqMin = p.lotes * p.minRevisionLote + excep * p.minExcep;
  return {
    manualH: manualMin / 60, aiqH: aiqMin / 60, ahorroH: (manualMin - aiqMin) / 60,
    excepciones: excep, pct: manualMin ? (manualMin - aiqMin) / manualMin : 0,
    ahorroAnualUSD: (manualMin - aiqMin) / 60 * 12 * p.costoHora
  };
}

if (typeof module !== 'undefined') module.exports = { PARAM: PARAM, alicReferencia: alicReferencia, cuitValido: cuitValido, retencionEsperada: retencionEsperada, controlarConstancia: controlarConstancia, conciliarOP: conciliarOP, resumenLote: resumenLote, elNumero: elNumero };
