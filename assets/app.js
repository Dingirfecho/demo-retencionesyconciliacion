/* Demo Retenciones + Conciliación · AI-Q — interfaz y recorrido */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function sleep(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

var Q = new URLSearchParams(location.search);
var S = { lang: Q.get('lang') === 'en' ? 'en' : 'es', step: 0, auto: false, done: {}, res: {}, cur: 'C01' };
var TOK = 0;
function T(es, en) { return S.lang === 'en' ? en : es; }
function ars(n) {
  n = Number(n) || 0; var dec = Math.abs(n % 1) > 0.001 ? 2 : 0;
  return S.lang === 'en' ? 'ARS ' + n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: 2 })
    : '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: 2 });
}
function pct(a) { return (a * 100).toLocaleString(S.lang === 'en' ? 'en-US' : 'es-AR', { maximumFractionDigits: 2 }) + '%'; }
function nfmt(n, d) { return Number(n).toLocaleString(S.lang === 'en' ? 'en-US' : 'es-AR', { maximumFractionDigits: d || 0 }); }
function dia(iso) { var p = iso.split('-'); return p[2] + '/' + p[1]; }
async function w(ms, tok) { await sleep(ms); return tok === TOK; }

/* ── nombres ── */
var IMP = { IIBB: { es: 'Ingresos Brutos', en: 'Gross income tax (IIBB)' }, GAN: { es: 'Ganancias', en: 'Income tax' }, IVA: { es: 'IVA', en: 'VAT' } };
var ORG = { 'Buenos Aires': 'ARBA', CABA: 'AGIP', 'Córdoba': 'DGR Córdoba', 'Santa Fe': 'API Santa Fe' };
function impNom(c) { return T(IMP[c.impuesto].es, IMP[c.impuesto].en) + (c.jurisdiccion ? ' · ' + c.jurisdiccion : ''); }
function impCorto(c) { return (c.impuesto === 'GAN' ? T('Ganancias', 'Income') : c.impuesto) + (c.jurisdiccion ? ' ' + (ORG[c.jurisdiccion] || c.jurisdiccion) : ''); }
function opById(id) { return OPS.filter(function (o) { return o.id === id; })[0]; }
function cById(id) { return CONSTANCIAS.filter(function (c) { return c.id === id; })[0]; }

/* ── cálculo (todo sale de logic.js) ── */
var CONC = {};
CONSTANCIAS.forEach(function (c) {
  c.leido = c.importe;                                 // lo que leyó el LLM
  if (c.impuesto === 'GAN') c.base = Math.round(c.importe / c.alic * 100) / 100;
});
function calcular() {
  var ctx = { ops: {}, vistos: {}, nuestroCuit: EMPRESA.cuit };
  OPS.forEach(function (o) { ctx.ops[o.id] = o; });
  CONSTANCIAS.forEach(function (c) { c.check = controlarConstancia(c, ctx); c.duplicada = c.check.duplicada; });
  OPS.forEach(function (o) { CONC[o.id] = conciliarOP(o, CONSTANCIAS); });
}
calcular();
var EXC_INI = [];
OPS.forEach(function (o) { CONC[o.id].excepciones.forEach(function (e) { EXC_INI.push(e); }); });

function estadoOP(id) {
  var r = S.res[id], k = CONC[id];
  if (k.estado === 'conciliada' && !r) return { c: 'ok', t: T('Conciliada', 'Reconciled') };
  if (r === 'reclamo') return { c: 'ok', t: T('Conciliada · reclamo', 'Reconciled · claim') };
  if (r === 'aceptar') return { c: 'ok', t: T('Conciliada', 'Reconciled') };
  if (r === 'pedido') return { c: 'bl', t: T('Constancia pedida', 'Certificate requested') };
  if (r === 'confirmado') return { c: 'ok', t: T('Conciliada', 'Reconciled') };
  return { c: 'wr', t: T('Excepción', 'Exception') };
}

/* ── pasos ── */
var STEPS = [
  { k: 'intro', n: '00', es: 'Inicio', en: 'Start', hold: 7000 },
  { k: 'rec', n: '01', es: 'Recepción', en: 'Intake', hold: 2500 },
  { k: 'lec', n: '02', es: 'Lectura', en: 'Reading', hold: 2000 },
  { k: 'ctl', n: '03', es: 'Controles', en: 'Checks', hold: 3500 },
  { k: 'con', n: '04', es: 'Conciliación', en: 'Reconciliation', hold: 4000 },
  { k: 'exc', n: '05', es: 'Excepciones', en: 'Exceptions', hold: 2000 },
  { k: 'res', n: '06', es: 'Resultado', en: 'Result', hold: 9000 },
  { k: 'num', n: '§', es: 'El número', en: 'The number', hold: 9000 }
];
function cap(es, en, tag) {
  $('#cap-tag').textContent = tag || (STEPS[S.step].n + ' · ' + T(STEPS[S.step].es, STEPS[S.step].en));
  $('#cap-txt').textContent = T(es, en);
}
function pintarNav() {
  $('#steps').innerHTML = STEPS.map(function (s, i) {
    return '<button data-i="' + i + '" class="' + (i === S.step ? 'on ' : '') + (S.done[i] ? 'done' : '') + '"><span class="n">' + s.n + '</span>' + T(s.es, s.en) + '</button>';
  }).join('');
  $$('#steps button').forEach(function (b) { b.onclick = function () { parar(); ir(+b.dataset.i, true); }; });
  $('#b-prev span').textContent = T('Anterior', 'Back');
  $('#b-next span').textContent = T('Siguiente', 'Next');
  $('#b-play').firstChild.textContent = S.auto ? '❚❚ ' : '▶ ';
  $('#b-play span').textContent = S.auto ? T('Pausar recorrido', 'Pause walkthrough') : T('Recorrido automático (2 min)', 'Auto walkthrough (2 min)');
  $('#b-prev').disabled = S.step === 0; $('#b-next').disabled = S.step === STEPS.length - 1;
  $('#prog').style.width = ((S.step) / (STEPS.length - 1) * 100) + '%';
}
function textosFijos() {
  document.documentElement.lang = S.lang === 'en' ? 'en' : 'es-AR';
  $('#h-sol').textContent = T('Retenciones + Conciliación', 'Withholdings + Reconciliation');
  $('#h-kick').textContent = T('Demo funcional · datos ficticios', 'Working demo · fictional data');
  $('#s1').textContent = T('IIBB · Ganancias · IVA', 'Gross income · Income tax · VAT');
  $('#s2').textContent = T('Orquestador + LLM · sobre el mail y el Drive que ya usan', 'Orchestrator + LLM · on top of existing email and Drive');
  $('#s3').textContent = T('Una persona aprueba lo dudoso', 'A person approves the exceptions');
  $('#f1').textContent = T('AI-Q · soluciones listas para instalar sobre orquestador + LLM', 'AI-Q · ready-to-install solutions on orchestrator + LLM');
  $('#f2').textContent = T('Empresas, CUIT y montos ficticios · no se envían mails reales', 'Fictional companies, tax IDs and amounts · no real emails are sent');
  $$('.lang button').forEach(function (b) { b.classList.toggle('on', b.dataset.l === S.lang); });
}
async function ir(i, animar) {
  var tok = ++TOK; S.step = i; pintarNav();
  var st = $('#stage'); st.innerHTML = ''; window.scrollTo({ top: 0 });
  await RENDER[STEPS[i].k](st, tok, animar);
  if (tok !== TOK) return false;
  S.done[i] = true; pintarNav();
  return true;
}

