import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const required = [
  'index.html','jobs.html','growth.html','tools.html','app.js','attendance.js','profile.js',
  'premium.js','premium-dates.js','approval.js','smart-clock.js','salary-lock.js',
  'sw.js','support.js','manifest.webmanifest','external_jobs.json','scripts/update_career_jobs.py'
];
const errors = [];
for (const file of required) if (!fs.existsSync(path.join(root,file))) errors.push('Missing file: '+file);

const htmlFiles = fs.readdirSync(root).filter(f=>f.endsWith('.html'));
for (const file of htmlFiles) {
  const source = fs.readFileSync(path.join(root,file),'utf8');
  const ids = [...source.matchAll(/\bid=["']([^"']+)["']/g)].map(m=>m[1]);
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) errors.push(file+': duplicate id '+id);
    seen.add(id);
  }
  const scripts = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  for (let i=0;i<scripts.length;i++) {
    const attrs=scripts[i][1]||'', body=scripts[i][2]||'';
    if (/\bsrc\s*=/.test(attrs) || !body.trim() || /application\/(ld\+json|json)/i.test(attrs)) continue;
    try { new vm.Script(body,{filename:file+' inline script '+(i+1)}); }
    catch(e) { errors.push(file+' inline script '+(i+1)+': '+e.message); }
  }
  for (const match of source.matchAll(/\b(?:src|href)=["']([^"'#]+)["']/gi)) {
    const raw=match[1];
    if (/^(?:https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(raw)) continue;
    const local=decodeURIComponent(raw.split('?')[0].split('#')[0]).replace(/^\.\//,'');
    if (!local || local.startsWith('#')) continue;
    if (!fs.existsSync(path.join(root,local))) errors.push(file+': missing local asset '+raw);
  }
}

for (const file of ['app.js','attendance.js','profile.js','premium.js','premium-dates.js','approval.js','smart-clock.js','salary-lock.js','support.js','retention.js','offline-status.js']) {
  if (!fs.existsSync(path.join(root,file))) continue;
  try { new vm.Script(fs.readFileSync(path.join(root,file),'utf8'),{filename:file}); }
  catch(e) { errors.push(file+': '+e.message); }
}

try {
  JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
} catch(e) { errors.push('manifest.webmanifest: '+e.message); }

let feed;
try { feed=JSON.parse(fs.readFileSync(path.join(root,'external_jobs.json'),'utf8')); }
catch(e) { errors.push('external_jobs.json: '+e.message); }
if (feed) {
  const jobs=Array.isArray(feed.jobs)?feed.jobs:[];
  const my=jobs.filter(j=>String(j.country).toLowerCase()==='malaysia');
  const overseas=jobs.filter(j=>String(j.country).toLowerCase()!=='malaysia');
  if (jobs.length!==5) errors.push('Career Hub feed should contain 5 listings; found '+jobs.length);
  if (my.length!==4) errors.push('Career Hub feed should contain 4 Malaysia listings; found '+my.length);
  if (overseas.length!==1) errors.push('Career Hub feed should contain 1 overseas listing; found '+overseas.length);
  for (const j of jobs) {
    if (!j.title || !j.company_name || !/^https:\/\//i.test(j.external_url||'')) errors.push('Invalid job card: '+(j.id||'unknown'));
    if (!(Number(j.salary_min)>0 || Number(j.salary_max)>0)) errors.push('Missing published salary: '+j.title);
    if (!j.currency || !j.salary_period) errors.push('Missing salary currency/period: '+j.title);
    if (j.source==='Hiredly' && !Number.isFinite(Date.parse(j.last_verified_at))) errors.push('Hiredly listing has no verification timestamp: '+j.title);
  }
}

const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
if (!app.includes("link.id='timesheetDownloadLink'") || !app.includes("link.click();") || !app.includes('URL.revokeObjectURL(link.dataset.objectUrl)') || !app.includes('setTimeout(()=>{if(link.isConnected)link.remove();},60000)')) errors.push('Work History PDF must auto-download and keep its object URL alive long enough.');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
if (!/id="downloadApk"[^>]*href="https:\/\/github\.com\/ShiftPayStudio\/shiftpay\/releases\/download\/v1\.0\.14\/app-debug\.apk"/.test(index)) errors.push('APK download must point to the current published release.');
if (!index.includes('shiftpay-jobs-resize')) errors.push('Main page is missing Career Hub iframe resize handling.');
if (!index.includes('id="smartClock"') || !index.includes('id="spSupportPanel"') || !index.includes('support.js?v=20261212-ai-support-v1')) errors.push('Smart Clock or AI Support UI is missing.');
if (!index.includes('clock-main') || !index.includes('clock-fields')) errors.push('Smart Clock layout hierarchy is missing.');
if (!fs.readFileSync(path.join(root,'support.js'),'utf8').includes('/functions/v1/ai-support')) errors.push('AI Support client is not connected to its Edge Function.');
const supportFunction=fs.readFileSync(path.join(root,'supabase/functions/ai-support/index.ts'),'utf8');
if (!supportFunction.includes('OPENAI_API_KEY') || !supportFunction.includes('gpt-4o-mini')) errors.push('AI Support Edge Function is missing its protected AI provider integration.');
if (!fs.readFileSync(path.join(root,'.github/workflows/deploy-supabase.yml'),'utf8').includes('functions deploy ai-support')) errors.push('AI Support Edge Function is not included in automatic deployment.');
const mainHtml=fs.readFileSync(path.join(root,'index.html'),'utf8');
if (!mainHtml.includes('./html2pdf.bundle.min.js')) errors.push('Main app must load its self-hosted Work History PDF engine.');
if (!fs.existsSync(path.join(root,'html2pdf.bundle.min.js')) || !fs.existsSync(path.join(root,'html2pdf.bundle.min.js.LICENSE.txt'))) errors.push('Self-hosted PDF engine or its license file is missing.');
if (!fs.readFileSync(path.join(root,'sw.js'),'utf8').includes("'./html2pdf.bundle.min.js'")) errors.push('Offline cache must include the self-hosted PDF engine.');
const jobs=fs.readFileSync(path.join(root,'jobs.html'),'utf8');
if (!(jobs.indexOf('id="employerPanel"') >= 0 && jobs.indexOf('id="employerPanel"') < jobs.indexOf('class="hero wrap"'))) errors.push('Employer & Applicant Centre must appear above the job search hero.');
if (!jobs.includes('shiftpay-jobs-resize')) errors.push('Career Hub is missing dynamic iframe resize notification.');
if (!jobs.includes('by currency')) errors.push('Salary sorting must disclose currency grouping.');
const tools=fs.readFileSync(path.join(root,'tools.html'),'utf8');
if (!/setTimeout\(\(\)=>\{?URL\.revokeObjectURL\(url\);?\}?\s*,10000\)/.test(tools)) errors.push('Tools download URL lifetime was not hardened.');
const premium=fs.readFileSync(path.join(root,'premium.js'),'utf8');
if (/a\.click\(\);\s*URL\.revokeObjectURL\(url\);/.test(premium)) errors.push('Premium CSV download revokes its URL immediately.');
if (!jobs.includes("j.status!=='active'") || !jobs.includes("48*60*60*1000")) errors.push('Career Hub external feed is missing active-status and freshness validation.');
if (!jobs.includes("Renew · RM15") || !jobs.includes('expiringSoon')) errors.push('Career Hub renewal reminder/action is missing.');
if (!jobs.includes('id="jobRenewalAlerts"') || !jobs.includes('data-renewal-manage') || !jobs.includes('Renew for RM15')) errors.push('Employer dashboard is missing paid-ad expiry and renewal alerts.');
if (!jobs.includes('RM15 total for 7 days') || jobs.includes('RM10') || jobs.includes('RM9 + RM1')) errors.push('Career Hub must display RM15 for a seven-day listing without outdated RM10 pricing.');
const payment = fs.readFileSync(path.join(root,'supabase/functions/create-payment/index.ts'),'utf8');
if (!payment.includes('cents: 1500, currency: "MYR"') || !payment.includes('shiftpay-create-payment-2026-12-12-v14') || payment.includes('ShiftPay Job Ad RM10')) errors.push('Career Hub payment backend must charge RM15 for 7 days and expose v14.');
if (!index.includes('RM20/month or RM250/year')) errors.push('Premium home promotion price does not match RM20 monthly / RM250 yearly.');
const premiumPanel=fs.readFileSync(path.join(root,'premium-panel.html'),'utf8');
if (premiumPanel.includes('RM9.90') || premiumPanel.includes('IMG_20261205_194245.jpg')) errors.push('Legacy Premium panel still contains outdated manual QR pricing.');
if (!jobs.includes('shiftpay-create-payment-2026-12-12-v14')) errors.push('Career Hub checkout version guard is not updated.');

const revenuePage=fs.readFileSync(path.join(root,'growth.html'),'utf8');
const revenueMigrationPath=path.join(root,'supabase/migrations/202612120007_revenue_ledger_and_dashboard.sql');
if (!fs.existsSync(revenueMigrationPath)) errors.push('Verified revenue ledger migration is missing.');
if (!revenuePage.includes("shiftpay_revenue_dashboard") || !revenuePage.includes('RM10,000')) errors.push('Owner revenue console is missing its secure dashboard RPC or RM10K target.');
if (!index.includes('./growth.html')) errors.push('Main app is missing the owner revenue console link.');
const revenueMigration=fs.existsSync(revenueMigrationPath)?fs.readFileSync(revenueMigrationPath,'utf8'):'';
if (!revenueMigration.includes('shiftpay_revenue_events') || !revenueMigration.includes('shiftpay_revenue_dashboard') || !revenueMigration.includes('Owner access required')) errors.push('Revenue ledger migration is missing its protected table or admin-only RPC.');
const toyyibCallback=fs.readFileSync(path.join(root,'supabase/functions/toyyibpay-callback/index.ts'),'utf8');
const stripeWebhook=fs.readFileSync(path.join(root,'supabase/functions/stripe-webhook/index.ts'),'utf8');
if (!toyyibCallback.includes('toyyibpay-order:') || !stripeWebhook.includes('stripe-invoice:') || !stripeWebhook.includes('stripe-checkout:')) errors.push('Verified ToyyibPay, Stripe one-time and recurring payments are not all recorded in the revenue ledger.');
if (!fs.readFileSync(path.join(root,'.github/workflows/deploy-supabase.yml'),'utf8').includes('"supabase/migrations/**"')) errors.push('Supabase deployment must run when database migrations change.');
if (!fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('shiftpay-offline-v69')) errors.push('Offline cache version was not refreshed for the new owner console.');

if (errors.length) {
  console.error('PRE-LAUNCH CHECK FAILED');
  for (const e of errors) console.error(' - '+e);
  process.exit(1);
}
console.log('PRE-LAUNCH STATIC CHECK PASSED');
console.log('HTML pages: '+htmlFiles.length+' · JS syntax: passed · duplicate IDs: none');
console.log('Career Hub feed: 4 Malaysia + 1 overseas · salary and source links: present');
console.log('APK: current published release linked · responsive iframe handlers: present');
console.log('Smart Clock layout, Career Hub centre placement and AI Support integration: present');
