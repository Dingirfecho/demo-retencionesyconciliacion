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
  { k: 'num', n: '§', es: 'El número', en: 'The number', hold: 9000 },
  { k: 'try', n: '+', es: 'Probá la tuya', en: 'Try your own', hold: 0 }
];
var N_RECORRIDO = STEPS.length - 1;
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
  $('#prog').style.width = (Math.min(S.step, N_RECORRIDO - 1) / (N_RECORRIDO - 1) * 100) + '%';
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
    '<div class="btnrow" style="margin-top:16px"><button class="btn pri" id="go1">' + T('Procesar el lote →', 'Process the batch →') + '</button><button class="btn" id="go2">' + T('Probá con tu constancia', 'Try your own certificate') + '</button></div></div></div>';
  $('#go1').onclick = function () { ir(1, true); };
  $('#go2').onclick = function () { parar(); ir(STEPS.length - 1, true); };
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


/* log animado */
function Log(el) { this.el = el; el.innerHTML = ''; this.t0 = Date.now(); }
Log.prototype.add = function (who, txt, cls) {
  var s = ((Date.now() - this.t0) / 1000).toFixed(1);
  this.el.insertAdjacentHTML('beforeend', '<div><span class="t">' + s + 's</span> <span class="' + (cls || '') + '">[' + esc(who) + ']</span> ' + esc(txt) + '</div>');
  this.el.scrollTop = this.el.scrollHeight;
};

