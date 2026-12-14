import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const failures = [];
const check = (ok, message) => { if (!ok) failures.push(message); };

try {
  await page.goto(base + '/digital-store.html', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-product="resume"]');
  check(await page.locator('[data-product]').count() === 3, 'Store must show exactly three first-release products.');

  for (const [key, expected] of [
    ['resume', 'YOUR NAME'],
    ['planner', 'WEEKLY SHIFT PLAN'],
    ['salary', 'MONTHLY PAY SUMMARY']
  ]) {
    await page.locator('[data-product="' + key + '"]').click();
    await page.waitForSelector('#productModal:not([hidden])');
    const preview = await page.locator('#modalPreview').innerText();
    check(preview.includes(expected), key + ' preview content is missing.');
    await page.keyboard.press('Escape');
    check(await page.locator('#productModal').isHidden(), 'Escape should close the product preview modal.');
  }

  check(await page.locator('#storeSignup').count() === 1, 'Membership account signup control is missing.');
  check(await page.locator('#storeLogin').count() === 1, 'Membership account login control is missing.');
  check(await page.locator('#storeLogout').count() === 1, 'Membership account logout control is missing.');
  check(await page.locator('#storeMemberBadge').count() === 1, 'Membership status badge is missing.');
  check(await page.locator('#storeEmail').getAttribute('type') === 'email', 'Account email field must use email input type.');
  check(await page.locator('#storePassword').getAttribute('minlength') === '8', 'Account password must require at least eight characters.');

  const overflow = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth
  }));
  check(overflow.scroll <= overflow.width + 1, 'Store layout overflows horizontally on a 390px mobile viewport.');

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  check(desktopOverflow, 'Store layout overflows horizontally on desktop.');

  const duplicateIds = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map(node => node.id);
    return ids.filter((id, i) => ids.indexOf(id) !== i);
  });
  check(duplicateIds.length === 0, 'Store page contains duplicate element IDs: ' + duplicateIds.join(', '));

  check(!(await page.locator('button').allTextContents()).some(t => /buy now|pay now|checkout/i.test(t)), 'Payment/checkout must remain disabled until item 4 is completed.');
} catch (error) {
  failures.push(error.stack || String(error));
} finally {
  await browser.close();
}

if (failures.length) {
  console.error('DIGITAL STORE QA FAILED');
  for (const failure of failures) console.error(' - ' + failure);
  process.exit(1);
}
console.log('DIGITAL STORE QA PASSED: product previews, member account controls, modal keyboard access, and mobile/desktop layout.');
