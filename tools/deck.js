const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');

/* ═══ brand ═══════════════════════════════════════════════════════════════ */
const DEEP='7A2A3C', PLUM='5C2032', PLUM_D='461826', PRIMARY='B8455A';
const SALMON='F1A9AB', BLUSH='FFE6EA', CANVAS='FCF4F2', SURF2='FFF7F6';
const LINE='F2E2E2', INK='2B1E23', INK2='5A4A50', INK3='8A777E';
const CLAY='C46A3D', WHITE='FFFFFF', DIM='E0C8CE', DIM2='9E7A83';

const SERIF='Cambria', SANS='Calibri';       // both metric-safe in QA and shipped with Office
const W=13.333, H=7.5, M=0.62;

const SHOTS='/private/tmp/claude-501/-Users-suhanasaigoli-Desktop-Projects-AIMCORP-Oona/85326977-2dac-4492-b5ce-7e9eeb410904/scratchpad/shots';
const MARK='/Users/suhanasaigoli/Desktop/Projects/AIMCORP/Oona/prototypes/assets/oona-mark-512.png';
const img = n => path.join(SHOTS, n + '.png');
function pngSize(p){ const b=fs.readFileSync(p); return { w:b.readUInt32BE(16), h:b.readUInt32BE(20) }; }

/* ── text measurement ─────────────────────────────────────────────────────
   Every text box is sized from an estimated line count rather than guessed,
   so nothing overflows. Advance widths are for the two safe-list fonts.   */
const AW = { Calibri: 0.479, Cambria: 0.505 };
function estLines(text, boxW, size, face) {
  if (!String(text).trim()) return 0;
  const aw = (AW[face] || 0.5) * size / 72;
  let total = 0;
  for (const para of String(text).split('\n')) {
    const cpl = Math.max(1, Math.floor(boxW / aw));
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { total += 1; continue; }
    let n = 1, line = 0;
    for (const w of words) {
      const need = w.length + (line ? 1 : 0);
      if (line + need > cpl && line > 0) { n++; line = w.length; } else { line += need; }
    }
    total += n;
  }
  return total;
}
/* generous: 1 spare line of slack for fonts that measure slightly wider */
const boxH = (text, w, size, face, lsPt, slack = 0.22) =>
  estLines(text, w, size, face) * (lsPt / 72) + slack;

const pres = new pptxgen();
pres.defineLayout({ name: 'OONA', width: W, height: H });
pres.layout = 'OONA';
pres.author = 'AIMCorp'; pres.company = 'AIMCorp';
pres.title = 'Oona — research built around women, designed around communities';

/* ═══ primitives ══════════════════════════════════════════════════════════ */
const shadow = o => ({ type:'outer', color:'7A2A3C', opacity:(o&&o.opacity)||0.16,
  blur:(o&&o.blur)||14, offset:(o&&o.offset)||4, angle:90 });

const slideLight = f => { const s = pres.addSlide(); s.background = { color: f || CANVAS }; return s; };
const slideDark  = ()  => { const s = pres.addSlide(); s.background = { color: PLUM }; return s; };

function mark(s,x,y,d){ s.addImage({ path: MARK, x, y, w:d, h:d }); }

function eyebrow(s, text, x, y, color) {
  s.addText(text, { x, y, w:8.4, h:0.26, isTextBox:true, margin:0, fontFace:SANS,
    fontSize:11, bold:true, charSpacing:2.2, color: color||INK3, valign:'middle' });
  return y + 0.26;
}
/* returns the bottom edge so callers can stack downward */
function title(s, text, o={}) {
  const size=o.size??36, ls=o.line??(size*1.18), w=o.w??9.2, x=o.x??M, y=o.y??0.9;
  const h = boxH(text, w, size, SERIF, ls, 0.26);
  s.addText(text, { x, y, w, h, isTextBox:true, margin:0, fontFace:SERIF,
    fontSize:size, color:o.color||DEEP, valign:'top', lineSpacing:ls });
  return y + h;
}
function body(s, text, o={}) {
  const size=o.size??14.5, ls=o.line??(size*1.5), w=o.w??5.4, x=o.x??M, y=o.y;
  const h = boxH(text, w, size, SANS, ls, 0.2);
  s.addText(text, { x, y, w, h, isTextBox:true, margin:0, fontFace:SANS, fontSize:size,
    color:o.color||INK2, valign:'top', lineSpacing:ls, bold:o.bold, italic:o.italic });
  return y + h;
}
function card(s,x,y,w,h,o={}) {
  s.addShape(pres.ShapeType.roundRect, { x,y,w,h, rectRadius:o.r??0.1,
    fill:{ color:o.fill||WHITE }, line:{ color:o.line||LINE, width:o.lw??1 },
    shadow: o.flat ? undefined : shadow({ opacity:0.1, blur:10, offset:2 }) });
}
/* fit an image inside a max box, preserving aspect; returns its real geometry */
function shot(s, name, x, y, maxW, maxH, o={}) {
  const p = img(name), sz = pngSize(p);
  /* a caption is part of the block, so reserve its height before fitting */
  const capH = o.caption ? boxH(o.caption, maxW, 10.5, SANS, 13.5, 0.14) + 0.12 : 0;
  maxH = Math.max(0.4, maxH - capH);
  const k = Math.min(maxW / sz.w, maxH / sz.h);
  let w = sz.w * k, h = sz.h * k;
  if (o.center) x = x + (maxW - w) / 2;
  s.addShape(pres.ShapeType.roundRect, { x:x-0.06, y:y-0.06, w:w+0.12, h:h+0.12,
    rectRadius:0.08, fill:{ color:WHITE }, line:{ color:LINE, width:1 },
    shadow: shadow({ opacity:0.18, blur:16, offset:5 }) });
  s.addImage({ path:p, x, y, w, h });
  let bottom = y + h + 0.06;
  if (o.caption) {
    const ch = boxH(o.caption, w, 10.5, SANS, 13.5, 0.14);
    s.addText(o.caption, { x, y:bottom + 0.06, w, h:ch, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:10.5, color:INK3, valign:'top', lineSpacing:13.5 });
    bottom += 0.06 + ch;
  }
  return { x, y, w, h, bottom };
}
function footerNote(s, text, o={}) {
  const w = W - 2*M - 0.62;                    // never runs under the page number
  s.addText(text, { x:M, y:H-0.5, w, h:0.3, isTextBox:true, margin:0,
    fontFace:SANS, fontSize:9.5, color:o.color||INK3, italic:true, valign:'middle' });
}
function pageMark(s, n, color) {
  s.addText(String(n), { x:W-M-0.44, y:H-0.5, w:0.44, h:0.3, isTextBox:true, margin:0,
    fontFace:SANS, fontSize:9.5, color:color||INK3, align:'right', valign:'middle' });
}
function stepCard(s, i, name, desc, x, y, w, h) {
  card(s, x, y, w, h, { flat:true });
  s.addShape(pres.ShapeType.ellipse, { x:x+0.24, y:y+0.26, w:0.42, h:0.42,
    fill:{ color:BLUSH }, line:{ color:SALMON, width:1 } });
  s.addText(String(i), { x:x+0.24, y:y+0.26, w:0.42, h:0.42, isTextBox:true, margin:0,
    fontFace:SANS, fontSize:12, bold:true, color:DEEP, align:'center', valign:'middle' });
  s.addText(name, { x:x+0.24, y:y+0.84, w:w-0.48, h:0.4, isTextBox:true, margin:0,
    fontFace:SERIF, fontSize:19, color:DEEP, valign:'middle' });
  s.addText(desc, { x:x+0.24, y:y+1.3, w:w-0.48, h:h-1.52, isTextBox:true, margin:0,
    fontFace:SANS, fontSize:11.5, color:INK2, valign:'top', lineSpacing:15 });
}