/* ════ 00 · Inicio ════ */
var RENDER = {};
RENDER.intro = async function (st, tok) {
  cap('Una empresa argentina cobra 8 órdenes de pago con 18 constancias de retención. Veamos cómo AI-Q las concilia sola.',
    'An Argentine company collects 8 customer payments that come with 18 tax-withholding certificates. Watch AI-Q reconcile them on its own.');
  st.innerHTML = '<div class="hero"><div><div class="kicker">' + T('§ 00 · El problema', '§ 00 · The problem') + '</div>' +
    '<h2>' + T('Cada cobro llega <span class="acc">neto de retenciones</span>. Alguien tiene que conciliarlo.', 'Every customer payment arrives <span class="acc">net of tax withholdings</span>. Someone has to reconcile it.') + '</h2>' +
    '<p class="lead">' + T('En Argentina, los clientes grandes retienen Ingresos Brutos, Ganancias e IVA al pagar y mandan una constancia por cada retención: por mail, en PDF, en foto o en una carpeta compartida. Cobranzas las descarga, las lee, las carga y las cruza a mano contra cada orden de pago. Si falta una constancia o la alícuota está mal, la empresa pierde crédito fiscal.',
      'In Argentina, large customers withhold gross-income tax, income tax and VAT when they pay, and send one certificate per withholding: by email, as a PDF, a phone photo or in a shared folder. The collections team downloads, reads, keys in and matches each one by hand against the payment order. A missing certificate or a wrong rate means lost tax credit.') + '</p>' +
    '<div class="sim"><span class="acc">●</span> ' + T('El LLM solo <b>lee</b>. Importes, alícuotas y conciliación los calculan <b>reglas fijas y auditables</b>, y lo dudoso lo aprueba una persona.', 'The LLM only <b>reads</b>. Amounts, rates and matching are computed by <b>fixed, auditable rules</b>, and a person approves anything uncertain.') + '</div></div>' +
    '<div><div class="cd"><div class="ch k"><span>' + T('Lote de esta demo', 'This demo batch') + '</span><span>' + T('diciembre 2026', 'December 2026') + '</span></div><div class="cb">' +
    '<div class="row"><span class="k">' + T('Empresa', 'Company') + '</span><span class="v">' + EMPRESA.nombre + '</span></div>' +
    '<div class="row"><span class="k">' + T('Clientes que retienen', 'Withholding customers') + '</span><span class="v">' + Object.keys(CLIENTES).length + '</span></div>' +
    '<div class="row"><span class="k">' + T('Órdenes de pago', 'Payment orders') + '</span><span class="v">' + OPS.length + '</span></div>' +
    '<div class="row"><span class="k">' + T('Constancias recibidas', 'Certificates received') + '</span><span class="v">' + CONSTANCIAS.length + '</span></div>' +
    '<div class="row"><span class="k">' + T('Impuestos', 'Taxes') + '</span><span class="v">IIBB (4 ' + T('jurisdicciones', 'provinces') + ') · ' + T('Ganancias', 'Income tax') + ' · ' + T('IVA', 'VAT') + '</span></div>' +
    '</div></div>' +
    '<div class="pipe" style="margin-top:14px"><span><b>01</b>' + T('Recepción', 'Intake') + '</span><span><b>02</b>' + T('Lectura (LLM)', 'Reading (LLM)') + '</span><span><b>03</b>' + T('Controles', 'Checks') + '</span><span><b>04</b>' + T('Conciliación', 'Reconciliation') + '</span><span><b>05</b>' + T('Excepciones', 'Exceptions') + '</span><span><b>06</b>' + T('Resultado', 'Result') + '</span></div>' +
    '<div class="btnrow" style="margin-top:16px"><button class="btn pri" id="go1">' + T('Procesar el lote →', 'Process the batch →') + '</button></div></div></div>';
  $('#go1').onclick = function () { ir(1, true); };
};

/* ════ 01 · Recepción ════ */
RENDER.rec = async function (st, tok, animar) {
  cap('Las constancias llegan por mail o a la carpeta compartida, en PDF o en foto. El orquestador las toma solas, a cualquier hora.',
    'Certificates arrive by email or in a shared folder, as PDFs or phone photos. The orchestrator picks them up by itself, 24/7.');
  var mails = [], files = [];
  OPS.forEach(function (o) {
    var cs = CONSTANCIAS.filter(function (c) { return c.op === o.id && c.origen === 'mail'; });
    if (cs.length) mails.push({ o: o, cs: cs });
    CONSTANCIAS.forEach(function (c) { if (c.op === o.id && c.origen === 'carpeta') files.push(c); });
  });
  function fname(c) { return impCorto(c).replace(/\s+/g, '_') + '_' + c.numero.split(' ').pop() + (c.formato === 'Foto' ? '.jpg' : '.pdf'); }
  st.innerHTML = '<div class="kicker">' + T('§ 01 · Recepción', '§ 01 · Intake') + '</div><h2 class="stitle">' + T('Todo entra solo: mail, carpeta y órdenes de pago', 'Everything comes in on its own: email, folder and payment orders') + '</h2>' +
    '<div class="grid3" style="margin-top:14px">' +
    '<div class="cd inb"><div class="ch k"><span>✉ ' + EMPRESA.casilla + '</span><span id="n-m">0</span></div><div class="lst" id="l-m"></div></div>' +
    '<div class="cd inb"><div class="ch k"><span>📁 ' + T('Carpeta compartida', 'Shared folder') + '</span><span id="n-f">0</span></div><div class="note" style="padding:6px 10px">' + EMPRESA.carpeta + '</div><div class="lst" id="l-f"></div></div>' +
    '<div class="cd inb"><div class="ch k"><span>⇄ ' + T('Órdenes de pago (ERP / cobranzas)', 'Payment orders (ERP / collections)') + '</span><span id="n-o">0</span></div><div class="lst" id="l-o"></div></div></div>' +
    '<div class="grid3" style="margin-top:14px"><div class="kpi"><div class="l">' + T('Constancias recibidas', 'Certificates received') + '</div><div class="v counter" id="k-c">0</div></div>' +
    '<div class="kpi"><div class="l">' + T('Órdenes de pago a conciliar', 'Payment orders to reconcile') + '</div><div class="v counter" id="k-o">0</div></div>' +
    '<div class="kpi"><div class="l">' + T('Formato', 'Format') + '</div><div class="v" style="font-size:18px;margin-top:10px">PDF · ' + T('foto', 'photo') + ' · ' + T('cuerpo del mail', 'email body') + '</div></div></div>';
  var lm = $('#l-m'), lf = $('#l-f'), lo = $('#l-o');
  var eventos = [];
  OPS.forEach(function (o) {
    eventos.push(function () { lo.insertAdjacentHTML('beforeend', '<div class="it"><span class="ic">⇄</span><div><b>OP ' + o.numero + '</b> · ' + esc(o.cliente) + '<div class="s">' + T('Facturado', 'Invoiced') + ' ' + ars(o.total) + ' · ' + T('transferido', 'paid') + ' ' + ars(o.transferido) + '</div></div></div>'); return 'o'; });
    mails.filter(function (m) { return m.o === o; }).forEach(function (m) {
      eventos.push(function () { lm.insertAdjacentHTML('beforeend', '<div class="it"><span class="ic">✉</span><div><b>' + CLIENTES[o.cli].mail + '</b><div>' + T('Retenciones OP ', 'Withholdings PO ') + o.numero + '</div><div>' + m.cs.map(function (c) { return '<span class="att">' + (c.formato === 'Foto' ? '📷 ' : '📄 ') + fname(c) + '</span>'; }).join('') + '</div><div class="s">' + dia(o.fecha) + '</div></div></div>'); return m.cs.length; });
    });
    files.filter(function (c) { return c.op === o.id; }).forEach(function (c) {
      eventos.push(function () { lf.insertAdjacentHTML('beforeend', '<div class="it"><span class="ic">📄</span><div>' + fname(c) + '<div class="s">' + esc(o.cliente) + ' · ' + dia(c.fecha) + '</div></div></div>'); return 1; });
    });
  });
  var nc = 0, no = 0;
  for (var i = 0; i < eventos.length; i++) {
    var r = eventos[i]();
    if (r === 'o') no++; else nc += r;
    $('#k-c').textContent = nc; $('#k-o').textContent = no;
    $('#n-m').textContent = lm.children.length; $('#n-f').textContent = lf.children.length; $('#n-o').textContent = lo.children.length;
    [lm, lf, lo].forEach(function (l) { l.scrollTop = l.scrollHeight; });
    var all = $$('.inb .it:not(.in)'); all.forEach(function (e) { requestAnimationFrame(function () { e.classList.add('in'); }); });
    if (animar && !(await w(420, tok))) return;
  }
};