/* ════ + · Probá con tu constancia ════ */
var LECTOR_URL = 'https://fedeandino.app.n8n.cloud/webhook/aiq-retenciones-lector';
var TRY = { campos: null, conf: null, motor: null, padron: null, op: null };
var EJEMPLO = 'AGENCIA DE RECAUDACIÓN DE LA PROVINCIA DE BUENOS AIRES\nCONSTANCIA DE RETENCIÓN - INGRESOS BRUTOS\nComprobante Nro: 0002-00611905\nFecha de retención: 12/12/2026\nAgente de Retención: Comercializadora del Oeste S.A.\nCUIT: 30-71238857-5\nSujeto Retenido: Distribuidora Pampa Sur S.A.\nCUIT: 30-71845203-8\nBase Imponible: $ 2.240.000,00\nAlícuota: 3,00 %\nImporte Retenido: $ 67.200,00';
var PDFJS = null;
async function pdfjs() {
  if (PDFJS) return PDFJS;
  var base = new URL('assets/vendor/pdfjs/', location.href).href;
  PDFJS = await import(base + 'pdf.min.mjs');
  PDFJS.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
  return PDFJS;
}
async function textoDePDF(file, canvas) {
  var lib = await pdfjs();
  var doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  var out = [];
  for (var p = 1; p <= Math.min(doc.numPages, 3); p++) {
    var pg = await doc.getPage(p);
    if (p === 1 && canvas) { var vp = pg.getViewport({ scale: 1.3 }); canvas.width = vp.width; canvas.height = vp.height; await pg.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise; }
    var tc = await pg.getTextContent(), filas = {};
    tc.items.forEach(function (it) { if (!it.str) return; var y = Math.round(it.transform[5] / 3) * 3; (filas[y] = filas[y] || []).push({ x: it.transform[4], s: it.str }); });
    Object.keys(filas).map(Number).sort(function (a, b) { return b - a; }).forEach(function (y) {
      out.push(filas[y].sort(function (a, b) { return a.x - b.x; }).map(function (i) { return i.s; }).join(' '));
    });
  }
  return out.join('\n');
}
function b64(file) { return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = ko; r.readAsDataURL(file); }); }
async function leerConLLM(file, texto) {
  var body = file ? { nombre: file.name, mime: file.type, b64: await b64(file) } : { texto: texto };
  var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 60000);
  try {
    var r = await fetch(LECTOR_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var j = await r.json(); if (j && j.error) throw new Error(j.error); if (!j || !j.campos) throw new Error(T('respuesta sin campos', 'no fields in response'));
    return j;
  } finally { clearTimeout(to); }
}
var CAMPOS_TRY = [
  ['agente', 'Agente de retención', 'Withholding agent', 'text'], ['cuitAgente', 'CUIT del agente', 'Agent tax ID', 'text'],
  ['retenido', 'Sujeto retenido', 'Withheld party', 'text'], ['cuitRetenido', 'CUIT del retenido', 'Withheld tax ID', 'text'],
  ['impuesto', 'Impuesto', 'Tax', 'imp'], ['jurisdiccion', 'Jurisdicción (IIBB)', 'Province (IIBB)', 'jur'],
  ['numero', 'Nº de constancia', 'Certificate no.', 'text'], ['fecha', 'Fecha', 'Date', 'date'],
  ['base', 'Base imponible', 'Taxable base', 'num'], ['alic', 'Alícuota %', 'Rate %', 'pct'], ['importe', 'Importe retenido', 'Amount withheld', 'num']
];
function confChip(v) {
  if (v >= 0.9) return '<span class="chip ok">' + T('leído', 'read') + '</span>';
  if (v >= 0.65) return '<span class="chip bl">' + T('leído, revisar', 'read, check') + '</span>';
  if (v > 0) return '<span class="chip wr">' + T('calculado', 'inferred') + '</span>';
  return '<span class="chip bad">' + T('falta', 'missing') + '</span>';
}
RENDER.try = async function (st) {
  cap('Probá con una constancia propia: se lee en el navegador o con el LLM, y pasa por los mismos controles que el lote.',
    'Try your own certificate: it is read in the browser or by the LLM, and goes through the same checks as the batch.', '+ · ' + T('Probá la tuya', 'Try your own'));
  st.innerHTML = '<div class="kicker">' + T('§ + · Probá con tu constancia', '§ + · Try your own certificate') + '</div><h2 class="stitle">' + T('Subí una constancia y mirá cómo la procesa', 'Upload a certificate and see how it is processed') + '</h2>' +
    '<p class="sdesc">' + T('PDF digital o texto: se lee <b>en tu navegador</b> y no sale de tu computadora. Foto o escaneo: se manda al orquestador, donde la lee un LLM. Lo que se lea, lo podés corregir: los controles se recalculan solos.', 'Digital PDF or text: read <b>in your browser</b>, it never leaves your computer. Photo or scan: sent to the orchestrator, where an LLM reads it. You can fix anything that was read: checks recompute automatically.') + '</p>' +
    '<div class="grid2" style="margin-top:14px"><div class="cd"><div class="ch k"><span>' + T('Tu constancia', 'Your certificate') + '</span><span id="t-motor"></span></div><div class="cb">' +
    '<label class="drop" id="t-drop"><input type="file" id="t-file" accept="application/pdf,image/png,image/jpeg,image/webp" hidden><b>' + T('Arrastrá o elegí un archivo', 'Drop or choose a file') + '</b><span class="note">PDF · JPG · PNG</span></label>' +
    '<div class="motor"><span class="kicker">' + T('Lectura', 'Reading') + '</span>' +
    '<label><input type="radio" name="t-m" value="auto" checked> ' + T('Automática (navegador; LLM si hace falta)', 'Automatic (browser; LLM if needed)') + '</label>' +
    '<label><input type="radio" name="t-m" value="local"> ' + T('Solo navegador', 'Browser only') + '</label>' +
    '<label><input type="radio" name="t-m" value="llm"> ' + T('LLM vía orquestador', 'LLM via orchestrator') + '</label></div>' +
    '<label class="lbl" for="t-txt">' + T('…o pegá el texto de la constancia', '…or paste the certificate text') + '</label><textarea id="t-txt" style="min-height:120px"></textarea>' +
    '<div class="btnrow" style="margin-top:8px"><button class="btn pri" id="t-leer">' + T('Leer texto →', 'Read text →') + '</button><button class="btn sm" id="t-ej">' + T('Cargar un ejemplo', 'Load a sample') + '</button><a class="btn sm" href="muestras/" target="_blank" rel="noopener">' + T('PDFs de prueba ↗', 'Sample PDFs ↗') + '</a></div>' +
    '<div id="t-prev" style="margin-top:12px"></div></div></div>' +
    '<div class="cd"><div class="ch ac"><span>' + T('Lo que se leyó', 'What was read') + '</span><span id="t-st"></span></div><div class="cb"><div class="log" id="t-log" style="min-height:60px"><span class="t">' + T('Subí un archivo, pegá un texto o cargá el ejemplo.', 'Upload a file, paste text or load the sample.') + '</span></div><div id="t-form"></div></div></div></div>' +
    '<div class="grid2" style="margin-top:16px" id="t-out"></div><div id="t-sys"></div>';
  var L = null;
  function log(who, txt, cls) { if (!L) L = new Log($('#t-log')); L.add(who, txt, cls); }
  function radios() { return $('input[name="t-m"]:checked').value; }
  async function procesar(file, texto) {
    L = new Log($('#t-log')); $('#t-form').innerHTML = ''; $('#t-out').innerHTML = ''; $('#t-sys').innerHTML = '';
    var m = radios(), prev = $('#t-prev'), res = null, t0 = Date.now();
    try {
      if (file) {
        log('ORQ', T('Recibido: ', 'Received: ') + file.name + ' (' + Math.round(file.size / 1024) + ' KB)');
        if (/pdf/.test(file.type) && m !== 'llm') {
          prev.innerHTML = '<canvas id="t-cv" style="width:100%;border:1.5px solid var(--mute2)"></canvas>';
          log(T('NAVEGADOR', 'BROWSER'), T('Leyendo el texto del PDF en tu navegador…', 'Reading the PDF text in your browser…'));
          var tx = await textoDePDF(file, $('#t-cv'));
          var r = leerConstanciaTexto(tx);
          if (!r.vacio) { res = r; TRY.motor = 'local'; log(T('NAVEGADOR', 'BROWSER'), T('Texto encontrado: ', 'Text found: ') + tx.split('\n').length + T(' líneas', ' lines'), 'o'); }
          else log(T('NAVEGADOR', 'BROWSER'), T('El PDF no tiene texto (es un escaneo).', 'The PDF has no text (it is a scan).'), 'w');
        } else if (/image/.test(file.type)) {
          prev.innerHTML = '<img src="' + URL.createObjectURL(file) + '" style="width:100%;border:1.5px solid var(--mute2)">';
          if (m === 'local') log(T('NAVEGADOR', 'BROWSER'), T('Las fotos las lee el LLM: elegí «Automática» o «LLM vía orquestador».', 'Photos are read by the LLM: choose "Automatic" or "LLM via orchestrator".'), 'w');
        }
        if (!res && m !== 'local') {
          log('LLM', T('Enviando al orquestador: el LLM lee la constancia…', 'Sending to the orchestrator: the LLM reads the certificate…'));
          res = await leerConLLM(file); TRY.motor = 'llm';
          log('LLM', T('Lectura terminada', 'Reading done'), 'o');
        }
      } else {
        prev.innerHTML = '';
        if (m === 'llm') { log('LLM', T('Enviando el texto al orquestador…', 'Sending the text to the orchestrator…')); res = await leerConLLM(null, texto); TRY.motor = 'llm'; }
        else { log(T('NAVEGADOR', 'BROWSER'), T('Leyendo el texto en tu navegador…', 'Reading the text in your browser…')); res = leerConstanciaTexto(texto); TRY.motor = 'local'; }
      }
    } catch (e) {
      log('ORQ', T('No se pudo leer con el orquestador (', 'Could not read with the orchestrator (') + e.message + ')', 'a');
    }
    if (!res) { log('ORQ', T('Sin lectura: completá los campos a mano o probá con otro archivo.', 'No reading: fill in the fields by hand or try another file.'), 'w'); res = leerConstanciaTexto(''); TRY.motor = 'manual'; }
    TRY.campos = res.campos; TRY.conf = res.confianza || {}; TRY.padron = null; TRY.op = null;
    sanearLectura(TRY.campos, TRY.conf).forEach(function (n) { log(T('REGLA', 'RULE'), T('Control de coherencia: ', 'Consistency check: ') + n, 'w'); });
    $('#t-st').textContent = TRY.motor === 'llm' ? T('LLM vía orquestador', 'LLM via orchestrator') : TRY.motor === 'local' ? T('navegador', 'browser') : T('manual', 'manual');
    var nf = CAMPOS_TRY.filter(function (f) { return (TRY.conf[f[0]] || 0) >= 0.65; }).length;
    if (TRY.motor !== 'manual') log('ORQ', nf + ' ' + T('de', 'of') + ' ' + CAMPOS_TRY.length + ' ' + T('campos leídos en ', 'fields read in ') + ((Date.now() - t0) / 1000).toFixed(1) + ' s', 'o');
    formTry(); evaluarTry();
  }
  $('#t-file').onchange = function (e) { var f = e.target.files[0]; if (f) procesar(f); e.target.value = ''; };
  var dz = $('#t-drop');
  dz.ondragover = function (e) { e.preventDefault(); dz.classList.add('on'); };
  dz.ondragleave = function () { dz.classList.remove('on'); };
  dz.ondrop = function (e) { e.preventDefault(); dz.classList.remove('on'); var f = e.dataTransfer.files[0]; if (f) procesar(f); };
  $('#t-leer').onclick = function () { var t = $('#t-txt').value; if (t.trim()) procesar(null, t); };
  $('#t-ej').onclick = function () { $('#t-txt').value = EJEMPLO; procesar(null, EJEMPLO); };
  if (TRY.campos) { $('#t-st').textContent = TRY.motor || ''; formTry(); evaluarTry(); }
};
function formTry() {
  var c = TRY.campos;
  $('#t-form').innerHTML = '<div class="tform">' + CAMPOS_TRY.map(function (f) {
    var k = f[0], v = c[k], inp;
    if (f[3] === 'imp') inp = '<select data-k="impuesto">' + ['', 'IIBB', 'GAN', 'IVA'].map(function (o) { return '<option value="' + o + '"' + (o === v ? ' selected' : '') + '>' + (o ? T(IMP[o].es, IMP[o].en) : '—') + '</option>'; }).join('') + '</select>';
    else if (f[3] === 'jur') inp = '<select data-k="jurisdiccion">' + [''].concat(JURIS.map(function (j) { return j[0]; })).map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>';
    else if (f[3] === 'pct') inp = '<input type="text" data-k="alic" value="' + (v === '' ? '' : String(Math.round(v * 1e6) / 1e4).replace('.', ',')) + '">';
    else if (f[3] === 'num') inp = '<input type="text" data-k="' + k + '" value="' + (v === '' ? '' : Number(v).toLocaleString('es-AR', { minimumFractionDigits: 2 })) + '">';
    else if (f[3] === 'date') inp = '<input type="date" data-k="fecha" value="' + esc(v) + '">';
    else inp = '<input type="text" data-k="' + k + '" value="' + esc(v) + '">';
    return '<div class="tf' + (f[3] === 'jur' && c.impuesto !== 'IIBB' ? ' hide' : '') + '"><label>' + T(f[1], f[2]) + ' ' + confChip(k === 'jurisdiccion' && c.impuesto !== 'IIBB' ? 1 : (TRY.conf[k] || 0)) + '</label>' + inp + '</div>';
  }).join('') + '</div>';
  $$('#t-form [data-k]').forEach(function (el) {
    el.oninput = el.onchange = function () {
      var k = el.dataset.k, v = el.value;
      if (k === 'base' || k === 'importe') v = lectorNum(v) || '';
      else if (k === 'alic') v = v === '' ? '' : (lectorNum(v) || 0) / 100;
      else if (/^cuit/.test(k)) { var d = v.replace(/\D/g, ''); if (d.length === 11) v = d.slice(0, 2) + '-' + d.slice(2, 10) + '-' + d[10]; }
      TRY.campos[k] = v; TRY.conf[k] = 1;
      if (k === 'impuesto' || k === 'jurisdiccion') { TRY.padron = null; formTry(); }
      evaluarTry();
    };
  });
}
function evaluarTry() {
  var c = TRY.campos; if (!c) return;
  c.base = Number(c.base) || 0; c.importe = Number(c.importe) || 0; c.alic = Number(c.alic) || 0;
  var REF = alicReferencia(c);
  if (TRY.padron == null && REF) { TRY.padron = REF.alic; TRY.padronOrigen = REF.origen; }
  var ctl = controlarSuelta(c, CONSTANCIAS.filter(function (x) { return !x.duplicada; }), REF ? TRY.padron : null, TRY.padronOrigen);
  var dudosos = CAMPOS_TRY.filter(function (f) { return !(f[0] === 'jurisdiccion' && c.impuesto !== 'IIBB') && (TRY.conf[f[0]] || 0) < PARAM.confianzaMin; });
  ctl.splice(4, 0, { k: 'conf', ok: !dudosos.length, lv: true, txt: dudosos.length ? T('Campos a confirmar por una persona: ', 'Fields for a person to confirm: ') + dudosos.map(function (f) { return T(f[1], f[2]); }).join(', ') : T('Todos los campos leídos con confianza', 'All fields read with confidence') });
  if (!TRY.op) { var fact = c.impuesto === 'IVA' ? Math.round(c.base / 0.21 * 1.21) : Math.round(c.base * 1.21); TRY.op = { facturado: fact, otras: 0, transferido: Math.round((fact - c.importe) * 100) / 100 }; }
  var o = TRY.op, saldo = Math.round((o.facturado - o.transferido - o.otras - c.importe) * 100) / 100;
  var malos = ctl.filter(function (x) { return !x.ok; });
  var alic = ctl.filter(function (x) { return x.k === 'alic'; })[0];
  var draft = alic && !alic.ok && alic.dif > PARAM.tolerancia ? T('Para: ' + (c.agente || 'el agente') + '\nAsunto: Retención ' + (c.jurisdiccion ? 'IIBB ' + c.jurisdiccion : '') + ' · constancia ' + c.numero + '\n\nHola:\n\nEn la constancia ' + c.numero + ' nos retuvieron al ' + pct(c.alic) + ' (' + ars(c.importe) + '). Según el padrón vigente nuestra alícuota es ' + pct(TRY.padron) + ' (' + ars(alic.esperado) + ').\n\n¿Nos confirman la devolución de ' + ars(alic.dif) + ' o su compensación en el próximo pago?\n\nGracias,\nCobranzas',
    'To: ' + (c.agente || 'the agent') + '\nSubject: Withholding · certificate ' + c.numero + '\n\nHello,\n\nOn certificate ' + c.numero + ' you withheld at ' + pct(c.alic) + ' (' + ars(c.importe) + '). Per the current registry our rate is ' + pct(TRY.padron) + ' (' + ars(alic.esperado) + ').\n\nCould you refund ' + ars(alic.dif) + ' or offset it on your next payment?\n\nThanks,\nCollections') : '';
  $('#t-out').innerHTML = '<div class="cd"><div class="ch k"><span>' + T('Controles (mismas reglas que el lote)', 'Checks (same rules as the batch)') + '</span><span>' + (ctl.length - malos.length) + '/' + ctl.length + '</span></div><div class="cb">' +
    (REF ? '<div class="sl"><label>' + (c.impuesto === 'GAN' ? T('Alícuota del régimen de Ganancias', 'Income-tax regime rate') : T('Alícuota de referencia ', 'Reference rate ') + (c.jurisdiccion || '')) + ' % <span class="muted">(' + esc(TRY.padronOrigen || '') + T(', editable', ', editable') + ')</span></label><input type="text" id="t-pad" value="' + (TRY.padron === '' ? '' : String(Math.round(TRY.padron * 1e6) / 1e4).replace('.', ',')) + '" style="width:70px"></div>' : '') +
    ctl.map(function (x) { var cl = x.ok ? 'ok' : x.lv ? 'lv' : 'no'; return '<div class="ctl ' + cl + '"><span class="i">' + (x.ok ? '✓' : x.lv ? '!' : '✗') + '</span><span>' + esc(x.txt) + '</span></div>'; }).join('') + '</div></div>' +
    '<div class="cd"><div class="ch ' + (malos.length || Math.abs(saldo) > PARAM.tolerancia ? 'ac' : 'k') + '"><span>' + T('Conciliación y resultado', 'Reconciliation and result') + '</span><span>' + (malos.length || Math.abs(saldo) > PARAM.tolerancia ? T('va a excepciones', 'goes to exceptions') : T('lista para cargar', 'ready to load')) + '</span></div><div class="cb">' +
    '<p class="note">' + T('Datos de la orden de pago de esta retención (editables):', 'Payment order for this withholding (editable):') + '</p>' +
    '<div class="sl"><label>' + T('Facturado', 'Invoiced') + '</label><input type="text" data-o="facturado" value="' + o.facturado.toLocaleString('es-AR') + '"></div>' +
    '<div class="sl"><label>' + T('Transferido', 'Paid') + '</label><input type="text" data-o="transferido" value="' + o.transferido.toLocaleString('es-AR') + '"></div>' +
    '<div class="sl"><label>' + T('Otras retenciones de la OP (con constancia)', 'Other withholdings on the PO (with certificate)') + '</label><input type="text" data-o="otras" value="' + o.otras.toLocaleString('es-AR') + '"></div>' +
    '<div class="eq" style="margin:8px 0">' + T('Facturado', 'Invoiced') + ' <b>' + ars(o.facturado) + '</b> = ' + T('transferido', 'paid') + ' <b>' + ars(o.transferido) + '</b> + ' + T('esta constancia', 'this certificate') + ' <b>' + ars(c.importe) + '</b>' + (o.otras ? ' + ' + T('otras', 'others') + ' <b>' + ars(o.otras) + '</b>' : '') + '</div>' +
    '<div class="row"><span class="k">' + T('Saldo', 'Balance') + '</span><span class="v ' + (Math.abs(saldo) > PARAM.tolerancia ? 'acc' : '') + '"><b>' + ars(saldo) + '</b>' + (Math.abs(saldo) > PARAM.tolerancia ? ' · ' + T('falta constancia o hay diferencia', 'missing certificate or difference') : ' · ' + T('cierra', 'balances')) + '</span></div>' +
    '<div class="row"><span class="k">' + T('Cuenta', 'Account') + '</span><span class="v">' + (PARAM.cuentas[c.impuesto] || '—') + '</span></div>' +
    '<div class="row"><span class="k">' + T('Crédito fiscal', 'Tax credit') + '</span><span class="v">' + ars(c.importe) + '</span></div>' +
    (draft ? '<div class="kicker" style="margin-top:10px">' + T('Borrador de reclamo · no se envía sin aprobación', 'Claim draft · nothing is sent without approval') + '</div><div class="mail">' + esc(draft) + '</div>' : '') +
    '</div></div>';
  var pad = $('#t-pad'); if (pad) pad.onchange = function () { TRY.padron = pad.value === '' ? '' : (lectorNum(pad.value) || 0) / 100; TRY.padronOrigen = T('cargada a mano', 'entered by hand'); evaluarTry(); };
  $$('#t-out [data-o]').forEach(function (el) { el.onchange = function () { TRY.op[el.dataset.o] = lectorNum(el.value) || 0; evaluarTry(); }; });
  sistemasTry(c, !(malos.length || Math.abs(saldo) > PARAM.tolerancia), saldo);
}