/* ═══ 1 · TITLE ═══════════════════════════════════════════════════════════ */
{
  const s = slideDark();
  s.addShape(pres.ShapeType.ellipse, { x:8.3, y:-1.5, w:7.2, h:7.2,
    fill:{ color:PLUM_D }, line:{ color:PLUM_D, width:0 } });
  mark(s, 10.05, 2.35, 2.5);
  mark(s, M, 0.62, 0.62);
  s.addText('oona', { x:M+0.78, y:0.58, w:2.4, h:0.4, isTextBox:true, margin:0,
    fontFace:SERIF, fontSize:22, color:BLUSH, valign:'middle' });
  s.addText('BY AIMCORP', { x:M+0.79, y:0.95, w:2.4, h:0.24, isTextBox:true, margin:0,
    fontFace:SANS, fontSize:9, bold:true, charSpacing:3, color:SALMON, valign:'middle' });
  title(s, 'Research built around women.\nDesigned around communities.',
    { y:2.42, w:9.3, size:40, line:50, color:WHITE });
  body(s, 'A research technology platform for women’s health, community health and global health research — built for the field, not the seminar room.',
    { y:4.78, w:7.9, size:15.5, color:DIM, line:23 });
  card(s, M, 5.98, 7.9, 0.86, { fill:PLUM_D, line:'7A3244', flat:true, r:0.08 });
  s.addText([
    { text:'Concept prototypes.  ', options:{ bold:true, color:SALMON } },
    { text:'Five working screens, a scope document and this deck. Nothing here is production software — every figure is synthetic.', options:{ color:DIM } }
  ], { x:M+0.28, y:5.98, w:7.34, h:0.86, isTextBox:true, margin:0,
    fontFace:SANS, fontSize:11.5, valign:'middle', lineSpacing:15 });
  s.addNotes('Opening frame. Oona is a concept, not a shipped product — say so in the first 30 seconds. The five prototypes are real and clickable; the platform behind them is not built.');
}

/* ═══ 2 · THE REALITY ═════════════════════════════════════════════════════ */
{
  const s = slideLight();
  eyebrow(s, 'THE REALITY', M, 0.58);
  let y = title(s, 'Community health research runs on an\nassembly of disconnected tools.',
    { y:0.92, w:8.8, size:33 });
  y = body(s, 'Every tool below is individually defensible. The assembly is where the research loses time, context and evidence.',
    { y:y+0.1, w:8.8, size:14 }) + 0.3;

  const tools = [
    ['Survey platform','Collects, but does not follow anyone over time'],
    ['Spreadsheets','Where the real participant tracker actually lives'],
    ['Messaging app','Field coordination, invisible to the dataset'],
    ['Transcription service','Qualitative data leaves and never comes back'],
    ['Statistical software','Analysis detached from how data was collected'],
    ['Dashboard tool','Shows what happened, not what it means'],
    ['National HIS','A reporting obligation, not a research instrument'],
    ['Paper','Still the most reliable tool offline']
  ];
  const cw = (W-2*M-3*0.24)/4, ch = 1.3;
  tools.forEach((t,i) => {
    const x = M + (i%4)*(cw+0.24), yy = y + Math.floor(i/4)*(ch+0.24);
    card(s, x, yy, cw, ch, { flat:true });
    s.addText(t[0], { x:x+0.2, y:yy+0.16, w:cw-0.4, h:0.34, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:13, bold:true, color:INK, valign:'middle' });
    s.addText(t[1], { x:x+0.2, y:yy+0.52, w:cw-0.4, h:0.64, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:10.5, color:INK3, valign:'top', lineSpacing:14 });
  });
  footerNote(s, 'Nothing in this picture is broken. Everything in it is separate.');
  pageMark(s, 2);
  s.addNotes('The problem is not tool quality. It is that the research lifecycle is stitched together by people, in spreadsheets and WhatsApp, and the seams are where evidence is lost.');
}