/* ════ 02 · Lectura ════ */
function docHtml(c) {
  var o = opById(c.op), foto = c.formato === 'Foto';
  var titulo = c.impuesto === 'IIBB' ? T('Constancia de retención · Ingresos Brutos', 'Withholding certificate · Gross income tax') :
    c.impuesto === 'GAN' ? T('Certificado de retención · Impuesto a las Ganancias', 'Withholding certificate · Income tax') : T('Certificado de retención · IVA', 'Withholding certificate · VAT');
  var org = c.impuesto === 'IIBB' ? ORG[c.jurisdiccion] : c.impuesto === 'GAN' ? 'SICORE' : 'SIRE';
  var imp = foto ? '$ 1<span style="filter:blur(1.4px)">6</span>.450,00' : '$ ' + c.importe.toLocaleString('es-AR', { minimumFractionDigits: 2 });
  var f = [
    ['ag', T('Agente de retención', 'Withholding agent'), c.agente], ['cuitA', 'CUIT', c.cuitAgente],
    ['ret', T('Sujeto retenido', 'Withheld party'), EMPRESA.nombre], ['cuitR', 'CUIT', c.cuitRetenido],
    ['nro', T('Nº de constancia', 'Certificate no.'), c.numero], ['fecha', T('Fecha', 'Date'), c.fecha.split('-').reverse().join('/')],
    ['op', T('Comprobante', 'Payment order'), 'OP ' + o.numero], ['base', T('Base imponible', 'Taxable base'), '$ ' + c.base.toLocaleString('es-AR', { minimumFractionDigits: 2 })],
    ['alic', T('Alícuota', 'Rate'), (c.alic * 100).toLocaleString('es-AR', { minimumFractionDigits: 2 }) + (c.impuesto === 'IVA' ? '% ' + T('del IVA', 'of VAT') : '%')],
    ['imp', T('Importe retenido', 'Amount withheld'), imp]
  ];
  return '<div class="doc' + (foto ? ' foto' : '') + '"><div class="org">' + org + '<br>' + c.formato + '</div><h4>' + titulo + '</h4>' +
    f.map(function (x) { return '<div class="f" data-f="' + x[0] + '"><span>' + x[1] + '</span><b>' + x[2] + '</b></div>'; }).join('') +
    '<div class="sello">' + esc(c.agente.split(' ').slice(0, 2).join(' ')) + '<br>' + T('Tesorería', 'Treasury') + '</div></div>';
}
function lecturaHtml(c) {
  var lo = c.confianza < PARAM.confianzaMin;
  var rows = [[T('Agente', 'Agent'), c.agente], ['CUIT', c.cuitAgente], [T('Impuesto', 'Tax'), impNom(c)], [T('Constancia', 'Certificate'), c.numero],
    [T('Fecha', 'Date'), dia(c.fecha)], ['OP', opById(c.op).numero], [T('Base', 'Base'), ars(c.base)], [T('Alícuota', 'Rate'), pct(c.alic)]];
  return rows.map(function (r) { return '<div class="row"><span class="k">' + r[0] + '</span><span class="v">' + esc(r[1]) + ' <span class="conf"><i style="width:' + (96 + (r[0].length % 4)) + '%"></i></span></span></div>'; }).join('') +
    '<div class="row"><span class="k">' + T('Importe', 'Amount') + '</span><span class="v"><b>' + ars(c.leido) + '</b> <span class="conf' + (lo ? ' lo' : '') + '"><i style="width:' + Math.round(c.confianza * 100) + '%"></i></span> ' + Math.round(c.confianza * 100) + '%</span></div>' +
    (lo ? '<div class="hall" style="border-color:var(--warn)"><div class="h"><span>' + T('Lectura dudosa', 'Uncertain reading') + '</span><span class="chip wr">' + T('a confirmar', 'to confirm') + '</span></div><div class="d">' + T('Foto con poca luz: el «6» puede ser «8». El LLM no adivina: lo marca para que lo confirme una persona.', 'Low-light photo: the "6" may be an "8". The LLM does not guess: it flags it for a person to confirm.') + '</div></div>' : '');
}
RENDER.lec = async function (st, tok, animar) {
  cap('El LLM lee cada constancia y extrae agente, CUIT, impuesto, jurisdicción, número, base, alícuota e importe, con su nivel de confianza.',
    'The LLM reads each certificate and extracts agent, tax ID, tax, province, number, base, rate and amount, each with a confidence score.');
  st.innerHTML = '<div class="kicker">' + T('§ 02 · Lectura', '§ 02 · Reading') + '</div><h2 class="stitle">' + T('El LLM lee cada constancia, en el formato que venga', 'The LLM reads every certificate, whatever the format') + '</h2>' +
    '<div class="grid2" style="margin-top:14px"><div id="doc"></div><div class="cd"><div class="ch ac"><span>' + T('Lo que extrajo el LLM', 'What the LLM extracted') + '</span><span id="l-id"></span></div><div class="cb" id="lect"></div></div></div>' +
    '<div class="chips" id="chips">' + CONSTANCIAS.map(function (c) { return '<span class="chip" data-c="' + c.id + '">' + c.id + ' · ' + impCorto(c) + '</span>'; }).join('') + '</div>';
  function mostrar(c) {
    S.cur = c.id; $('#doc').innerHTML = docHtml(c); $('#lect').innerHTML = lecturaHtml(c); $('#l-id').textContent = c.id + ' · ' + c.formato;
    $$('#chips .chip').forEach(function (x) { x.classList.toggle('cur', x.dataset.c === c.id); });
  }
  function marcar(c) { var ch = $('#chips .chip[data-c="' + c.id + '"]'); ch.classList.add(c.confianza < PARAM.confianzaMin ? 'wr' : 'ok'); }
  $$('#chips .chip').forEach(function (x) { x.onclick = function () { parar(); TOK++; var c = cById(x.dataset.c); mostrar(c); $$('.doc .f').forEach(function (f) { f.classList.add(f.dataset.f === 'imp' && c.confianza < PARAM.confianzaMin ? 'lw' : 'hl'); }); }; });
  if (!animar) { CONSTANCIAS.forEach(marcar); mostrar(cById(S.cur)); return; }
  for (var i = 0; i < CONSTANCIAS.length; i++) {
    var c = CONSTANCIAS[i]; mostrar(c);
    var fs = $$('.doc .f'), lento = i === 0, dud = c.confianza < PARAM.confianzaMin;
    $('#lect').style.opacity = .25;
    for (var j = 0; j < fs.length; j++) {
      fs[j].classList.add(fs[j].dataset.f === 'imp' && dud ? 'lw' : 'hl');
      if (!(await w(lento ? 230 : dud ? 120 : 45, tok))) return;
    }
    $('#lect').style.opacity = 1; marcar(c);
    if (dud) cap('Foto con poca luz: el LLM duda del importe (62%). No adivina: lo deja marcado para que lo confirme una persona.', 'Low-light photo: the LLM is unsure of the amount (62%). It does not guess: it flags it for a person to confirm.');
    if (!(await w(lento ? 2600 : dud ? 4200 : 380, tok))) return;
    if (dud) cap('El LLM lee cada constancia y extrae agente, CUIT, impuesto, jurisdicción, número, base, alícuota e importe, con su nivel de confianza.', 'The LLM reads each certificate and extracts agent, tax ID, tax, province, number, base, rate and amount, each with a confidence score.');
  }
};

