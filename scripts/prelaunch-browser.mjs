import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const base='http://127.0.0.1:4173';
const out=path.join(process.cwd(),'test-downloads');
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const failures=[];
function assert(ok,msg){if(!ok)failures.push(msg);}
async function noHorizontalOverflow(page,label){
  const result=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,body:document.body.scrollWidth,offenders:[...document.querySelectorAll('body *')].map(el=>({tag:el.tagName,id:el.id,cls:String(el.className||'').slice(0,70),right:Math.round(el.getBoundingClientRect().right),left:Math.round(el.getBoundingClientRect().left),width:Math.round(el.getBoundingClientRect().width)})).filter(x=>x.width>0&&(x.right>innerWidth+2||x.left< -2)).slice(0,8)}));
  assert(result.scroll<=result.width+2 && result.body<=result.width+2, label+' horizontal overflow: '+JSON.stringify(result));
}
try{
  const page=await browser.newPage({viewport:{width:360,height:800},acceptDownloads:true});
  page.on('pageerror',e=>failures.push('Browser page error: '+e.message));
  await page.goto(base+'/tools.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#wordEditor',{state:'attached'});
  await page.waitForFunction(()=>!!window.PDFLib,{timeout:25000});
  await noHorizontalOverflow(page,'Tools 360px');

  // Word document download
  await page.locator('[data-open="word"]').click();
  await page.locator('#docTitle').fill('ShiftPay QA Document');
  await page.locator('#wordEditor').fill('ShiftPay pre-launch download test');
  let dl=await Promise.all([page.waitForEvent('download'),page.locator('#downloadDoc').click()]);
  let file=path.join(out,await dl[0].suggestedFilename());
  await dl[0].saveAs(file);
  assert(fs.existsSync(file)&&fs.statSync(file).size>100,'Word .doc download failed');

  // CSV download
  await page.locator('[data-open="csv"]').click();
  await page.locator('#csvData').fill('Date,Description,Amount\n2026-12-11,QA,100');
  dl=await Promise.all([page.waitForEvent('download'),page.locator('#downloadCsv').click()]);
  file=path.join(out,await dl[0].suggestedFilename());
  await dl[0].saveAs(file);
  assert(fs.readFileSync(file,'utf8').includes('Description'),'CSV content missing');

  // Resume download
  await page.locator('[data-open="resume"]').click();
  await page.locator('#cvName').fill('ShiftPay QA');
  await page.locator('#cvRole').fill('Test Candidate');
  await page.locator('#cvSummary').fill('A concise professional summary.');
  dl=await Promise.all([page.waitForEvent('download'),page.locator('#downloadResumeHtml').click()]);
  file=path.join(out,await dl[0].suggestedFilename());
  await dl[0].saveAs(file);
  assert(fs.readFileSync(file,'utf8').includes('ShiftPay QA'),'Resume HTML content missing');

  // Create two tiny PDFs in the browser, then test the merge download.
  const pdfBytes=await page.evaluate(async()=>{
    const doc=await PDFLib.PDFDocument.create();doc.addPage();
    return Array.from(await doc.save());
  });
  await page.locator('[data-open="pdf"]').click();
  await page.locator('#pdfFiles').setInputFiles([
    {name:'one.pdf',mimeType:'application/pdf',buffer:Buffer.from(pdfBytes)},
    {name:'two.pdf',mimeType:'application/pdf',buffer:Buffer.from(pdfBytes)}
  ]);
  dl=await Promise.all([page.waitForEvent('download'),page.locator('#mergePdf').click()]);
  file=path.join(out,await dl[0].suggestedFilename());
  await dl[0].saveAs(file);
  assert(fs.readFileSync(file).subarray(0,4).toString()==='%PDF','Merged PDF is invalid');

  // Photo-to-PDF download
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1WQAAAAASUVORK5CYII=','base64');
  await page.locator('#imageFiles').setInputFiles({name:'pixel.png',mimeType:'image/png',buffer:png});
  dl=await Promise.all([page.waitForEvent('download'),page.locator('#imagesPdf').click()]);
  file=path.join(out,await dl[0].suggestedFilename());
  await dl[0].saveAs(file);
  assert(fs.readFileSync(file).subarray(0,4).toString()==='%PDF','Photo PDF is invalid');

  for(const width of [320,360,390,768]){
    await page.setViewportSize({width,height:800});
    await noHorizontalOverflow(page,'Tools '+width+'px');
  }

  // Career Hub: test the actual five cards and responsive layout.
  const jobsPage=await browser.newPage({viewport:{width:360,height:800}});
  jobsPage.on('pageerror',e=>failures.push('Career Hub browser error: '+e.message));
  await jobsPage.route('https://sfiovkercsdxvbwpnbup.supabase.co/**',route=>route.fulfill({status:200,contentType:'application/json',body:'[]'}));
  await jobsPage.goto(base+'/jobs.html',{waitUntil:'domcontentloaded'});
  const centreBeforeJobs=await jobsPage.evaluate(()=>document.getElementById('employerPanel').getBoundingClientRect().top < document.querySelector('.hero').getBoundingClientRect().top);
  assert(centreBeforeJobs,'Employer & Applicant Centre is not positioned above the job listings.');
  await jobsPage.waitForFunction(()=>document.querySelectorAll('#jobList .job').length===5,{timeout:20000});
  const cardData=await jobsPage.locator('#jobList .job').evaluateAll(cards=>cards.map(c=>({text:c.innerText,salary:c.querySelector('.salary')?.innerText})));
  assert(cardData.length===5,'Career Hub did not render exactly five source listings');
  assert(cardData.slice(0,4).every(c=>c.text.includes('Malaysia')),'First four Career Hub listings are not Malaysia listings');
  assert(cardData[4].text.includes('Canada')||cardData[4].text.includes('United States')||cardData[4].text.includes('International'),'Fifth Career Hub listing is not overseas');
  assert(cardData.every(c=>c.salary&&!c.salary.includes('not disclosed')),'Career Hub contains a card without disclosed salary');

  // Career Hub search and salary filters.
  await jobsPage.locator('#country').selectOption('Malaysia');
  await jobsPage.waitForFunction(()=>document.querySelectorAll('#jobList .job').length===4);
  await jobsPage.locator('#salaryOnly').selectOption('1');
  await jobsPage.waitForFunction(()=>document.querySelectorAll('#jobList .job').length===4);
  await jobsPage.locator('#keyword').fill('Technician');
  await jobsPage.locator('#searchBtn').click();
  await jobsPage.waitForFunction(()=>document.querySelectorAll('#jobList .job').length===1);
  assert((await jobsPage.locator('#jobList .job').innerText()).includes('Technician'),'Career Hub keyword search did not filter the matching job');
  await jobsPage.locator('#clearFilters').click();
  await jobsPage.waitForFunction(()=>document.querySelectorAll('#jobList .job').length===5);
  await jobsPage.locator('#sort').selectOption('salary');
  await jobsPage.locator('#clearFilters').click();
  await noHorizontalOverflow(jobsPage,'Career Hub 360px');
  for(const width of [320,390,768]){
    await jobsPage.setViewportSize({width,height:800});
    await noHorizontalOverflow(jobsPage,'Career Hub '+width+'px');
  }

  // Main shell: reveal authenticated layout for visual overflow and iframe sizing checks.
  const home=await browser.newPage({viewport:{width:360,height:800}});
  home.on('pageerror',e=>failures.push('Main app browser error: '+e.message));
  await home.route('https://sfiovkercsdxvbwpnbup.supabase.co/**',route=>route.fulfill({status:200,contentType:'application/json',body:'[]'}));
  await home.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
  await home.evaluate(()=>{document.body.classList.add('sp-authenticated');document.querySelector('.sp-welcome')?.remove();});
  await home.waitForTimeout(2500);
  await home.evaluate(()=>window.shiftPayShowPage('home'));
  await home.waitForSelector('#smartClock');
  const clockOrder=await home.evaluate(()=>['clockLiveTime','clockWorkDate','clockStartTime','clockEndTime','clockNote'].map(id=>!!document.getElementById(id)));
  assert(clockOrder.every(Boolean),'Smart Clock fields are missing from the Home layout.');
  await home.locator('#spSupportToggle').click();
  assert(await home.locator('#spSupportPanel').isVisible(),'AI Support panel did not open.');
  await home.locator('#spSupportQuestion').fill('How do I use Smart Clock?');
  await home.locator('#spSupportForm button[type="submit"]').click();
  await home.waitForFunction(()=>document.querySelectorAll('#spSupportMessages .sp-support-msg.bot').length>=2);
  assert((await home.locator('#spSupportMessages').innerText()).includes('Clock In'),'AI Support FAQ fallback did not answer a Smart Clock question.');
  await home.locator('#spSupportClose').click();

  await home.evaluate(()=>{document.body.classList.add('sp-authenticated');document.querySelector('.sp-welcome')?.remove();window.shiftPayShowPage?.('calculator');});
  await home.waitForTimeout(1200);

  // Salary calculator regression: RM13/hour, 08:00-17:00, 0 break, 8 regular hours, 1.5x OT.
  if(!await home.locator('#hourlyRate').isEditable()) await home.locator('#rateEditButton').click();
  await home.locator('#workDate').fill('2026-12-11');
  await home.locator('#hourlyRate').fill('13');
  await home.locator('#startTime').fill('08:00');
  await home.locator('#endTime').fill('17:00');
  if(!await home.locator('#breakHours').isEditable()) await home.locator('#breakEditButton').click();
  assert(await home.locator('#breakHours').isEditable(),'Unpaid-break edit control did not unlock the field');
  await home.locator('#breakHours').fill('0');
  await home.locator('#regularHours').fill('8');
  await home.locator('#otMultiplier').fill('1.5');
  await home.locator('#calculate').click();
  const payText=await home.locator('#totalPay').innerText();
  assert(/123[.,]50/.test(payText),'Salary calculator regression failed: expected RM123.50, got '+payText);
  home.on('dialog',dialog=>dialog.accept());
  await home.locator('#save').click();
  const saved=await home.evaluate(()=>JSON.parse(localStorage.getItem('shiftpay_records')||'[]'));
  assert(saved.some(r=>r.date==='2026-12-11'&&Math.abs(Number(r.total)-123.5)<0.001),'Salary record did not save correctly');

  // Reload after saving to verify the record survives a real page refresh.
  await home.reload({waitUntil:'domcontentloaded'});
  await home.waitForFunction(()=>typeof window.shiftPayShowPage==='function',{timeout:15000});
  await home.evaluate(()=>{
    document.body.classList.add('sp-authenticated');
    document.querySelector('.sp-welcome')?.remove();
    window.shiftPayShowPage('attendance');
  });
  await home.waitForSelector('#export',{state:'visible'});
  const reloadedRecords=await home.evaluate(()=>JSON.parse(localStorage.getItem('shiftpay_records')||'[]'));
  assert(reloadedRecords.some(r=>r.date==='2026-12-11'&&Math.abs(Number(r.total)-123.5)<0.001),'Saved salary record did not survive page reload.');

  // Main Work History PDF export: load the engine in the app shell, then share it with the report window.
  const reportPromise=home.waitForEvent('popup');
  await home.locator('#export').click();
  const report=await reportPromise;
  const reportLayout=await report.evaluate(()=>{const table=document.querySelector('.work-table');return table?{client:table.parentElement.clientWidth,scroll:table.parentElement.scrollWidth,minWidth:getComputedStyle(table).minWidth,cells:[...table.rows[0].cells].map(c=>{const r=c.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width}})}:null;});
  assert(Boolean(reportLayout)&&reportLayout.minWidth==='0px'&&reportLayout.scroll<=reportLayout.client+2,'Timesheet PDF table overflows or retains a forced minimum width: '+JSON.stringify(reportLayout));
  if(reportLayout?.cells) for(let i=1;i<reportLayout.cells.length;i++) assert(reportLayout.cells[i].left>=reportLayout.cells[i-1].right-1,'Timesheet PDF table columns overlap.');
  const reportContent=await report.locator('#timesheetContent').innerText();
  assert(/2026-12-11/.test(reportContent)&&/08:00/.test(reportContent)&&/17:00/.test(reportContent)&&/123[.,]50/.test(reportContent),'Work History PDF preview is missing the saved date, clock times or RM123.50 pay: '+reportContent);

  report.on('pageerror',e=>failures.push('Timesheet report page error: '+e.message));
  report.on('dialog',async dialog=>{failures.push('Timesheet PDF export alert: '+dialog.message());await dialog.accept();});
  const reportDownloadPromise=report.waitForEvent('download',{timeout:15000}).catch(()=>null);
  await report.locator('#downloadPdf').click();
  const reportDownload=await reportDownloadPromise;
  if(!reportDownload)throw new Error('Timesheet PDF did not start downloading.');
  const reportFile=path.join(out,reportDownload.suggestedFilename());
  await reportDownload.saveAs(reportFile);
  assert(fs.readFileSync(reportFile).subarray(0,4).toString()==='%PDF','Work History timesheet PDF is invalid');
  const visualPdfCheck=execFileSync('python',['-c',"import fitz,sys,pytesseract; from PIL import Image; d=fitz.open(sys.argv[1]); assert len(d)>0; p=d[0]; px=p.get_pixmap(matrix=fitz.Matrix(2,2),alpha=False); im=Image.frombytes('RGB',[px.width,px.height],px.samples); nonwhite=sum(1 for c in im.getdata() if min(c)<245); text=pytesseract.image_to_string(im); print('pages='+str(len(d))+' nonwhite='+str(nonwhite)+'\\n'+text)",reportFile],{encoding:'utf8'});
  assert(/nonwhite=[1-9][0-9]{3,}/.test(visualPdfCheck),'Downloaded Timesheet PDF rendered as a blank page: '+visualPdfCheck);
  assert(/2026-12-11/.test(visualPdfCheck)&&/08:00/.test(visualPdfCheck)&&/17:00/.test(visualPdfCheck)&&/123[.,]50/.test(visualPdfCheck),'Downloaded Timesheet PDF does not visibly contain the saved date, clock times or RM123.50 pay: '+visualPdfCheck);
  await report.close();

  // Attendance calendar loads and month navigation works.
  await home.evaluate(()=>window.shiftPayShowPage('attendance'));
  await home.waitForSelector('#spAttendancePanel');
  const monthBefore=await home.locator('#spMonthTitle').innerText();
  await home.locator('#spNextMonth').click();
  const monthAfter=await home.locator('#spMonthTitle').innerText();
  assert(monthBefore!==monthAfter,'Attendance next-month control did not change the calendar');
  await home.locator('#spPrevMonth').click();
  assert(await home.locator('#spMonthTitle').innerText()===monthBefore,'Attendance previous-month control did not return to the original month');

  // Attendance editor must save status, times and a linked salary record.
  await home.locator('#spStatus').selectOption('Work');
  await home.locator('#spStart').fill('08:00');
  await home.locator('#spEnd').fill('17:00');
  await home.locator('#spBreakHours').fill('1');
  await home.locator('#spSaveAttendance').click();
  let attendanceData=await home.evaluate(()=>JSON.parse(localStorage.getItem('shiftpay_attendance')||'{}'));
  let attendanceRecords=await home.evaluate(()=>JSON.parse(localStorage.getItem('shiftpay_records')||'[]'));
  assert(attendanceData['2026-12-11']?.status==='Work','Attendance editor did not save the selected work status');
  assert(attendanceRecords.some(r=>r.date==='2026-12-11'&&r.attendanceManaged===true),'Attendance editor did not create a linked salary record');
  await home.locator('#spStatus').selectOption('Unpaid Leave');
  await home.locator('#spSaveAttendance').click();
  attendanceRecords=await home.evaluate(()=>JSON.parse(localStorage.getItem('shiftpay_records')||'[]'));
  const unpaid=attendanceRecords.find(r=>r.date==='2026-12-11'&&r.attendanceManaged===true);
  assert(unpaid&&Number(unpaid.hours)===0&&Number(unpaid.total)===0,'Unpaid leave must not create paid hours or salary');
  await home.locator('#spClearAttendance').click();
  attendanceData=await home.evaluate(()=>JSON.parse(localStorage.getItem('shiftpay_attendance')||'{}'));
  attendanceRecords=await home.evaluate(()=>JSON.parse(localStorage.getItem('shiftpay_records')||'[]'));
  assert(!attendanceData['2026-12-11'],'Attendance Clear Day did not remove the selected entry');
  assert(!attendanceRecords.some(r=>r.date==='2026-12-11'&&r.attendanceManaged===true),'Attendance Clear Day left a linked salary record behind');

  // Main navigation is displayed in the desktop layout; mobile navigation is covered by the responsive checks.
  await home.setViewportSize({width:1280,height:900});
  for (const tab of ['calculator','attendance','premium']) {
    await home.locator('.nav [data-tab="'+tab+'"]').click();
    assert(await home.locator('body').getAttribute('data-current-page')===tab,'Main navigation failed for '+tab);
  }
  await home.locator('.nav [data-tab="dashboard"]').click();
  await home.frameLocator('#jobsPortalFrame').locator('button.back').waitFor({state:'visible',timeout:20000});
  await home.frameLocator('#jobsPortalFrame').locator('button.back').click();
  await home.waitForFunction(()=>document.body.dataset.currentPage==='home');
  await home.locator('.nav [data-tab="tools"]').click();
  await home.frameLocator('#toolsPortalFrame').locator('button.back').waitFor({state:'visible',timeout:20000});
  await home.frameLocator('#toolsPortalFrame').locator('button.back').click();
  await home.waitForFunction(()=>document.body.dataset.currentPage==='home');

  await home.setViewportSize({width:360,height:800});
  await noHorizontalOverflow(home,'Main app 360px');
  await home.waitForTimeout(1500);
  const frameHeights=await home.evaluate(()=>({jobs:document.getElementById('jobsPortalFrame')?.style.height,tools:document.getElementById('toolsPortalFrame')?.style.height}));
  assert(Boolean(frameHeights.jobs&&frameHeights.tools),'Main app iframe height messages were not received: '+JSON.stringify(frameHeights));
  for(const width of [320,390,768]){
    await home.setViewportSize({width,height:800});
    await noHorizontalOverflow(home,'Main app '+width+'px');
  }

  await jobsPage.close();await home.close();await page.close();
}catch(e){failures.push(e.stack||String(e));}
finally{await browser.close();}
if(failures.length){console.error('BROWSER QA FAILED');for(const f of failures)console.error(' - '+f);process.exit(1);}
console.log('BROWSER QA PASSED: Word, CSV, resume HTML, merged PDF, photo PDF, Career Hub 4+1 feed, and 320/360/390/768px overflow checks.');