/* ═══ 3 · THE GAP ═════════════════════════════════════════════════════════ */
{
  const s = slideLight();
  eyebrow(s, 'THE GAP', M, 0.58);
  let y = title(s, 'Teams collect the data. Connecting it is\nthe part nobody built a tool for.',
    { y:0.92, w:9.6, size:33 }) + 0.28;

  const gaps = [
    ['Fieldwork','lives on devices, in low connectivity, days from a sync'],
    ['Participants','become rows in a spreadsheet instead of timelines'],
    ['Qualitative data','is transcribed elsewhere and rarely re-enters analysis'],
    ['Health systems','hold records the study cannot see'],
    ['Analysis','happens far from the instrument that produced the data'],
    ['Evidence','reaches a paper, but rarely reaches the community']
  ];
  const cw = (W-2*M-2*0.28)/3, ch = 1.66;
  gaps.forEach((g,i) => {
    const x = M + (i%3)*(cw+0.28), yy = y + Math.floor(i/3)*(ch+0.28);
    card(s, x, yy, cw, ch);
    s.addShape(pres.ShapeType.ellipse, { x:x+0.24, y:yy+0.3, w:0.3, h:0.3,
      fill:{ color:SALMON }, line:{ color:SALMON, width:0 } });
    s.addText(g[0], { x:x+0.66, y:yy+0.24, w:cw-0.9, h:0.4, isTextBox:true, margin:0,
      fontFace:SERIF, fontSize:19, color:DEEP, valign:'middle' });
    s.addText(g[1], { x:x+0.24, y:yy+0.76, w:cw-0.48, h:0.76, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:12.5, color:INK2, valign:'top', lineSpacing:17 });
  });
  footerNote(s, 'Six seams. Oona is a bet that the seams are where the value is.');
  pageMark(s, 3);
  s.addNotes('Each of these is a handoff between tools. Every handoff loses context: who collected it, under what consent, with which instrument version.');
}

/* ═══ 4 · THE LIFECYCLE ═══════════════════════════════════════════════════ */
{
  const s = slideLight(WHITE);
  eyebrow(s, 'OONA', M, 0.58);
  let y = title(s, 'A connected research environment', { y:0.92, w:9, size:36 });
  y = body(s, 'One environment that understands studies, participants, households, sites, visits, instruments, field teams, interviews and the systems around them.',
    { y:y+0.06, w:10.4, size:14.5 }) + 0.34;

  const steps = [
    ['Design','Protocols, instruments, consent, multilingual questionnaires'],
    ['Collect','Offline-first field collection across app, WhatsApp, SMS and interview'],
    ['Connect','DHIS2, EHR and FHIR, REDCap, Kobo — coexisting, not replacing'],
    ['Understand','Quantitative, qualitative, longitudinal and literature evidence'],
    ['Act','Rules, tasks, referrals, community feedback and dissemination']
  ];
  const cw = (W-2*M-4*0.2)/5, ch = 2.62;
  steps.forEach((st,i) => stepCard(s, i+1, st[0], st[1], M+i*(cw+0.2), y, cw, ch));
  s.addText('Underneath all five: identity, consent, provenance, audit and retention — the Oona Vault.',
    { x:M, y:y+ch+0.28, w:W-2*M, h:0.36, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:13, bold:true, color:DEEP, valign:'middle' });
  footerNote(s, 'Design → Collect → Connect → Understand → Act');
  pageMark(s, 4);
  s.addNotes('The lifecycle is also the navigation model in the prototypes — the product is organised by how research happens, not by feature area.');
}

/* ═══ 5 · STUDY COMMAND CENTER (hero) ═════════════════════════════════════ */
{
  const s = slideLight();
  eyebrow(s, 'PROTOTYPE 01 · STUDY COMMAND CENTER', M, 0.44);
  const y = title(s, 'One study, answered at a glance', { y:0.76, w:8.6, size:30 });
  shot(s, 'c-hero', M, y+0.18, W-2*M, H - (y+0.18) - 0.68, { center:true });
  footerNote(s, 'Synthetic study: HPV vaccine acceptance and access · 1,842 participants · 4 sites · Kilifi and Kwale Counties, Kenya');
  pageMark(s, 5);
  s.addNotes('A real screenshot of the prototype, not a mockup of a mockup. Enrolment, retention, data quality, field activity and the three patterns Oona thinks are worth investigating — all on the study front page.');
}

