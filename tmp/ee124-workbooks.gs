/* TEMPORARY: builds the EE124 Course Outcome Assessment Workbooks from the
 * EE121 BSEE 2A section workbook (department-template layout, no linked form).
 * Run tmpEE124Main / tmpEE124A / tmpEE124B once each, then delete this code. */
var TMP124 = {
  SRC: '1cCuJ46yl7KaF99SZfypWb62QCqbS9b7_MO3Nvb88bfk',
  A: ['BSEE 2-A', 'https://docs.google.com/spreadsheets/d/1FqvEb551Nb6rDwBxqgUfZAnJigsd9J0oG_JnuBdZKh4/edit'],
  B: ['BSEE 2-B', 'https://docs.google.com/spreadsheets/d/1yXRdA8jz1MOYV7alDcoNCy69pv5cvtg39hKGrRDU2YE/edit'],
  COS: [
    'Apply nodal and mesh analysis, superposition, Thévenin’s and Norton’s theorems, and complex power to calculate the voltages, currents and power of single-phase AC circuits, including power factor correction and maximum power transfer.',
    'Analyze the frequency response of series and parallel resonant circuits, and design basic filters for a given cutoff frequency.',
    'Analyze magnetically-coupled circuits, ideal transformers and two-port networks, using mutual inductance and network parameters (z, y, h, ABCD) to calculate currents, voltages and impedances.',
    'Analyze balanced and unbalanced three-phase systems: line and phase quantities, three-phase power and wattmeter readings, the per-unit system and symmetrical components.'
  ],
  ITEMS: [
    ['ME', 'ME', 'Midterm Exam', { 1: 0.375, 2: 0.25, 3: 0.375 }],
    ['FE', 'FE', 'Final Exam', { 3: 0.25, 4: 0.75 }],
    ['UE1', 'UE', 'Unit Exam No. 1', { 1: 1 }], ['UE2', 'UE', 'Unit Exam No. 2', { 1: 1 }],
    ['UE3', 'UE', 'Unit Exam No. 3', { 2: 1 }], ['UE4', 'UE', 'Unit Exam No. 4', { 3: 1 }],
    ['UE5', 'UE', 'Unit Exam No. 5', { 4: 1 }], ['UE6', 'UE', 'Unit Exam No. 6', { 4: 1 }],
    ['UE7', 'UE', 'Unit Exam No. 7', { 3: 1 }],
    ['PS', 'PS', 'Problem Set', { 1: 0.1875, 2: 0.125, 3: 0.3125, 4: 0.375 }]
  ],
  COMP_ROW: { ME: 31, FE: 32, UE: 33, PS: 34 },
  CO_COL: { 1: 'J', 2: 'K', 3: 'L', 4: 'M' }
};

function tmpEE124Main() { return tmp124Build_('Course Outcome Assessment Workbook (EE124)', [TMP124.A, TMP124.B], 'BSEE 2-A, BSEE 2-B', true); }
function tmpEE124A() { return tmp124Build_('Course Outcome Assessment Workbook (EE124) - BSEE 2-A', [TMP124.A], 'BSEE 2-A', false); }
function tmpEE124B() { return tmp124Build_('Course Outcome Assessment Workbook (EE124) - BSEE 2-B', [TMP124.B], 'BSEE 2-B', false); }

function tmp124Col_(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; }