/* ════ 03 · Controles ════ */
RENDER.ctl = async function (st, tok, animar) {
  cap('Reglas fijas, no el LLM: dígito verificador del CUIT, duplicados, período y el importe recalculado con la alícuota del padrón o del régimen.',
    'Fixed rules, not the LLM: tax-ID check digit, duplicates, period, and the amount recomputed with the official registry rate or regime.');
  var cols = [['dup', T('Única', 'Unique')], ['cuitA', T('CUIT agente', 'Agent ID')], ['cuitR', T('Retenido', 'Withheld')], ['per', T('Período', 'Period')], ['conf', T('Lectura', 'Reading')], ['alic', T('Importe vs. regla', 'Amount vs rule')], ['cta', T('Cuenta', 'Account')]];
  st.innerHTML = '<div class="kicker">' + T('§ 03 · Controles', '§ 03 · Checks') + '</div><h2 class="stitle">' + T('Cada constancia pasa 7 controles con reglas auditables', 'Every certificate goes through 7 auditable rule checks') + '</h2>' +
    '<p class="sdesc">' + T('Alícuotas de padrón: ARBA 1,75% · AGIP 1,50% · Córdoba 3,00% · Santa Fe 2,00%. Ganancias: 2% sobre el excedente del mínimo. IVA: 50% del IVA facturado. <span class="muted">(Parámetros de ejemplo: se cargan los vigentes de cada cliente.)</span>',
      'Registry rates: Buenos Aires 1.75% · CABA 1.50% · Córdoba 3.00% · Santa Fe 2.00%. Income tax: 2% over the exempt minimum. VAT: 50% of invoiced VAT. <span class="muted">(Sample parameters: each client loads its current ones.)</span>') + '</p>' +
    '<div class="tw" style="margin-top:12px"><table class="tight"><thead><tr><th>' + T('Constancia', 'Certificate') + '</th><th>' + T('Cliente', 'Customer') + '</th><th style="text-align:right">' + T('Importe', 'Amount') + '</th>' +
    cols.map(function (c) { return '<th style="text-align:center">' + c[1] + '</th>'; }).join('') + '<th>' + T('Resultado', 'Result') + '</th></tr></thead><tbody>' +
    CONSTANCIAS.map(function (c) {
      var ch = {}; c.check.controles.forEach(function (x) { ch[x.k] = x; });
      var res = c.duplicada ? '<span class="chip">' + T('Duplicada · descartada', 'Duplicate · discarded') + '</span>' :
        c.check.controles.some(function (x) { return !x.ok; }) ? '<span class="chip wr">' + T('A revisar', 'To review') + '</span>' : '<span class="chip ok">OK</span>';
      return '<tr class="' + (animar ? 'hid ' : '') + (c.duplicada ? 'dupr' : '') + '" data-c="' + c.id + '"><td><b>' + c.id + '</b> · ' + impCorto(c) + '</td><td>' + esc(c.agente) + '</td><td style="text-align:right">' + ars(c.leido) + '</td>' +
        cols.map(function (k) { var x = ch[k[0]]; if (!x) return '<td></td>'; var cl = x.ok ? 'ok' : x.lv ? 'lv' : 'no'; return '<td class="ck ' + cl + '" title="' + esc(x.txt) + '">' + (x.ok ? '✓' : x.lv ? '!' : '✗') + '</td>'; }).join('') +
        '<td>' + res + '</td></tr>';
    }).join('') + '</tbody></table></div><div id="ctl-sum" style="margin-top:12px"></div>';
  var trs = $$('tbody tr');
  for (var i = 0; animar && i < trs.length; i++) {
    trs[i].classList.remove('hid'); trs[i].classList.add('flash'); trs[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    var c = cById(trs[i].dataset.c);
    if (c.duplicada) cap('La misma constancia llegó por mail y por la carpeta: se carga una sola vez. Cero cargas duplicadas.', 'The same certificate arrived by email and in the folder: it is loaded only once. Zero duplicate entries.');
    else if (c.id === 'C03') cap('Supermercados Nuevo Sol retuvo IIBB CABA al 3%, pero según el padrón nos corresponde 1,5%: queda marcada.', 'Supermercados Nuevo Sol withheld CABA gross-income tax at 3%, but the registry rate is 1.5%: flagged.');
    else if (c.id === 'C12') cap('La lectura dudosa del importe no pasa el control: no coincide con la regla y queda para confirmar.', 'The uncertain amount fails the check: it does not match the rule and is held for confirmation.');
    var dur = (c.duplicada || c.id === 'C03' || c.id === 'C12') ? 2600 : 330;
    if (!(await w(dur, tok))) return;
  }
  var ok = CONSTANCIAS.filter(function (c) { return !c.duplicada && c.check.controles.every(function (x) { return x.ok; }); }).length;
  var dup = CONSTANCIAS.filter(function (c) { return c.duplicada; }).length;
  $('#ctl-sum').innerHTML = '<div class="btnrow"><span class="chip ok">' + ok + ' OK</span><span class="chip">' + dup + ' ' + T('duplicada descartada', 'duplicate discarded') + '</span><span class="chip wr">' + (CONSTANCIAS.length - ok - dup) + ' ' + T('a revisar', 'to review') + '</span></div>';
};

/* ════ 04 · Conciliación ════ */
function opCard(o) {
  var k = CONC[o.id], e = estadoOP(o.id);
  var cls = e.c === 'ok' ? 'ok' : e.c === 'wr' ? 'ex' : '';
  var lin = k.lineas.map(function (l) {
    var c = l.constancia, s;
    if (!c) s = '<span class="ck ' + (S.res[o.id] ? 'lv' : 'no') + '">' + (S.res[o.id] ? T('pedida', 'requested') : '✗ ' + T('sin constancia', 'no certificate')) + '</span>';
    else if (Math.abs(l.dif) > PARAM.tolerancia) s = '<span class="ck ' + (S.res[o.id] ? 'ok' : 'lv') + '">' + (S.res[o.id] ? '✓ ' + c.id : '≠ ' + c.id + ' (' + ars(l.dif) + ')') + '</span>';
    else if (c.check.esperado && Math.abs(c.importe - c.check.esperado.importe) > PARAM.tolerancia && !S.res[o.id]) s = '<span class="ck lv">! ' + c.id + ' ' + T('alícuota', 'rate') + '</span>';
    else s = '<span class="ck ok">✓ ' + c.id + '</span>';
    return '<div class="ln"><span>' + impCorto(l.ret) + ' ' + ars(l.ret.importe) + '</span>' + s + '</div>';
  }).join('');
  return '<div class="cd opc ' + cls + '" data-op="' + o.id + '"><div class="ch"><span>OP ' + o.numero + '</span><span>' + e.t + '</span></div><div class="cb">' +
    '<div style="font-weight:600;margin-bottom:4px">' + esc(o.cliente) + '</div>' +
    '<div class="eq">' + T('Facturado', 'Invoiced') + ' <b>' + ars(o.total) + '</b><br>= ' + T('transferido', 'paid') + ' <b>' + ars(o.transferido) + '</b><br>+ ' + T('retenciones', 'withholdings') + ' <b>' + ars(k.sumaRetOP) + '</b></div>' +
    '<div style="margin-top:6px">' + lin + '</div></div></div>';
}
RENDER.con = async function (st, tok, animar) {
  cap('Cada orden de pago tiene que cerrar: lo facturado = lo transferido + las retenciones, y cada retención con su constancia.',
    'Every payment order must balance: invoiced = paid + withholdings, and every withholding needs its certificate.');
  st.innerHTML = '<div class="kicker">' + T('§ 04 · Conciliación', '§ 04 · Reconciliation') + '</div><h2 class="stitle">' + T('Orden de pago por orden de pago, contra sus constancias', 'Payment order by payment order, against its certificates') + '</h2>' +
    '<div class="ops" style="margin-top:14px">' + OPS.map(opCard).join('') + '</div><div id="con-sum" style="margin-top:14px"></div>';
  var cards = $$('.opc');
  for (var i = 0; i < cards.length; i++) { cards[i].classList.add('in'); if (animar && !(await w(CONC[cards[i].dataset.op].estado === 'conciliada' ? 650 : 1500, tok))) return; }
  if (!animar) cards.forEach(function (c) { c.classList.add('in'); });
  var auto = OPS.filter(function (o) { return CONC[o.id].estado === 'conciliada'; }).length;
  $('#con-sum').innerHTML = '<div class="sim" style="margin:0"><b>' + auto + ' ' + T('de', 'of') + ' ' + OPS.length + '</b> ' + T('órdenes de pago conciliadas sin intervención', 'payment orders reconciled with no human touch') + ' · <b class="acc">' + EXC_INI.length + '</b> ' + T('excepciones para que apruebe una persona', 'exceptions for a person to approve') + '</div>';
  if (animar) cap(auto + ' de ' + OPS.length + ' órdenes cierran solas. Quedan ' + EXC_INI.length + ' excepciones: una alícuota mal aplicada, una constancia que falta y una lectura dudosa.',
    auto + ' of ' + OPS.length + ' orders close on their own. ' + EXC_INI.length + ' exceptions remain: a wrong rate, a missing certificate and an uncertain reading.');
};

/* ════ 05 · Excepciones ════ */
function mailAlicuota(e) {
  var o = opById(e.op), c = e.constancia;
  return T('Para: ' + CLIENTES[o.cli].mail + '\nAsunto: Retención IIBB CABA · OP ' + o.numero + '\n\nHola, equipo de ' + o.cliente + ':\n\nEn la orden de pago ' + o.numero + ' del ' + dia(o.fecha) + ' nos retuvieron IIBB CABA al ' + pct(c.alic) + ' (' + ars(c.importe) + '). Según el padrón de AGIP vigente, nuestra alícuota es ' + pct(PARAM.padronIIBB.CABA) + ' (' + ars(c.check.esperado.importe) + ').\n\n¿Nos confirman la actualización del padrón y la devolución de ' + ars(e.monto) + ', o su compensación en el próximo pago?\n\nGracias,\nCobranzas · ' + EMPRESA.nombre,
    'To: ' + CLIENTES[o.cli].mail + '\nSubject: CABA gross-income withholding · PO ' + o.numero + '\n\nHello ' + o.cliente + ' team,\n\nOn payment order ' + o.numero + ' of ' + dia(o.fecha) + ' you withheld CABA gross-income tax at ' + pct(c.alic) + ' (' + ars(c.importe) + '). Per the current AGIP registry our rate is ' + pct(PARAM.padronIIBB.CABA) + ' (' + ars(c.check.esperado.importe) + ').\n\nCould you update the registry and refund ' + ars(e.monto) + ', or offset it on your next payment?\n\nThanks,\nCollections · ' + EMPRESA.nombre);
}
function mailFalta(e) {
  var o = opById(e.op);
  return T('Para: ' + CLIENTES[o.cli].mail + '\nAsunto: Falta constancia de retención · OP ' + o.numero + '\n\nHola, equipo de ' + o.cliente + ':\n\nRecibimos la orden de pago ' + o.numero + ' del ' + dia(o.fecha) + '. En el detalle figura una retención de IIBB Córdoba por ' + ars(e.monto) + ', pero no nos llegó la constancia.\n\n¿Nos la pueden enviar a ' + EMPRESA.casilla + '?\n\nGracias,\nCobranzas · ' + EMPRESA.nombre,
    'To: ' + CLIENTES[o.cli].mail + '\nSubject: Missing withholding certificate · PO ' + o.numero + '\n\nHello ' + o.cliente + ' team,\n\nWe received payment order ' + o.numero + ' of ' + dia(o.fecha) + '. It lists a Córdoba gross-income withholding of ' + ars(e.monto) + ', but the certificate never reached us.\n\nCould you send it to ' + EMPRESA.casilla + '?\n\nThanks,\nCollections · ' + EMPRESA.nombre);
}
function excCard(e, i) {
  var o = opById(e.op), r = S.res[e.op], tit, izq, der, btns;
  if (e.tipo === 'alicuota') {
    tit = T('Alícuota mayor a la del padrón', 'Rate above the official registry');
    izq = '<p>' + T(o.cliente + ' retuvo IIBB CABA al <b>' + pct(e.constancia.alic) + '</b>. Según el padrón de AGIP nos corresponde <b>' + pct(PARAM.padronIIBB.CABA) + '</b>.', o.cliente + ' withheld CABA gross-income tax at <b>' + pct(e.constancia.alic) + '</b>. The AGIP registry rate for us is <b>' + pct(PARAM.padronIIBB.CABA) + '</b>.') + '</p>' +
      '<div class="row"><span class="k">' + T('Retenido', 'Withheld') + '</span><span class="v">' + ars(e.constancia.importe) + '</span></div><div class="row"><span class="k">' + T('Correspondía', 'Should be') + '</span><span class="v">' + ars(e.constancia.check.esperado.importe) + '</span></div><div class="row"><span class="k">' + T('En exceso', 'Excess') + '</span><span class="v acc"><b>' + ars(e.monto) + '</b></span></div>';
    der = '<div class="kicker">' + T('Borrador del LLM · no se envía sin aprobación', 'LLM draft · nothing is sent without approval') + '</div><div class="mail">' + esc(mailAlicuota(e)) + '</div>';
    btns = [['reclamo', T('Aprobar reclamo', 'Approve claim'), 1], ['aceptar', T('Aceptar como está', 'Accept as is')]];
  } else if (e.tipo === 'falta') {
    tit = T('Falta una constancia', 'Missing certificate');
    izq = '<p>' + T('La orden de pago descuenta una retención de <b>IIBB Córdoba por ' + ars(e.monto) + '</b>, pero no llegó ninguna constancia. Sin constancia no hay crédito fiscal.', 'The payment order deducts a <b>Córdoba gross-income withholding of ' + ars(e.monto) + '</b>, but no certificate arrived. No certificate, no tax credit.') + '</p>' +
      '<div class="row"><span class="k">OP</span><span class="v">' + o.numero + '</span></div><div class="row"><span class="k">' + T('Saldo sin respaldo', 'Unsupported balance') + '</span><span class="v acc"><b>' + ars(e.monto) + '</b></span></div>';
    der = '<div class="kicker">' + T('Borrador del LLM · no se envía sin aprobación', 'LLM draft · nothing is sent without approval') + '</div><div class="mail">' + esc(mailFalta(e)) + '</div>';
    btns = [['pedido', T('Aprobar pedido', 'Approve request'), 1]];
  } else {
    var c = e.constancia;
    tit = T('Lectura dudosa del importe', 'Uncertain amount reading');
    izq = '<p>' + T('El LLM leyó <b>' + ars(c.leido) + '</b> con 62% de confianza. La orden de pago descuenta <b>' + ars(e.ret.importe) + '</b>, que además coincide con la alícuota de padrón (1,75%).', 'The LLM read <b>' + ars(c.leido) + '</b> with 62% confidence. The payment order deducts <b>' + ars(e.ret.importe) + '</b>, which also matches the registry rate (1.75%).') + '</p>' +
      '<div class="row"><span class="k">' + T('Sugerido', 'Suggested') + '</span><span class="v acc"><b>' + ars(e.ret.importe) + '</b></span></div>';
    der = '<div class="kicker">' + T('Recorte de la foto', 'Photo crop') + '</div><div class="crop">$ 1<span style="filter:blur(1.6px)">6</span>.450,00<small>' + c.numero + ' · ' + esc(c.agente) + '</small></div>';
    btns = [['confirmado', T('Confirmar ', 'Confirm ') + ars(e.ret.importe), 1], ['x', T('Pedir constancia nueva', 'Request new certificate')]];
  }
  return '<div class="cd exc' + (r ? ' res' : '') + '" data-op="' + e.op + '"><div class="ch ' + (r ? '' : 'ac') + '"><span>' + T('Excepción ', 'Exception ') + (i + 1) + ' · ' + tit + '</span><span>OP ' + o.numero + ' · ' + esc(o.cliente) + '</span></div>' +
    '<div class="cb"><div>' + izq + '</div><div>' + der +
    '<div class="opt">' + (r ? '<span class="chip ok">✓ ' + T('Resuelta', 'Resolved') + ' · ' + estadoOP(e.op).t + '</span>' : btns.map(function (b) { return '<button class="btn ' + (b[2] ? 'pri' : '') + '" data-r="' + b[0] + '">' + b[1] + '</button>'; }).join('')) + '</div></div></div></div>';
}
function resolver(op, r) {
  if (r === 'x') r = 'pedido';
  S.res[op] = r;
  if (r === 'confirmado') { var c = cById('C12'); c.importe = c.real; c.confianza = 1; calcular(); }
}
RENDER.exc = async function (st, tok, animar) {
  cap('Solo 3 casos necesitan a una persona. Cada uno llega explicado y con el borrador listo: aprobar lleva segundos.',
    'Only 3 cases need a person. Each arrives explained, with the draft ready: approving takes seconds.');
  function pintar() {
    st.innerHTML = '<div class="kicker">' + T('§ 05 · Excepciones', '§ 05 · Exceptions') + '</div><h2 class="stitle">' + T('Una persona decide solo lo dudoso', 'A person decides only what is uncertain') + '</h2>' +
      '<p class="sdesc" style="margin-bottom:12px">' + T('Nada se manda ni se contabiliza sin aprobación. El LLM redacta, la persona decide.', 'Nothing is sent or booked without approval. The LLM drafts, the person decides.') + '</p>' +
      EXC_INI.map(excCard).join('');
    $$('.exc .btn').forEach(function (b) { b.onclick = function () { parar(); resolver(b.closest('.exc').dataset.op, b.dataset.r); pintar(); }; });
  }
  pintar();
  if (!animar) return;
  for (var i = 0; i < EXC_INI.length; i++) {
    var e = EXC_INI[i];
    if (S.res[e.op]) continue;
    var card = $('.exc[data-op="' + e.op + '"]'); card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (!(await w(e.tipo === 'lectura' ? 3800 : 5200, tok))) return;
    var b = $('.exc[data-op="' + e.op + '"] .btn.pri'); b.classList.add('hot');
    if (!(await w(1100, tok))) return;
    resolver(e.op, b.dataset.r); pintar();
    var nc = $('.exc[data-op="' + e.op + '"]'); nc.scrollIntoView({ block: 'center' });
    if (!(await w(1100, tok))) return;
  }
  cap('3 de 3 excepciones resueltas en menos de un minuto.', '3 of 3 exceptions resolved in under a minute.');
};

/* ════ 06 · Resultado ════ */
function minutosLote() {
  var e = { constancias: CONSTANCIAS.length, ops: OPS.length };
  return { manual: e.constancias * 6 + e.ops * 8, aiq: 10 + EXC_INI.length * 2 };
}
function csv() {
  var h = ['constancia', 'origen', 'formato', 'cliente', 'cuit_agente', 'op', 'impuesto', 'jurisdiccion', 'numero', 'fecha', 'base', 'alicuota', 'importe', 'cuenta', 'estado'];
  var rows = CONSTANCIAS.map(function (c) {
    var ok = c.check.controles.every(function (x) { return x.ok; });
    return [c.id, c.origen, c.formato, c.agente, c.cuitAgente, opById(c.op).numero, c.impuesto, c.jurisdiccion, c.numero, c.fecha, c.base, c.alic, c.importe, PARAM.cuentas[c.impuesto],
      c.duplicada ? 'duplicada descartada' : ok ? 'conciliada' : (S.res[c.op] ? 'conciliada (' + S.res[c.op] + ')' : 'excepcion')];
  });
  var s = [h].concat(rows).map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + s], { type: 'text/csv' })); a.download = 'retenciones_conciliadas_2026-12.csv'; a.click();
}
RENDER.res = async function (st, tok, animar) {
  cap('Resultado: órdenes conciliadas, crédito fiscal por impuesto y jurisdicción, y el asiento listo para el ERP. Sin cargas duplicadas.',
    'Result: reconciled payment orders, tax credit by tax and province, and the journal entry ready for the ERP. No duplicate entries.');
  var conc = OPS.filter(function (o) { return estadoOP(o.id).c === 'ok'; }).length;
  var pend = OPS.filter(function (o) { return estadoOP(o.id).c !== 'ok'; }).length;
  var R = resumenLote(CONSTANCIAS), m = minutosLote();
  var faltante = EXC_INI.filter(function (e) { return e.tipo === 'falta'; }).reduce(function (s, e) { return s + e.monto; }, 0);
  var transf = OPS.reduce(function (s, o) { return s + o.transferido; }, 0), fact = OPS.reduce(function (s, o) { return s + o.total; }, 0);
  var cargadas = CONSTANCIAS.filter(function (c) { return !c.duplicada; }).length;
  st.innerHTML = '<div class="kicker">' + T('§ 06 · Resultado', '§ 06 · Result') + '</div><h2 class="stitle">' + T('El lote cerrado, listo para el ERP y la declaración', 'The batch closed, ready for the ERP and the tax return') + '</h2>' +
    '<div class="kpis" style="margin-top:14px">' +
    '<div class="kpi"><div class="l">' + T('Órdenes conciliadas', 'Orders reconciled') + '</div><div class="v">' + conc + ' / ' + OPS.length + '</div><div class="s">' + (pend ? pend + ' ' + T('esperando constancia del cliente', 'awaiting customer certificate') : T('todas', 'all')) + '</div></div>' +
    '<div class="kpi"><div class="l">' + T('Constancias cargadas', 'Certificates loaded') + '</div><div class="v">' + cargadas + '</div><div class="s">' + T('1 duplicada descartada · 0 cargas duplicadas', '1 duplicate discarded · 0 duplicate entries') + '</div></div>' +
    '<div class="kpi"><div class="l">' + T('Crédito fiscal registrado', 'Tax credit booked') + '</div><div class="v acc">' + ars(R.total) + '</div><div class="s">' + T('por impuesto y jurisdicción', 'by tax and province') + '</div></div>' +
    '<div class="kpi"><div class="l">' + T('Tiempo de la persona', 'Human time') + '</div><div class="v">≈ ' + m.aiq + ' min</div><div class="s">' + T('a mano: ≈ ', 'by hand: ≈ ') + nfmt(m.manual / 60, 1) + ' h</div></div></div>' +
    '<div class="grid2"><div class="cd"><div class="ch k"><span>' + T('Crédito fiscal por impuesto', 'Tax credit by tax') + '</span><span>' + T('base para la DDJJ', 'basis for the return') + '</span></div><div class="tw" style="border:0"><table><thead><tr><th>' + T('Impuesto', 'Tax') + '</th><th style="text-align:right">' + T('Constancias', 'Certificates') + '</th><th style="text-align:right">' + T('Importe', 'Amount') + '</th></tr></thead><tbody>' +
    R.lineas.map(function (l) { return '<tr><td>' + impNom(l) + '</td><td style="text-align:right">' + l.n + '</td><td style="text-align:right">' + ars(l.importe) + '</td></tr>'; }).join('') +
    '<tr><td colspan="2"><b>Total</b></td><td style="text-align:right"><b>' + ars(R.total) + '</b></td></tr></tbody></table></div></div>' +
    '<div class="cd"><div class="ch k"><span>' + T('Asiento resumido del lote', 'Batch journal entry') + '</span><span>' + T('para aprobar', 'for approval') + '</span></div><div class="tw" style="border:0"><table><thead><tr><th>' + T('Cuenta', 'Account') + '</th><th style="text-align:right">' + T('Debe', 'Debit') + '</th><th style="text-align:right">' + T('Haber', 'Credit') + '</th></tr></thead><tbody>' +
    '<tr><td>1.1.1.02 ' + T('Banco', 'Bank') + '</td><td style="text-align:right">' + ars(transf) + '</td><td></td></tr>' +
    ['GAN', 'IIBB', 'IVA'].map(function (k) { var s = R.lineas.filter(function (l) { return l.impuesto === k; }).reduce(function (a, l) { return a + l.importe; }, 0); return '<tr><td>' + PARAM.cuentas[k] + '</td><td style="text-align:right">' + ars(s) + '</td><td></td></tr>'; }).join('') +
    (faltante ? '<tr><td>1.1.4.09 ' + T('Retenciones a documentar', 'Withholdings pending certificate') + '</td><td style="text-align:right">' + ars(faltante) + '</td><td></td></tr>' : '') +
    '<tr><td>1.1.3.01 ' + T('Deudores por ventas', 'Accounts receivable') + '</td><td></td><td style="text-align:right">' + ars(fact) + '</td></tr>' +
    '<tr><td><b>' + T('Cuadra', 'Balances') + '</b></td><td style="text-align:right"><b>' + ars(transf + R.total + faltante) + '</b></td><td style="text-align:right"><b>' + ars(fact) + '</b></td></tr></tbody></table></div></div></div>' +
    '<div class="btnrow" style="margin-top:14px"><button class="btn pri" id="b-csv">⬇ ' + T('Descargar planilla conciliada (CSV / Excel)', 'Download reconciled sheet (CSV / Excel)') + '</button>' +
    '<span class="note">' + T('Reclamos y pedidos quedan como borradores aprobados: la demo no envía mails.', 'Claims and requests stay as approved drafts: the demo sends no email.') + '</span></div>';
  $('#b-csv').onclick = csv;
  if (animar) { $$('.kpi', st).forEach(function (k, i) { k.style.opacity = 0; setTimeout(function () { k.style.transition = 'opacity .4s'; k.style.opacity = 1; }, 250 * i); }); await w(1200, tok); }
};