/* ═══ 6 · RESEARCH ANYWHERE ═══════════════════════════════════════════════ */
{
  const s = slideLight();
  const LW = 4.5;                                   // left text column
  eyebrow(s, 'RESEARCH ANYWHERE', M, 0.5);
  let y = title(s, 'Offline is not a feature.\nIt is the architecture.',
    { y:0.82, w:LW+0.5, size:29 }) + 0.2;

  const qs = [
    ['Is my work saved?','Always, on the device','Encrypted local store, written on every field change'],
    ['Am I online?','No \u2014 since 09:12','Stated plainly, never hidden behind a spinner'],
    ['What has synchronised?','31 of 43 records','Confirmed received by the server, not merely sent'],
    ['What still needs to go?','12 items queued','9 forms \u00b7 2 voice notes \u00b7 1 consent signature']
  ];
  qs.forEach(q => {
    s.addText(q[0], { x:M, y, w:LW, h:0.26, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:11, color:INK3, valign:'middle' });
    s.addText(q[1], { x:M, y:y+0.26, w:LW, h:0.36, isTextBox:true, margin:0,
      fontFace:SERIF, fontSize:17, color:DEEP, valign:'middle' });
    const hh = boxH(q[2], LW, 10.5, SANS, 14, 0.1);
    s.addText(q[2], { x:M, y:y+0.64, w:LW, h:hh, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:10.5, color:INK3, valign:'top', lineSpacing:14 });
    y += 0.64 + hh + 0.16;
  });

  const IX = M + LW + 0.45;
  shot(s, 'c-phones', IX, 1.25, W - M - IX, H - 1.25 - 0.9,
    { caption:'Today\u2019s plan, an interview in progress, and a synchronisation queue you can audit \u2014 all offline' });
  footerNote(s, 'The only four questions a field researcher has. A platform that cannot answer them cannot be used where this research happens.');
  pageMark(s, 6);
  s.addNotes('Days offline is normal. Sent is not the same as received. Conflicts go to a human, because a research record is not a chat message.');
}

/* ═══ 7 · MEET COMMUNITIES WHERE THEY ARE ════════════════════════════════ */
{
  const s = slideLight();
  const LW = 6.4;                                  // left text column
  eyebrow(s, 'MEET COMMUNITIES WHERE THEY ARE', M, 0.58);
  let y = title(s, 'Design the instrument once.\nDeliver it where people actually are.',
    { y:0.92, w:LW, size:29 });
  y = body(s, 'A participant enrols offline with a field researcher. Three months later an approved follow-up arrives on WhatsApp. A community health worker gets a task. A facility record arrives through an integration. Every response lands on the same longitudinal record.',
    { y:y+0.12, w:LW, size:13.5 }) + 0.3;

  const chans = [['Field app',1842,PRIMARY,BLUSH],['WhatsApp',994,CLAY,'FCEEE4'],
                 ['CHW task',571,INK3,SURF2],['SMS',221,INK3,SURF2]];
  chans.forEach((c,i) => {
    const yy = y + i*0.56;
    s.addShape(pres.ShapeType.roundRect, { x:M, y:yy, w:1.42, h:0.38, rectRadius:0.19,
      fill:{ color:c[3] }, line:{ color:LINE, width:1 } });
    s.addText(c[0], { x:M, y:yy, w:1.42, h:0.38, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:10.5, bold:true, color:c[2], align:'center', valign:'middle' });
    s.addShape(pres.ShapeType.roundRect, { x:M+1.58, y:yy+0.14, w:3.3, h:0.1,
      rectRadius:0.05, fill:{ color:SURF2 }, line:{ color:LINE, width:0.5 } });
    s.addShape(pres.ShapeType.roundRect, { x:M+1.58, y:yy+0.14, w:Math.max(0.1, 3.3*c[1]/1842),
      h:0.1, rectRadius:0.05, fill:{ color:c[2] }, line:{ color:c[2], width:0 } });
    s.addText(c[1].toLocaleString('en-GB'), { x:M+5.0, y:yy, w:0.8, h:0.38, isTextBox:true,
      margin:0, fontFace:SANS, fontSize:11, color:INK2, align:'right', valign:'middle' });
  });
  y += 4*0.56 + 0.18;
  body(s, '848 participants have not consented to WhatsApp contact, and are followed up in person only. Consent is recorded per purpose and per channel, and checked before every send.',
    { y, w:LW, size:10.5, color:INK3, italic:true, line:14 });

  shot(s, 'c-whatsapp', M+LW+0.4, 0.92, W-M-(M+LW+0.4), H-0.92-0.58);
  pageMark(s, 7);
  s.addNotes('WhatsApp without per-channel consent is a compliance incident, not a feature. That is why consent is modelled per purpose and per channel from day one.');
}

/* ═══ 8 · PARTICIPANT JOURNEY ════════════════════════════════════════════ */
{
  const s = slideLight();
  const RW = 4.0;                                  // right image column
  const LW = W - 2*M - RW - 0.4;
  eyebrow(s, 'PROTOTYPE 05 · PARTICIPANT JOURNEY', M, 0.58);
  let y = title(s, 'A participant is a person moving\nthrough a study — not a row.',
    { y:0.92, w:LW, size:30 });
  y = body(s, 'One adolescent girl in Kilifi North: 192 days, 31 events, four channels. Screened offline. Declined dose 1 at baseline. A rule opened a non-acceptance pathway. A CHW visited. An approved WhatsApp reminder went out. She accepted at a facility — and the facility record came back in through an integration.',
    { y:y+0.12, w:LW, size:13.5 }) + 0.24;
  y = body(s, 'A referral raised in August is still unresolved after 51 days — and the platform says so, on the record and on the supervisor’s screen.',
    { y, w:LW, size:13.5, color:DEEP, bold:true }) + 0.24;
  body(s, 'Stages, windows, arms and instruments are study configuration. The timeline, consent model, task generation and audit trail are platform — the same model runs a maternal health cohort or an implementation study.',
    { y, w:LW, size:11.5, color:INK3, italic:true, line:15 });
  shot(s, 'c-journey4', W-M-RW, 0.92, RW, H-0.92-0.72);
  pageMark(s, 8);
  s.addNotes('The unresolved referral is deliberate. A platform that only shows successes is a reporting tool. Surfacing operational failure is what makes it usable.');
}