function tmp124Build_(name, sections, label, isMain) {
  var src = DriveApp.getFileById(TMP124.SRC);
  var parent = src.getParents().hasNext() ? src.getParents().next() : DriveApp.getRootFolder();
  var file = src.makeCopy(name, parent);
  var ss = SpreadsheetApp.openById(file.getId());
  var log = [name + ' → ' + file.getId()];
  ss.getSheets().forEach(function (sh) { if (sh.getCharts().length) log.push('charts on ' + sh.getName() + ': ' + sh.getCharts().length); });

  // ---- text
  ss.createTextFinder('EE121').matchCase(true).replaceAllWith('EE124');
  ss.createTextFinder('BSEE 2A').matchCase(true).replaceAllWith(label);

  // ---- Setup
  var su = ss.getSheetByName('Setup');
  su.getRange('C8:C13').setValues([['EE124'], ['Electrical Circuits II'], [label], ['2nd'], ['2025-2026'], ['Darrel D. Pasalo']]);
  su.getRange('B19:C26').clearContent();
  su.getRange('B19:C22').setValues(TMP124.COS.map(function (t, i) { return ['CO' + (i + 1), t]; }));
  su.getRange('J39:Q39').setValues([['CO1', 'CO2', 'CO3', 'CO4', '', '', '', '']]);
  su.getRange('B40:C69').clearContent(); su.getRange('E40:F69').clearContent(); su.getRange('I40:Q69').clearContent();
  TMP124.ITEMS.forEach(function (it, k) {
    var r = 40 + k;
    su.getRange(r, 2, 1, 2).setValues([[it[0], it[1]]]);
    su.getRange(r, 5).setValue(100);
    var row = ['', '', '', '', '', '', '', ''];
    Object.keys(it[3]).forEach(function (co) { row[Number(co) - 1] = it[3][co]; });
    su.getRange(r, 9, 1, 9).setValues([[it[2]].concat(row)]);
  });

  // ---- Course Assessment Plan
  var pl = ss.getSheetByName('Course Assessment Plan');
  pl.getRange('P3:V10').setValues([
    ['Unit 1', 'CO1', 4, 1, '', 1, 1], ['Unit 2', 'CO1', 8, 1, '', 1, 1], ['Unit 3', 'CO2', 8, 1, '', 1, 1],
    ['Unit 4', 'CO3', 12, 1, '', 1, 1], ['Unit 5', 'CO4', 16, '', 1, 1, 1], ['Unit 6', 'CO4', 8, '', 1, 1, 1],
    ['Unit 7', 'CO3', 8, '', 1, 1, 1], ['', '', '', '', '', '', '']]);
  pl.getRange('H13:H19').copyTo(pl.getRange('I13:I19'));
  pl.getRange('I13').setFormula('=Setup!B22');
  pl.insertRowsBefore(37, 4);
  pl.getRange('B33:F36').copyTo(pl.getRange('B37:F40'));
  var f = pl.getRange('B37:F40').getFormulas().map(function (row) {
    return row.map(function (x) { return x.replace(/H\$13/g, 'I$13').replace(/H\$14:H\$19/g, 'I$14:I$19'); });
  });
  pl.getRange('B37:F40').getFormulas().forEach(function (row, i) {
    row.forEach(function (x, j) { if (x) pl.getRange(37 + i, 2 + j).setFormula(f[i][j]); });
  });
  pl.getRange('F41').setFormula('=SUM(F25:F40)');
  // right-hand tables: a CO4 row in each
  pl.getRange('S24:X24').insertCells(SpreadsheetApp.Dimension.ROWS);
  pl.getRange('S23:X23').copyTo(pl.getRange('S24:X24'));
  pl.getRange('S24').setFormula('=I$13');
  ['T', 'U', 'V', 'W'].forEach(function (c) { pl.getRange(c + '25').setFormula('=SUM(' + c + '21:' + c + '24)'); });
  pl.getRange('S33:X33').insertCells(SpreadsheetApp.Dimension.ROWS);
  pl.getRange('S32:X32').copyTo(pl.getRange('S33:X33'));
  var g = pl.getRange('S33:X33').getFormulas()[0];
  g.forEach(function (x, j) { if (x) pl.getRange(33, 19 + j).setFormula(x.replace(/H\$14:H\$19/g, 'I$14:I$19')); });
  log.push('plan S29:X34 ' + JSON.stringify(pl.getRange('S29:X34').getFormulas().map(function (r) { return r[0]; })));

  // ---- Class Record: ME1-3, FE1-2, UE1-7, PS1-4
  var cr = ss.getSheetByName('Class Record');
  var maxR = cr.getMaxRows(), maxC = cr.getMaxColumns();
  var TPL = { ME: [3, 4, 5], FE: [6, 7, 10], UE: [11, 12, 27], PS: [28, 29, 34] };
  cr.insertColumnsAfter(maxC, 12);
  var scratch = {}, widths = {}, sc = maxC + 1;
  Object.keys(TPL).forEach(function (k) {
    scratch[k] = [];
    TPL[k].forEach(function (c) {
      cr.getRange(1, c, maxR, 1).copyTo(cr.getRange(1, sc, maxR, 1), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
      widths[sc] = cr.getColumnWidth(c);
      scratch[k].push(sc++);
    });
  });
  cr.insertColumnsBefore(35, 4);                         // SEM GRADE: AI → AM
  Object.keys(scratch).forEach(function (k) { scratch[k] = scratch[k].map(function (c) { return c + 4; }); });
  var w2 = {}; Object.keys(widths).forEach(function (c) { w2[Number(c) + 4] = widths[c]; }); widths = w2;
  cr.getRange('C3:AL3').breakApart();
  cr.getRange(3, 3, maxR - 2, 36).clearContent();
  var col = 3, groups = [];
  ['ME', 'FE', 'UE', 'PS'].forEach(function (comp) {
    var start = col;
    TMP124.ITEMS.forEach(function (it, k) {
      if (it[1] !== comp) return;
      var r = 40 + k, cos = Object.keys(it[3]).sort(), multi = cos.length > 1;
      cos.forEach(function (co, n) {
        var sfx = multi ? '&"' + (n + 1) + '"' : '', cc = TMP124.CO_COL[co];
        var fmt = function (c, which) {
          var s = scratch[comp][which];
          cr.getRange(1, s, maxR, 1).copyTo(cr.getRange(1, c, maxR, 1), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
          cr.setColumnWidth(c, widths[s]);
        };
        fmt(col, 0); fmt(col + 1, 1);
        cr.getRange(4, col, 4, 2).setFormulas([
          ['=Setup!$' + cc + '$39', '=Setup!$G$' + r + '*Setup!$' + cc + '$' + r],
          ['=Setup!$B$' + r + sfx, multi ? '="%"&Setup!$B$' + r + sfx : '="%"'],
          ['=Setup!$E$' + r, '=100'],
          ["=ARRAYFORMULA(IF('Class Data'!$B$9:$B$208=\"\",\"\",'Class Data'!$" + tmp124Col_(5 + k) + "$9:$" + tmp124Col_(5 + k) + "$208))",
           "=ARRAYFORMULA(IF('Class Data'!$B$9:$B$208=\"\",\"\",'Class Data'!$" + tmp124Col_(36 + k) + "$9:$" + tmp124Col_(36 + k) + "$208))"]]);
        col += 2;
      });
    });
    var a = tmp124Col_(start), b = tmp124Col_(col - 1);
    var s2 = scratch[comp][2];
    cr.getRange(1, s2, maxR, 1).copyTo(cr.getRange(1, col, maxR, 1), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    cr.setColumnWidth(col, widths[s2]);
    cr.getRange(5, col, 3, 1).setFormulas([['="%"&Setup!$B$' + TMP124.COMP_ROW[comp]], ['=100'],
      ['=ARRAYFORMULA(IF($B$7:$B$206="","",LET(w,IF((LEFT(' + a + '$5:' + b + '$5,1)="%")*ISNUMBER(' + a + '$4:' + b + '$4),' + a + '$4:' + b + '$4,0),p,' + a + '7:' + b + '206,d,MMULT(IF(ISNUMBER(p),1,0),TRANSPOSE(w)),n,MMULT(IF(ISNUMBER(p),p,0),TRANSPOSE(w)),IF(d=0,"",n/d))))']]);
    groups.push([start, col, comp]);
    col += 1;
  });
  groups.forEach(function (gp) {
    var rg = cr.getRange(3, gp[0], 1, gp[1] - gp[0] + 1);
    rg.merge();
    cr.getRange(3, gp[0]).setFormula('=Setup!$B$' + TMP124.COMP_ROW[gp[2]] + '&" - "&TEXT(Setup!$D$' + TMP124.COMP_ROW[gp[2]] + ',"0%")');
  });
  cr.deleteColumns(maxC + 5, 12);
  log.push('class record ends at ' + tmp124Col_(col - 1) + ', SEM at ' + cr.getRange('AM4').getValue());

  // ---- Direct Assessment: CO4 block R:V
  var da = ss.getSheetByName('Direct Assessment');
  var dLast = da.getLastRow();
  da.insertColumnsBefore(18, 5);
  da.getRange(13, 13, dLast - 12, 5).copyTo(da.getRange(13, 18, dLast - 12, 5));
  da.getRange('R13').setFormula("='Course Assessment Plan'!B37");
  da.getRange('R14').setFormula("='Course Assessment Plan'!F37");
  da.getRange('R15').setFormula("=TRANSPOSE('Course Assessment Plan'!C37:C40)");
  da.getRange('R16').setFormula("=TRANSPOSE('Course Assessment Plan'!E37:E40)");
  for (var c = 0; c < 5; c++) da.setColumnWidth(18 + c, da.getColumnWidth(13 + c));
  var wf = da.getRange(17, 23, dLast - 16, 1).getFormulas();
  wf.forEach(function (row, i) {
    if (!row[0]) return;
    da.getRange(17 + i, 23).setFormula(row[0].replace(/\{G(\d+),L\1,Q\1\}/, '{G$1,L$1,Q$1,V$1}').replace('{$C$14,$H$14,$M$14}', '{$C$14,$H$14,$M$14,$R$14}'));
  });
  var dsum = tmp124FindRow_(da, /^Number of Students Achieving/);
  da.getRange(dsum - 1, 6, 4, 1).insertCells(SpreadsheetApp.Dimension.COLUMNS);
  da.getRange(dsum - 1, 5, 4, 1).copyTo(da.getRange(dsum - 1, 6, 4, 1));
  da.getRange(dsum - 1, 6).setFormula('=R13');
  [0, 1].forEach(function (i) { var x = da.getRange(dsum + i, 6).getFormula(); da.getRange(dsum + i, 6).setFormula(x.replace(/R\$/g, 'V$')); });
  log.push('direct summary ' + JSON.stringify(da.getRange(dsum - 1, 3, 4, 5).getFormulas()));

  // ---- Indirect Assessment: CO4 at F, %CO4 at K
  var ia = ss.getSheetByName('Indirect Assessment');
  var iLast = ia.getLastRow();
  ia.insertColumnsBefore(6, 1);
  ia.getRange(12, 5, iLast - 11, 1).copyTo(ia.getRange(12, 6, iLast - 11, 1));
  ia.getRange('F12').setFormula("='Course Assessment Plan'!B37");
  ia.insertColumnsBefore(11, 1);
  var isum = tmp124FindRow_(ia, /^Number of Students Achieving/);
  ia.getRange(12, 10, isum - 14, 1).copyTo(ia.getRange(12, 11, isum - 14, 1));
  ia.getRange('K13').setFormula("='Course Assessment Plan'!F37");
  var mf = ia.getRange(15, 13, isum - 17, 1).getFormulas();
  mf.forEach(function (row, i) {
    if (!row[0]) return;
    ia.getRange(15 + i, 13).setFormula(row[0].replace(/H(\d+):J\1/, 'H$1:K$1').replace('H$13:J$13', 'H$13:K$13'));
  });
  ia.getRange(isum - 1, 5, 4, 1).copyTo(ia.getRange(isum - 1, 6, 4, 1));
  log.push('indirect summary ' + JSON.stringify(ia.getRange(isum - 1, 3, 4, 5).getFormulas()));

  // ---- Comparison
  var cm = ss.getSheetByName('Comparison');
  cm.insertColumnsBefore(6, 1);
  cm.getRange('E2:E4').copyTo(cm.getRange('F2:F4'));
  cm.getRange('F2').setFormula("='Course Assessment Plan'!B37");
  log.push('comparison ' + JSON.stringify(cm.getRange('B2:G4').getFormulas()));

  // ---- Portal Link, survey, lab table, how-to
  var pk = ss.getSheetByName('Portal Link');
  pk.getRange('B6:C11').clearContent();
  pk.getRange(6, 2, sections.length, 2).setValues(sections);
  var si = ss.getSheetByName('Survey Import');
  if (si) si.getRange('A1').setValue('');
  var fg = ss.getSheetByName('Final Grade');
  fg.getRange('L9:M208').clearContent();
  var items = ss.getSheetByName('Survey Items');
  if (items) {
    items.getRange('C5:C6').clearContent();
    var v = items.getDataRange().getValues(), rows = [];
    v.forEach(function (r, i) { if (/^CO\d+$/.test(String(r[1]).trim())) rows.push(i + 1); });
    var stmts = [];
    var mt = master_().getSheetByName('UnitOutcomes');
    readTable_(mt).rows.forEach(function (r) { if (str_(r['Subject ID']) === 'SUB-MWTWIN8NQGL8') stmts.push([str_(r['CO']), 'Unit ' + r['Unit No'] + ': ' + str_(r['Statement'])]); });
    rows.forEach(function (r, i) { items.getRange(r, 2, 1, 2).setValues([stmts[i] || ['', '']]); });
    if (stmts.length > rows.length) log.push('survey items: only ' + rows.length + ' rows for ' + stmts.length + ' statements');
  }
  var how = ss.getSheetByName('How to Use');
  var hv = how.getRange('A1:A40').getValues();
  hv.forEach(function (r, i) {
    var t = String(r[0]);
    if (/^4\. /.test(t)) how.getRange(i + 1, 1).setValue('4. Indirect assessment: for EE124 the students rate the "I can …" statements of each unit in the EE Grades portal (unit self-assessment, at the end of each unit). The portal puts those ratings into the Course Assessment Data Sheet. There is no Google Form, so this workbook\'s own Indirect Assessment tab stays empty.');
    if (/^5\. /.test(t)) how.getRange(i + 1, 1).setValue('5. Name the portal columns exactly as Setup column I (Midterm Exam, Final Exam, Unit Exam No. 1 … No. 7, Problem Set), or change the names in Setup column I to match the portal.');
    if (/^3\. Survey Items/.test(t)) how.getRange(i + 1, 1).setValue('3. Survey Items: lists the unit self-assessment statements and their COs (from the portal\'s UnitOutcomes tab), for reference.');
  });
  SpreadsheetApp.flush();
  Logger.log(log.join('\n'));
  return log;
}

function tmp124FindRow_(sh, re) {
  var v = sh.getRange(1, 2, sh.getLastRow(), 1).getValues();
  for (var i = 0; i < v.length; i++) if (re.test(String(v[i][0]))) return i + 1;
  throw new Error('row not found on ' + sh.getName());
}