/* ── Cómo queda en tus sistemas (vista simulada) ── */
TRY.vista = 'sap';
TRY.hist = [];
try { TRY.hist = JSON.parse(sessionStorage.getItem('aiq_ret_hist') || '[]'); } catch (e) {}
function cuentaSAP(c) { return { IIBB: '1140301', GAN: '1140101', IVA: '1140201' }[c.impuesto] || '1140900'; }
function sistemasTry(c, ok, saldo) {
  var el = $('#t-sys'); if (!el) return;
  var est = ok ? T('Conciliada', 'Reconciled') : T('En excepción', 'Exception');
  var hoy = new Date().toISOString().slice(0, 10).split('-').reverse().join('.');
  var fdoc = (c.fecha || '').split('-').reverse().join('.');
  var desc = (c.impuesto === 'GAN' ? 'Ret. Ganancias' : c.impuesto === 'IVA' ? 'Ret. IVA' : 'Ret. IIBB ' + (c.jurisdiccion || '')) + ' ' + (c.numero || '');
  var cli = 'C' + String(c.cuitAgente || '').replace(/\D/g, '').slice(2, 10);
  var nfm = function (n) { return Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var tabs = [['sap', T('ERP · asiento (estilo SAP)', 'ERP · journal entry (SAP-style)')], ['crm', T('CRM · ficha del cliente (estilo Salesforce)', 'CRM · customer record (Salesforce-style)')], ['dash', T('Tablero de retenciones', 'Withholdings dashboard')]];
  var html = '<div class="sub">' + T('Cómo queda en tus sistemas', 'How it lands in your systems') + '</div>' +
    '<div class="stabs" id="t-vt">' + tabs.map(function (t) { return '<button class="stab' + (TRY.vista === t[0] ? ' on' : '') + '" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
  if (TRY.vista === 'sap') {
    html += '<div class="erp"><div class="erp-t"><span>' + T('Contabilizar documento: vista de resumen', 'Post document: overview') + '</span><span>' + (ok ? T('Listo para contabilizar', 'Ready to post') : T('Retenido: espera aprobación', 'Held: awaiting approval')) + '</span></div>' +
      '<div class="erp-h">' +
      [[T('Sociedad', 'Company code'), '1000'], [T('Clase de documento', 'Document type'), 'DZ'], [T('Fecha documento', 'Document date'), fdoc], [T('Fecha contable', 'Posting date'), hoy], [T('Referencia', 'Reference'), c.numero || ''], [T('Texto cabecera', 'Header text'), desc.slice(0, 25)], [T('Moneda', 'Currency'), 'ARS']].map(function (f) { return '<div><label>' + f[0] + '</label><span>' + esc(f[1]) + '</span></div>'; }).join('') +
      '</div><table class="erp-g"><thead><tr><th>Pos</th><th>CT</th><th>' + T('Cuenta', 'Account') + '</th><th>' + T('Denominación', 'Description') + '</th><th style="text-align:right">' + T('Importe', 'Amount') + '</th><th>' + T('Asignación', 'Assignment') + '</th></tr></thead><tbody>' +
      '<tr><td>001</td><td>40</td><td>' + cuentaSAP(c) + '</td><td>' + esc((PARAM.cuentas[c.impuesto] || '').replace(/^[\d.]+ /, '') + (c.jurisdiccion ? ' ' + c.jurisdiccion : '')) + '</td><td style="text-align:right">' + nfm(c.importe) + '</td><td>' + esc(c.numero || '') + '</td></tr>' +
      '<tr><td>002</td><td>15</td><td>' + cli + '</td><td>' + esc(c.agente || '') + '</td><td style="text-align:right">' + nfm(c.importe) + '-</td><td>' + esc(c.numero || '') + '</td></tr>' +
      '</tbody></table><div class="erp-f"><span>' + T('Debe', 'Debit') + ' ' + nfm(c.importe) + ' · ' + T('Haber', 'Credit') + ' ' + nfm(c.importe) + ' · ' + T('Saldo', 'Balance') + ' 0,00</span><span class="' + (ok ? 'okc' : 'wrc') + '">' + (ok ? '● ' + T('Se contabiliza al aprobar el lote', 'Posts when the batch is approved') : '● ' + T('No se contabiliza: está en excepciones', 'Not posted: it is in exceptions')) + '</span></div></div>' +
      '<p class="note" style="margin-top:6px">' + T('Vista simulada. En el cliente se carga por BAPI, IDoc o archivo de carga masiva, con la sociedad, cuentas y clase de documento que use. CT 40 = debe a cuenta de mayor, CT 15 = haber al cliente (compensa la partida abierta).', 'Simulated view. At the client it loads via BAPI, IDoc or a bulk upload file, with its own company code, accounts and document type. PK 40 = G/L debit, PK 15 = customer credit (clears the open item).') + '</p>';
  } else if (TRY.vista === 'crm') {
    var regs = [{ n: c.numero, i: c.impuesto + (c.jurisdiccion ? ' ' + c.jurisdiccion : ''), f: fdoc, m: c.importe, e: est, nuevo: 1 }].concat(TRY.hist.filter(function (h) { return h.cuitAgente === c.cuitAgente && h.numero !== c.numero; }).map(function (h) { return { n: h.numero, i: h.impuesto + (h.jurisdiccion ? ' ' + h.jurisdiccion : ''), f: (h.fecha || '').split('-').reverse().join('.'), m: h.importe, e: h.estado }; }));
    html += '<div class="crm"><div class="crm-h"><div class="crm-ic">🏢</div><div><div class="crm-k">' + T('Cuenta', 'Account') + '</div><div class="crm-n">' + esc(c.agente || T('(sin nombre)', '(no name)')) + '</div></div></div>' +
      '<div class="crm-hl">' + [['CUIT', c.cuitAgente], [T('Tipo', 'Type'), T('Cliente · agente de retención', 'Customer · withholding agent')], [T('Retenciones del mes', 'Withholdings this month'), ars(regs.reduce(function (s, r) { return s + (Number(r.m) || 0); }, 0))], [T('Excepciones abiertas', 'Open exceptions'), regs.filter(function (r) { return /excep/i.test(r.e); }).length]].map(function (f) { return '<div><label>' + f[0] + '</label><span>' + esc(f[1]) + '</span></div>'; }).join('') + '</div>' +
      '<div class="crm-rl"><div class="crm-rt">' + T('Retenciones', 'Withholdings') + ' (' + regs.length + ')</div><table><thead><tr><th>' + T('Constancia', 'Certificate') + '</th><th>' + T('Impuesto', 'Tax') + '</th><th>' + T('Fecha', 'Date') + '</th><th style="text-align:right">' + T('Importe', 'Amount') + '</th><th>' + T('Estado', 'Status') + '</th></tr></thead><tbody>' +
      regs.map(function (r) { return '<tr' + (r.nuevo ? ' class="new"' : '') + '><td><a>' + esc(r.n || '—') + '</a></td><td>' + esc(r.i) + '</td><td>' + esc(r.f) + '</td><td style="text-align:right">' + ars(r.m) + '</td><td>' + esc(r.e) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="crm-act"><b>' + T('Actividad', 'Activity') + '</b> · ' + (ok ? T('AI-Q registró la retención y la concilió con la orden de pago.', 'AI-Q logged the withholding and matched it to the payment order.') : T('AI-Q abrió una tarea para Cobranzas: revisar la constancia antes de cargarla.', 'AI-Q opened a task for Collections: review the certificate before loading it.')) + '</div></div>' +
      '<p class="note" style="margin-top:6px">' + T('Vista simulada. En el CRM queda como objeto «Retención» relacionado a la cuenta del cliente, para que comercial vea qué le retienen y qué está en reclamo.', 'Simulated view. In the CRM it becomes a "Withholding" object related to the customer account, so sales sees what is withheld and what is being claimed.') + '</p>';
  } else {
    var R = resumenLote(CONSTANCIAS), por = {};
    R.lineas.forEach(function (l) { var k = l.impuesto === 'IIBB' ? 'IIBB ' + l.jurisdiccion : l.impuesto === 'GAN' ? T('Ganancias', 'Income tax') : T('IVA', 'VAT'); por[k] = (por[k] || 0) + l.importe; });
    var todas = TRY.hist.filter(function (h) { return h.numero !== c.numero; }).concat([{ impuesto: c.impuesto, jurisdiccion: c.jurisdiccion, importe: c.importe, estado: est, nuevo: 1 }]);
    var extra = {};
    todas.forEach(function (h) { var k = h.impuesto === 'IIBB' ? 'IIBB ' + (h.jurisdiccion || '?') : h.impuesto === 'GAN' ? T('Ganancias', 'Income tax') : T('IVA', 'VAT'); extra[k] = (extra[k] || 0) + (Number(h.importe) || 0); });
    var keys = Object.keys(Object.assign({}, por, extra)).sort(function (a, b) { return ((por[b] || 0) + (extra[b] || 0)) - ((por[a] || 0) + (extra[a] || 0)); });
    var max = Math.max.apply(null, keys.map(function (k) { return (por[k] || 0) + (extra[k] || 0); })) || 1;
    var totExtra = todas.reduce(function (s, h) { return s + (Number(h.importe) || 0); }, 0);
    var excAb = EXC_INI.filter(function (e) { return !S.res[e.op]; }).length + todas.filter(function (h) { return /excep/i.test(h.estado); }).length;
    html += '<div class="kpis"><div class="kpi"><div class="l">' + T('Crédito fiscal del mes', 'Tax credit this month') + '</div><div class="v acc">' + ars(R.total + totExtra) + '</div><div class="s">' + T('lote + tus pruebas', 'batch + your tests') + '</div></div>' +
      '<div class="kpi"><div class="l">' + T('Constancias', 'Certificates') + '</div><div class="v">' + (CONSTANCIAS.filter(function (x) { return !x.duplicada; }).length + todas.length) + '</div><div class="s">' + todas.length + ' ' + T('cargadas por vos', 'uploaded by you') + '</div></div>' +
      '<div class="kpi"><div class="l">' + T('Excepciones abiertas', 'Open exceptions') + '</div><div class="v">' + excAb + '</div><div class="s">' + T('esperan a una persona', 'waiting for a person') + '</div></div>' +
      '<div class="kpi"><div class="l">' + T('Última constancia', 'Latest certificate') + '</div><div class="v" style="font-size:18px">' + esc(est) + '</div><div class="s">' + esc((c.agente || '').slice(0, 34)) + '</div></div></div>' +
      '<div class="cd"><div class="ch k"><span>' + T('Crédito fiscal por impuesto y jurisdicción', 'Tax credit by tax and province') + '</span><span><span class="chip ac" style="background:none">■</span> ' + T('tus pruebas', 'your tests') + '</span></div><div class="cb bars">' +
      keys.map(function (k) { var a = por[k] || 0, b = extra[k] || 0; return '<div class="b"><span>' + esc(k) + '</span><span class="x" style="display:flex"><i class="ba" style="width:' + (a / max * 100) + '%"></i><i class="bb" style="width:' + (b / max * 100) + '%"></i></span><span class="r">' + ars(a + b) + '</span></div>'; }).join('') + '</div></div>';
  }
  html += '<div class="btnrow" style="margin-top:10px"><button class="btn sm" id="t-add">' + T('＋ Guardar esta constancia en el tablero de la sesión', '＋ Save this certificate to the session dashboard') + '</button>' + (TRY.hist.length ? '<button class="btn sm" id="t-clr">' + T('Vaciar mis pruebas', 'Clear my tests') + ' (' + TRY.hist.length + ')</button>' : '') + '</div>';
  el.innerHTML = html;
  $$('#t-vt .stab').forEach(function (b) { b.onclick = function () { TRY.vista = b.dataset.v; sistemasTry(c, ok, saldo); }; });
  $('#t-add').onclick = function () {
    TRY.hist = TRY.hist.filter(function (h) { return !(h.numero === c.numero && h.cuitAgente === c.cuitAgente); });
    TRY.hist.push({ agente: c.agente, cuitAgente: c.cuitAgente, numero: c.numero, impuesto: c.impuesto, jurisdiccion: c.jurisdiccion, fecha: c.fecha, importe: c.importe, estado: est });
    try { sessionStorage.setItem('aiq_ret_hist', JSON.stringify(TRY.hist)); } catch (e) {}
    TRY.vista = 'dash'; sistemasTry(c, ok, saldo);
  };
  var clr = $('#t-clr'); if (clr) clr.onclick = function () { TRY.hist = []; try { sessionStorage.removeItem('aiq_ret_hist'); } catch (e) {} sistemasTry(c, ok, saldo); };
}

/* ── recorrido automático ── */
async function play() {
  if (S.auto) { parar(); return; }
  S.auto = true; document.body.classList.add('auto'); pintarNav();
  // arranca limpio
  S.res = {}; var c = cById('C12'); c.importe = c.leido; c.confianza = 0.62; calcular();
  var i = S.step >= N_RECORRIDO - 1 ? 0 : S.step;
  for (; i < N_RECORRIDO && S.auto; i++) {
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
// ?paso=try (o el número del paso) abre la demo directo en ese paso: la usa el marco de ai-q.fit
var PASO0 = (function () {
  var p = Q.get('paso'); if (!p) return 0;
  var i = STEPS.findIndex(function (s) { return s.k === p; });
  if (i < 0) i = parseInt(p, 10);
  return (i >= 0 && i < STEPS.length) ? i : 0;
})();
ir(PASO0, true);
if (Q.get('auto') === '1') setTimeout(play, 1200);