/* ═══ 9 · OONA LISTEN ════════════════════════════════════════════════════ */
{
  const s = slideLight();
  const RW = 4.6, LW = W - 2*M - RW - 0.4;
  eyebrow(s, 'PROTOTYPE 03 · OONA LISTEN', M, 0.58);
  let y = title(s, 'Hear more than numbers', { y:0.92, w:LW, size:34 });
  y = body(s, 'Qualitative research is treated as research data, not as attachments. Kiswahili as spoken, beside English for analysis. Speakers separated. Identifiers redacted before anything is processed. Coding proposed by Oona and confirmed by a researcher.',
    { y:y+0.1, w:LW, size:13.5 }) + 0.22;
  y = body(s, 'Every theme resolves to coded excerpts. Every excerpt resolves to a timestamp in the original recording. That chain is what lets a quotation survive peer review.',
    { y, w:LW, size:13.5, color:DEEP, bold:true }) + 0.3;

  const pipe = ['Record','Transcribe','Separate speakers','Translate','Redact','Human review','Code','Themes'];
  const pw = (LW - 7*0.08)/8;
  pipe.forEach((pn,i) => {
    const x = M + i*(pw+0.08), done = i < 5;
    s.addShape(pres.ShapeType.roundRect, { x, y, w:pw, h:0.74, rectRadius:0.08,
      fill:{ color: done ? BLUSH : SURF2 }, line:{ color: done ? SALMON : LINE, width:1 } });
    s.addText(pn, { x:x+0.04, y, w:pw-0.08, h:0.74, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:9.5, bold:done, color: done ? DEEP : INK3,
      align:'center', valign:'middle', lineSpacing:12 });
  });
  body(s, 'Five stages are machine work. The two that matter most — review and coding — are not.',
    { y:y+0.9, w:LW, size:11, color:INK3, italic:true });
  shot(s, 'c-transcript', W-M-RW, 0.92, RW, H-0.92-0.58);
  pageMark(s, 9);
  s.addNotes('Transcription and translation quality in the target languages is the main technical risk in this capability — worth validating in two languages before committing it to a roadmap date.');
}

/* ═══ 10 · CONNECT THE ECOSYSTEM ═════════════════════════════════════════ */
{
  const s = slideLight(WHITE);
  eyebrow(s, 'CONNECT THE ECOSYSTEM', M, 0.58);
  let y = title(s, 'Coexist. Do not try to replace.', { y:0.92, w:9, size:34 });
  y = body(s, 'Most research programmes cannot replace their national health information system, and should not be asked to. Oona’s job is to make data movement configurable and legible — so an integration is not a bespoke engineering project every time.',
    { y:y+0.06, w:10.6, size:14 }) + 0.3;

  const stages = ['Source field','Mapping','Transformation','Validation','Oona concept','Destination'];
  const sw = (W-2*M-5*0.16)/6;
  stages.forEach((st,i) => {
    const x = M + i*(sw+0.16), hi = i === 4;
    s.addShape(pres.ShapeType.roundRect, { x, y, w:sw, h:0.7, rectRadius:0.09,
      fill:{ color: hi?BLUSH:SURF2 }, line:{ color: hi?SALMON:LINE, width:1 } });
    s.addText(st, { x:x+0.06, y, w:sw-0.12, h:0.7, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:11.5, bold:hi, color: hi?DEEP:INK2,
      align:'center', valign:'middle', lineSpacing:14 });
  });
  y += 1.06;

  const sys = [['CSV / Excel','Both ways','MVP'],['DHIS2','Aggregate push','Expansion'],
    ['REDCap','Import','Advanced'],['KoboToolbox','Import','Advanced'],
    ['OpenMRS','Read','Advanced'],['FHIR / EHR','Read','Advanced'],
    ['Lab systems','Read','Advanced'],['Public API','Both ways','Expansion']];
  const cw = (W-2*M-3*0.2)/4, ch = 1.06;
  sys.forEach((v,i) => {
    const x = M + (i%4)*(cw+0.2), yy = y + Math.floor(i/4)*(ch+0.2);
    card(s, x, yy, cw, ch, { flat:true });
    s.addText(v[0], { x:x+0.18, y:yy+0.12, w:cw-0.36, h:0.3, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:13, bold:true, color:INK, valign:'middle' });
    s.addText(v[1] + '  ·  ' + v[2], { x:x+0.18, y:yy+0.46, w:cw-0.36, h:0.46,
      isTextBox:true, margin:0, fontFace:SANS, fontSize:10.5, color:INK3,
      valign:'top', lineSpacing:14 });
  });
  footerNote(s, 'Only approved aggregate indicators leave Oona. No identifiers go to DHIS2. Matching an external clinical record to a participant is a logged, human-approved action.');
  pageMark(s, 10);
  s.addNotes('Realistically the first integration most teams need is CSV in and out. DHIS2 and FHIR matter for credibility with ministries and funders.');
}