/* ════ § · El número ════ */
var NUM = { constancias: 400, ops: 160, minManual: 6, minOPManual: 8, lotes: 4, minRevisionLote: 10, pctExcep: 0.12, minExcep: 5, costoHora: 15 };
RENDER.num = async function (st, tok, animar) {
  var m = minutosLote();
  function sl(k, es, en, min, max, step, fmt) {
    return '<div class="sl"><label>' + T(es, en) + '<input type="range" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + NUM[k] + '"></label><output data-o="' + k + '">' + (fmt ? fmt(NUM[k]) : NUM[k]) + '</output></div>';
  }
  st.innerHTML = '<div class="kicker">' + T('§ El número', '§ The number') + '</div><h2 class="stitle">' + T('Horas recuperadas, con los volúmenes de cada empresa', 'Hours recovered, with each company\'s volumes') + '</h2>' +
    '<div class="num" style="margin-top:14px"><div class="cd"><div class="ch ac"><span>' + T('Por mes', 'Per month') + '</span><span>' + T('mové los valores', 'move the sliders') + '</span></div><div class="cb">' +
    '<div class="giant" id="n-h">0</div><div class="kicker" style="margin-top:6px">' + T('horas recuperadas por mes', 'hours recovered per month') + '</div>' +
    '<div class="vs"><div><div class="note">' + T('A mano', 'By hand') + ' · <b id="n-man"></b></div><div class="bar"><i id="n-bm" style="width:100%"></i></div></div><div><div class="note">' + T('Con AI-Q', 'With AI-Q') + ' · <b id="n-aiq"></b></div><div class="bar a"><i id="n-ba"></i></div></div></div>' +
    '<div class="row"><span class="k">' + T('Ahorro de tiempo', 'Time saved') + '</span><span class="v" id="n-p"></span></div>' +
    '<div class="row"><span class="k">' + T('Valor por año', 'Value per year') + '</span><span class="v" id="n-usd"></span></div>' +
    '<div class="row"><span class="k">' + T('Cargas duplicadas', 'Duplicate entries') + '</span><span class="v">0</span></div>' +
    '<div class="row"><span class="k">' + T('Constancias controladas contra padrón', 'Certificates checked against registry') + '</span><span class="v">100%</span></div></div></div>' +
    '<div class="cd"><div class="ch k"><span>' + T('Supuestos', 'Assumptions') + '</span><span>' + T('editables', 'editable') + '</span></div><div class="cb">' +
    sl('constancias', 'Constancias por mes', 'Certificates per month', 50, 2000, 50) +
    sl('ops', 'Órdenes de pago por mes', 'Payment orders per month', 20, 800, 10) +
    sl('minManual', 'Minutos a mano por constancia', 'Manual minutes per certificate', 2, 15, 1) +
    sl('minOPManual', 'Minutos a mano por orden de pago', 'Manual minutes per payment order', 2, 20, 1) +
    sl('pctExcep', '% de excepciones', '% exceptions', 0.02, 0.4, 0.01, function (v) { return Math.round(v * 100) + '%'; }) +
    sl('costoHora', 'Costo por hora del analista (USD)', 'Analyst cost per hour (USD)', 5, 60, 1) +
    '<p class="note" style="margin-top:8px">' + T('Con AI-Q: 10 min de revisión por lote semanal + 5 min por excepción. En este lote: ' + nfmt(m.manual / 60, 1) + ' h a mano contra ≈ ' + m.aiq + ' min.', 'With AI-Q: 10 min review per weekly batch + 5 min per exception. In this batch: ' + nfmt(m.manual / 60, 1) + ' h by hand vs ≈ ' + m.aiq + ' min.') + '</p></div></div></div>' +
    '<div class="sim" style="margin-top:16px">' + T('Se instala sobre el mail, la carpeta y la planilla o el ERP que ya usa la empresa. Las reglas (padrones, regímenes, plan de cuentas) son de cada cliente y quedan a la vista.', 'It installs on top of the email, folder and spreadsheet or ERP the company already uses. Rules (registries, regimes, chart of accounts) belong to each client and stay visible.') + ' <b>ai-q.fit</b></div>';
  function upd(anim) {
    var r = elNumero(NUM);
    $$('output[data-o]').forEach(function (o) { var k = o.dataset.o; o.textContent = k === 'pctExcep' ? Math.round(NUM[k] * 100) + '%' : NUM[k]; });
    $('#n-man').textContent = nfmt(r.manualH, 1) + ' h'; $('#n-aiq').textContent = nfmt(r.aiqH, 1) + ' h';
    $('#n-ba').style.width = Math.max(2, r.aiqH / r.manualH * 100) + '%';
    $('#n-p').textContent = Math.round(r.pct * 100) + '%';
    $('#n-usd').textContent = 'USD ' + nfmt(Math.round(r.ahorroAnualUSD / 100) * 100);
    if (!anim) $('#n-h').textContent = nfmt(r.ahorroH, 0);
    cap('El número: con ' + NUM.constancias + ' constancias por mes son ~' + nfmt(r.manualH, 0) + ' horas a mano. Con AI-Q, ~' + nfmt(r.aiqH, 0) + ' de revisión. ' + nfmt(r.ahorroH, 0) + ' horas recuperadas cada mes.',
      'The number: ' + NUM.constancias + ' certificates a month take ~' + nfmt(r.manualH, 0) + ' hours by hand. With AI-Q, ~' + nfmt(r.aiqH, 0) + ' hours of review. ' + nfmt(r.ahorroH, 0) + ' hours recovered every month.');
    return r;
  }
  $$('input[type=range]', st).forEach(function (i) { i.oninput = function () { NUM[i.dataset.k] = +i.value; upd(); }; });
  var r = upd(animar);
  if (animar) { for (var k = 0; k <= 20; k++) { $('#n-h').textContent = nfmt(r.ahorroH * k / 20, 0); if (!(await w(45, tok))) return; } }
};