/* ═══ 11 · FROM DATA TO UNDERSTANDING ════════════════════════════════════ */
{
  const s = slideLight();
  const LW = 5.3;
  eyebrow(s, 'OONA INSIGHTS', M, 0.58);
  let y = title(s, 'A dashboard should answer four\nquestions, not display twelve charts.',
    { y:0.92, w:LW+1.0, size:27 }) + 0.2;

  const qs = [
    ['What is happening?','1,842 enrolled, 76.8% of target, on pace for Month 11'],
    ['What requires attention?','8 overdue visits, 4 unresolved referrals, 3 devices unsynced'],
    ['What might matter?','3 patterns Oona thinks are worth investigating'],
    ['What are we learning?','One site sits 14.5 points below the study mean']
  ];
  qs.forEach(q => {
    s.addText(q[0], { x:M, y, w:LW, h:0.34, isTextBox:true, margin:0,
      fontFace:SERIF, fontSize:17, color:DEEP, valign:'middle' });
    const hh = boxH(q[1], LW, 12.5, SANS, 16, 0.12);
    s.addText(q[1], { x:M, y:y+0.36, w:LW, h:hh, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:12.5, color:INK2, valign:'top', lineSpacing:16 });
    y += 0.36 + hh + 0.22;
  });
  body(s, 'Insights stopped being a separate product while we were prototyping. A dashboard is not a destination — it is the front page of a study.',
    { y:y+0.06, w:LW, size:10.5, color:INK3, italic:true, line:14 });

  const CX = M + LW + 0.4;
  const a = shot(s, 'c-intel-panel', CX, 0.92, 3.0, 4.5);
  shot(s, 'c-accept', CX + 3.2, 0.92, W - M - (CX + 3.2), 2.5);
  shot(s, 'c-funnel', CX + 3.2, 3.62, W - M - (CX + 3.2), 2.2);
  pageMark(s, 11);
  s.addNotes('The Intelligence panel is the hinge of the whole product story — it is what turns a dashboard into an investigation.');
}

/* ═══ 12 · RESEARCH INTELLIGENCE (dark) ══════════════════════════════════ */
{
  const s = slideDark();
  s.addShape(pres.ShapeType.ellipse, { x:-2.2, y:3.6, w:6.4, h:6.4,
    fill:{ color:PLUM_D }, line:{ color:PLUM_D, width:0 } });
  eyebrow(s, 'RESEARCH INTELLIGENCE', M, 0.7, SALMON);
  let y = title(s, 'Oona does not just\nvisualise research data.\nIt helps researchers\ninvestigate it.',
    { y:1.4, w:7.4, size:37, line:47, color:WHITE }) + 0.3;
  y = body(s, 'The characteristic failure of AI analysis tools is a fluent paragraph that blends an observed proportion, a published finding and a plausible mechanism into one confident voice. A researcher cannot audit that paragraph, cannot cite it, and cannot defend it in review.',
    { y, w:7.2, size:13.5, color:DIM, line:20 }) + 0.18;
  s.addText('So Oona never merges the four voices.', { x:M, y, w:7.2, h:0.4,
    isTextBox:true, margin:0, fontFace:SANS, fontSize:14, bold:true, color:SALMON, valign:'middle' });
  shot(s, 'c-evlabels', 8.4, 1.4, W-M-8.4, 5.2);
  pageMark(s, 12, DIM2);
  s.addNotes('Slow down here with a research audience. The discipline — four evidence types, never merged — is the product, not the model behind it.');
}

/* ═══ 13 · INVESTIGATE ═══════════════════════════════════════════════════ */
{
  const s = slideLight();
  eyebrow(s, 'PROTOTYPE 02 · INVESTIGATE', M, 0.44);
  const y = title(s, '“Acceptance is lower at Site 4.”  Oona investigates.',
    { y:0.76, w:11.6, size:29 }) + 0.16;
  const availH = H - y - 0.62;
  const a = shot(s, 'c-trace5', M, y, 2.3, availH,
    { caption:'First 5 of 11 analysis steps, each inspectable and re-runnable' });
  const x2 = a.x + a.w + 0.34;
  const b = shot(s, 'c-forest', x2, y, 5.2, availH,
    { caption:'Six specifications compared — the gap attenuates to no difference once provider recommendation enters the model' });
  const x3 = x2 + b.w + 0.34;
  shot(s, 'c-hypothesis', x3, y, W - M - x3, availH,
    { caption:'Labelled as a hypothesis, never as a result' });
  s.addText([
    { text:'11 steps  ·  6 models  ·  3 data sources  ·  2 literature queries  ·  ', options:{ color:INK2 } },
    { text:'and a researcher decision before any of it becomes a finding.', options:{ color:DEEP, bold:true } }
  ], { x:M, y:H-0.52, w:W-2*M-0.5, h:0.32, isTextBox:true, margin:0,
    fontFace:SANS, fontSize:12, valign:'middle' });
  pageMark(s, 13);
  s.addNotes('The finding is genuinely useful: the site gap is not a gap in willingness, it is a gap in offer. Only 41% of caregivers at that site received a provider recommendation, against 78% study-wide.');
}

/* ═══ 14 · MIXED METHODS, TOGETHER ═══════════════════════════════════════ */
{
  const s = slideLight();
  eyebrow(s, 'MIXED METHODS, TOGETHER', M, 0.44);
  const y = title(s, 'Quantitative, qualitative, longitudinal, geographic and\npublished evidence — inside one investigation.',
    { y:0.76, w:11.8, size:26 }) + 0.18;
  const availH = H - y - 0.62;
  const a = shot(s, 'c-qual', M, y, 5.7, availH);
  const x2 = a.x + a.w + 0.4, rw = W - M - x2;
  const b = shot(s, 'c-lit', x2, y, rw, 3.6);
  body(s, 'In this cohort fertility concern is present, but it is not differentially elevated at the low-acceptance site — which is where several published studies would predict it to be. Oona flags the disagreement rather than resolving it.',
    { x:x2, y:b.bottom + 0.22, w:rw, size:12.5, line:17 });
  pageMark(s, 14);
  s.addNotes('Oona distinguishes "our data show" from "literature suggests" and reports where they disagree, instead of smoothing it over.');
}

/* ═══ 15 · EVIDENCE THAT DOES NOT FIT ════════════════════════════════════ */
{
  const s = slideLight();
  const LW = 5.1;
  eyebrow(s, 'AGAINST ITSELF', M, 0.58);
  let y = title(s, 'Oona looks for the evidence\nthat would make it wrong.',
    { y:0.92, w:LW+0.4, size:29 });
  y = body(s, 'After reaching an interpretation, Oona searches specifically for findings that would weaken it — and reports them beside the conclusion rather than in a footnote.',
    { y:y+0.12, w:LW, size:13.5 }) + 0.3;
  y = body(s, 'It also reports what it discarded: of 14 candidate relationships explored overnight, 3 warranted researcher review, 2 differed from the published literature, and 9 were weak, unstable or plausibly explained by confounding.',
    { y, w:LW, size:13.5, color:DEEP, bold:true }) + 0.3;
  body(s, 'Without that denominator, a surfaced pattern is an unqualified multiple-comparisons result. Reporting it is the difference between a research instrument and a machine that generates interesting-sounding claims.',
    { y, w:LW, size:11.5, color:INK3, italic:true, line:15 });
  shot(s, 'c-notfit', M+LW+0.5, 1.5, W-M-(M+LW+0.5), 4.6);
  footerNote(s, 'One of the two findings that did not fit reshaped the data model: the site turned out not to be the right unit of analysis.');
  pageMark(s, 15);
  s.addNotes('The Ganze sub-location result is the best example — it disagreed with the site-level framing and forced sub-location into the data model.');
}

/* ═══ 16 · TRUST BY DESIGN ═══════════════════════════════════════════════ */
{
  const s = slideLight(WHITE);
  eyebrow(s, 'TRUST BY DESIGN', M, 0.58);
  let y = title(s, 'Every claim traces back to a record.', { y:0.92, w:9, size:34 });
  y = body(s, 'Provenance is what separates a research finding from an opinion. It is cheap to design in and extremely expensive to add later — which is why it is Foundation-phase work, not a Phase 4 feature.',
    { y:y+0.04, w:11.2, size:14 }) + 0.26;

  const chain = ['Finding','Interpretation','Statistical analysis','Model specification','Variables',
                 'Transformations','Dataset version','Instrument','Source records'];
  const cy = y;
  chain.forEach((c,i) => {
    const yy = cy + i*0.4;
    s.addShape(pres.ShapeType.ellipse, { x:M+0.03, y:yy+0.13, w:0.14, h:0.14,
      fill:{ color: i===0?PRIMARY:SALMON }, line:{ color:WHITE, width:1 } });
    if (i < chain.length-1) s.addShape(pres.ShapeType.rect, { x:M+0.095, y:yy+0.27, w:0.015, h:0.26,
      fill:{ color:SALMON }, line:{ color:SALMON, width:0 } });
    s.addText(c, { x:M+0.34, y:yy, w:2.9, h:0.4, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:12.5, bold:i===0, color: i===0?DEEP:INK2, valign:'middle' });
  });
  body(s, 'And for qualitative claims:  theme → code → excerpt → transcript version → original recording.',
    { y: cy + chain.length*0.4 + 0.1, w:3.3, size:11, color:INK3, italic:true, line:14 });

  const pillars = [
    ['Identifier separation','Research IDs in the dataset. Direct identifiers in Vault, behind a separate policy and a separate audit trail.'],
    ['Consent at point of use','Recorded per purpose and per channel, with validity periods, and checked before every action.'],
    ['Frozen dataset versions','Every analysis and every finding cites one. Re-running on a later version is a new analysis.'],
    ['One audit trail','Automated actions are logged identically to human ones. Both are attributable.']
  ];
  const PX = 4.1, pw = (W - M - PX - 0.22)/2, ph = 1.6, PY = cy;
  pillars.forEach((p,i) => {
    const x = PX + (i%2)*(pw+0.22), yy = PY + Math.floor(i/2)*(ph+0.22);
    card(s, x, yy, pw, ph);
    s.addText(p[0], { x:x+0.2, y:yy+0.16, w:pw-0.4, h:0.34, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:13, bold:true, color:DEEP, valign:'middle' });
    s.addText(p[1], { x:x+0.2, y:yy+0.52, w:pw-0.4, h:0.94, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:11.5, color:INK2, valign:'top', lineSpacing:15 });
  });
  const NY = PY + 2*ph + 0.22 + 0.28;
  mark(s, PX, NY + 0.03, 0.42);
  body(s, 'Oona distinguishes an observed result, a statistical inference, an AI interpretation, an AI hypothesis, external literature and a researcher-confirmed conclusion. Six states, never collapsed into one.',
    { x:PX+0.58, y:NY, w:W-M-PX-1.18, size:12, line:16 });
  pageMark(s, 16);
  s.addNotes('If an ethics committee or a reviewer asks "where did this number come from", the platform answers it. That is the whole argument for building provenance first.');
}