/* ── recorrido automático ── */
async function play() {
  if (S.auto) { parar(); return; }
  S.auto = true; document.body.classList.add('auto'); pintarNav();
  // arranca limpio
  S.res = {}; var c = cById('C12'); c.importe = c.leido; c.confianza = 0.62; calcular();
  var i = S.step === STEPS.length - 1 ? 0 : S.step;
  for (; i < STEPS.length && S.auto; i++) {
    var ok = await ir(i, true);
    if (!ok || !S.auto) return;
    var tok = TOK; if (!(await w(STEPS[i].hold, tok)) || !S.auto) return;
  }
  parar();
}
function parar() { S.auto = false; document.body.classList.remove('auto'); pintarNav(); }

/* ── arranque ── */
$('#b-prev').onclick = function () { parar(); if (S.step > 0) ir(S.step - 1, true); };
$('#b-next').onclick = function () { parar(); if (S.step < STEPS.length - 1) ir(S.step + 1, true); };
$('#b-play').onclick = play;
$$('.lang button').forEach(function (b) { b.onclick = function () { S.lang = b.dataset.l; textosFijos(); ir(S.step, false); }; });
document.addEventListener('keydown', function (e) {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'ArrowRight') $('#b-next').click();
  else if (e.key === 'ArrowLeft') $('#b-prev').click();
  else if (e.key === 'p' || e.key === 'P') play();
  else if (e.key === 'c' || e.key === 'C') $('#cap').classList.toggle('off');
});
if (Q.get('cap') === '0') $('#cap').classList.add('off');
textosFijos();
ir(0, true);
if (Q.get('auto') === '1') setTimeout(play, 1200);