/* ═══ 17 · BUILT AROUND WOMEN'S HEALTH ═══════════════════════════════════ */
{
  const s = slideLight();
  eyebrow(s, 'BUILT AROUND WOMEN’S HEALTH', M, 0.58);
  let y = title(s, 'Specialisation through workflows and\nresearch knowledge — not decoration.',
    { y:0.92, w:9, size:31 });
  y = body(s, 'Women’s health is expressed in the longitudinal journeys the platform understands, the constructs and validated measures it knows, and the literature it can reach — not in the colour of the interface.',
    { y:y+0.1, w:9.4, size:14 }) + 0.3;

  const domains = ['Maternal health','Family planning','Reproductive health','Reproductive autonomy',
    'HPV and cervical cancer','Adolescent health','Menstrual health','Menopause',
    'Women’s healthy ageing','Healthcare access','Social determinants','Community health',
    'Implementation science','Longitudinal cohorts','Referral pathways','Provider behaviour'];
  const cw = (W-2*M-3*0.18)/4, ch = 0.5;
  domains.forEach((dn,i) => {
    const x = M + (i%4)*(cw+0.18), yy = y + Math.floor(i/4)*(ch+0.18);
    s.addShape(pres.ShapeType.roundRect, { x, y:yy, w:cw, h:ch, rectRadius:0.1,
      fill:{ color:WHITE }, line:{ color:LINE, width:1 } });
    s.addText(dn, { x:x+0.14, y:yy, w:cw-0.28, h:ch, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:11.5, color:INK, valign:'middle' });
  });
  footerNote(s, 'A women’s health research intelligence layer — curated literature, ontologies, validated constructs and study templates. Deliberately not called a proprietary foundation model, because one does not exist.');
  pageMark(s, 17);
  s.addNotes('Be careful with language here. Retrieval, ontology and workflow specialisation is achievable and valuable. Calling it a foundation model would be a credibility risk with exactly the audience we need.');
}

/* ═══ 18 · WHERE WE ACTUALLY ARE ═════════════════════════════════════════ */
{
  const s = slideLight(WHITE);
  eyebrow(s, 'WHERE WE ACTUALLY ARE', M, 0.58);
  let y = title(s, 'Prototype, roadmap and vision — kept apart.', { y:0.92, w:10.4, size:33 }) + 0.24;

  const cols = [
    ['Built today','Five HTML concept prototypes, a design system, this deck and a technical scope document. Synthetic data throughout.', BLUSH, SALMON, DEEP,
      ['Study Command Center','Intelligence & Investigate','Oona Listen','Collect & Field','Participant Journey']],
    ['Near-term product','Phases 1 and 2 — the platform a real team could run a real study on.', SURF2, LINE, INK,
      ['Offline collection & sync','Participants & cohort','Instruments & consent','Field operations & CHWs','Organisation hierarchy']],
    ['Long-term vision','Phases 4 and 5 — directionally committed, not scheduled.', SURF2, LINE, INK,
      ['Agentic investigations','Triangulated evidence','Literature intelligence','Community feedback loops','Cross-study learning']]
  ];
  const cw = (W-2*M-2*0.28)/3, ch = 4.16;
  cols.forEach((c,i) => {
    const x = M + i*(cw+0.28);
    card(s, x, y, cw, ch, { fill:c[2], line:c[3], flat:i!==0 });
    s.addText(c[0], { x:x+0.26, y:y+0.18, w:cw-0.52, h:0.4, isTextBox:true, margin:0,
      fontFace:SERIF, fontSize:21, color:c[4], valign:'middle' });
    s.addText(c[1], { x:x+0.26, y:y+0.64, w:cw-0.52, h:0.9, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:12, color: i===0?INK:INK2, valign:'top', lineSpacing:16 });
    c[5].forEach((it,j) => {
      s.addText(it, { x:x+0.26, y:y+1.66+j*0.46, w:cw-0.52, h:0.4, isTextBox:true, margin:0,
        fontFace:SANS, fontSize:11.5, color:INK2, valign:'middle', bullet:{ code:'2014' } });
    });
  });
  footerNote(s, 'Sixteen capabilities are Foundation — offline semantics, the identity and organisation model, consent, and provenance. Those cannot be retrofitted, which is why they come first.');
  pageMark(s, 18);
  s.addNotes('This is the credibility slide. Never let the long-term column be heard as the first column. The scope document classifies all 70 capabilities this way.');
}

/* ═══ 19 · VISION (dark close) ═══════════════════════════════════════════ */
{
  const s = slideDark();
  s.addShape(pres.ShapeType.ellipse, { x:9.1, y:4.2, w:7.0, h:7.0,
    fill:{ color:PLUM_D }, line:{ color:PLUM_D, width:0 } });
  mark(s, M, 0.7, 0.68);
  eyebrow(s, 'VISION', M+0.92, 0.88, SALMON);
  ['Better tools','better research','better learning','better health'].forEach((st,i) => {
    s.addText((i ? '→  ' : '') + st, { x:M, y:2.0+i*0.84, w:8.4, h:0.74,
      isTextBox:true, margin:0, fontFace:SERIF, fontSize: i===3?40:34,
      color: i===3?SALMON:WHITE, valign:'middle' });
  });
  body(s, 'Research should not only extract information from communities.\nIt should help researchers and communities learn from it.',
    { y:5.7, w:8.0, size:14, color:DIM, line:21 });
  s.addText('oona  ·  by AIMCorp  ·  concept prototypes, September 2026',
    { x:M, y:6.82, w:8.0, h:0.32, isTextBox:true, margin:0,
      fontFace:SANS, fontSize:10.5, color:DIM2, valign:'middle' });
  s.addNotes('Close here. The ask depends on the audience — for funders, Phase 1 engineering; for research partners, a pilot study to design around.');
}

pres.writeFile({ fileName:'/Users/suhanasaigoli/Desktop/Projects/AIMCORP/Oona/deck/Oona-Pitch-Deck.pptx' })
  .then(f => console.log('written', f));
