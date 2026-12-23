import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}`;
const VIEWPORTS = [
  { name: '360x800', width: 360, height: 800 },
  { name: '390x844', width: 390, height: 844 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1440x900', width: 1440, height: 900 },
];

const server = spawn('npm', ['run', 'preview', '--', '--port', String(PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, BROWSER: 'none' },
  detached: true,
});

let serverOutput = '';
server.stdout.on('data', (chunk) => { serverOutput += chunk; });
server.stderr.on('data', (chunk) => { serverOutput += chunk; });

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(BASE);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Preview server did not start.\n${serverOutput}`);
}

async function pageChecks(page, label, viewport) {
  const result = await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const visible = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return false;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
    };
    const h1 = document.querySelector('h1');
    return {
      innerWidth: window.innerWidth,
      scrollWidth: Math.max(doc.scrollWidth, body.scrollWidth),
      horizontalOverflow: Math.max(doc.scrollWidth, body.scrollWidth) > window.innerWidth + 1,
      h1: h1?.textContent?.trim() ?? '',
      h1Visible: Boolean(h1 && h1.getBoundingClientRect().height > 0),
      desktopNavVisible: visible('.desktop-nav'),
      mobileBottomNavVisible: visible('.mobile-bottom-nav'),
      dashboardSidebarVisible: visible('.dashboard-sidebar'),
      dashboardBottomNavVisible: visible('.dashboard-bottom-nav'),
      heroBackground: document.querySelector('.hero')
        ? getComputedStyle(document.querySelector('.hero')).backgroundImage
        : '',
      heroTitleColor: document.querySelector('.hero h1')
        ? getComputedStyle(document.querySelector('.hero h1')).color
        : '',
    };
  });
  const issues = [];
  if (result.horizontalOverflow) issues.push(`horizontal overflow ${result.scrollWidth} > ${result.innerWidth}`);
  if (!result.h1Visible) issues.push('h1 not visible');
  if (label === 'home') {
    if (!result.heroBackground.includes('firewood-hero')) issues.push('hero firewood photo missing');
    if (result.heroTitleColor !== 'rgb(255, 255, 255)') issues.push(`hero title not bright white: ${result.heroTitleColor}`);
    if (viewport.width <= 760 && !result.mobileBottomNavVisible) issues.push('mobile bottom nav missing');
    if (viewport.width > 920 && !result.desktopNavVisible) issues.push('desktop nav missing');
  }
  if (label.startsWith('dashboard')) {
    if (viewport.width <= 760 && !result.dashboardBottomNavVisible) issues.push('dashboard bottom nav missing');
    if (viewport.width > 760 && !result.dashboardSidebarVisible) issues.push('dashboard sidebar/rail missing');
  }
  return { label, viewport: viewport.name, ...result, issues };
}

async function screenshot(page, viewport, label) {
  await page.screenshot({ path: `qa-screenshots/${viewport.name}-${label}.png`, fullPage: false });
}

async function main() {
  await mkdir('qa-screenshots', { recursive: true });
  await waitForServer();
  const browser = await chromium.launch();
  const allChecks = [];
  const consoleErrors = [];

  try {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(`${viewport.name}: ${message.text()}`);
      });
      page.on('pageerror', (error) => consoleErrors.push(`${viewport.name}: ${error.message}`));

      const customerPages = [
        ['home', '/#/'],
        ['order', '/#/order'],
        ['track', '/#/track'],
        ['owner-login', '/#/owner'],
      ];
      for (const [label, path] of customerPages) {
        await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(250);
        allChecks.push(await pageChecks(page, label, viewport));
        await screenshot(page, viewport, label);
      }

      if (viewport.width <= 920) {
        await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Open navigation menu' }).click();
        await page.getByRole('button', { name: 'Close navigation menu' }).waitFor();
        await page.keyboard.press('Escape');
        const drawerStillOpen = await page.locator('#mobile-navigation').count();
        if (drawerStillOpen) {
          allChecks.push({ label: 'mobile-drawer-escape', viewport: viewport.name, issues: ['drawer did not close on Escape'] });
        }
      }

      if (viewport.width <= 760) {
        await page.goto(`${BASE}/#/order`, { waitUntil: 'networkidle' });
        const submit = page.getByRole('button', { name: 'Place order' });
        await submit.scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        const covered = await page.evaluate(() => {
          const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Place order'));
          const nav = document.querySelector('.mobile-bottom-nav');
          if (!button || !nav) return true;
          const b = button.getBoundingClientRect();
          const n = nav.getBoundingClientRect();
          return b.bottom > n.top && b.top < n.bottom;
        });
        if (covered) {
          allChecks.push({ label: 'order-submit-covered', viewport: viewport.name, issues: ['submit button covered by bottom nav'] });
        }
      }

      // Direct dashboard deep link must be blocked before PIN.
      await page.goto(`${BASE}/#/dashboard`, { waitUntil: 'networkidle' });
      if (await page.getByRole('heading', { name: 'Dashboard', exact: true }).count()) {
        allChecks.push({ label: 'dashboard-direct-blocked', viewport: viewport.name, issues: ['dashboard opened without PIN'] });
      }
      await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
      await page.getByRole('heading', { name: /Dry firewood/ }).waitFor();

      // Demo owner login -> wrong PIN -> correct PIN -> dashboard -> orders.
      await page.goto(`${BASE}/#/owner`, { waitUntil: 'networkidle' });
      await page.getByLabel('Owner email').fill('owner@laxmanfirewood.in');
      await page.getByLabel('Password').fill('demo-password');
      await page.getByRole('button', { name: 'Continue to PIN' }).click();
      await page.getByRole('heading', { name: 'Enter owner PIN' }).waitFor();
      await page.getByLabel('Owner PIN').fill('0000');
      await page.getByRole('button', { name: 'Unlock dashboard' }).click();
      await page.getByText('Incorrect PIN').waitFor();
      await page.getByLabel('Owner PIN').fill('1234');
      await page.getByRole('button', { name: 'Unlock dashboard' }).click();
      await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
      await page.waitForTimeout(300);
      allChecks.push(await pageChecks(page, 'dashboard', viewport));
      await screenshot(page, viewport, 'dashboard');

      await page.locator('.lock-button').click();
      await page.getByRole('heading', { name: 'Enter owner PIN' }).waitFor();
      await page.getByLabel('Owner PIN').fill('1234');
      await page.getByRole('button', { name: 'Unlock dashboard' }).click();
      await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
      await page.reload({ waitUntil: 'networkidle' });
      if (await page.getByRole('heading', { name: 'Dashboard', exact: true }).count()) {
        allChecks.push({ label: 'dashboard-refresh-blocked', viewport: viewport.name, issues: ['dashboard stayed unlocked after refresh'] });
      }
      // Demo auth is memory-only, so refresh returns to email/password then PIN.
      if (await page.getByLabel('Owner email').count()) {
        await page.getByLabel('Owner email').fill('owner@laxmanfirewood.in');
        await page.getByLabel('Password').fill('demo-password');
        await page.getByRole('button', { name: 'Continue to PIN' }).click();
      }
      await page.getByRole('heading', { name: 'Enter owner PIN' }).waitFor();
      await page.getByLabel('Owner PIN').fill('1234');
      await page.getByRole('button', { name: 'Unlock dashboard' }).click();
      await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();

      if (viewport.width <= 760) {
        await page.locator('.dashboard-bottom-nav').getByRole('button', { name: /Orders/ }).click();
      } else {
        await page.locator('.sidebar-nav').getByRole('button', { name: /Orders/ }).click();
      }
      await page.getByRole('heading', { name: 'Orders', exact: true }).waitFor();
      await page.waitForTimeout(250);
      allChecks.push(await pageChecks(page, 'dashboard-orders', viewport));
      await screenshot(page, viewport, 'dashboard-orders');

      if (viewport.width <= 760) {
        await page.getByRole('button', { name: 'Open dashboard menu' }).click();
        await page.getByRole('button', { name: 'Close dashboard menu' }).waitFor();
        await page.keyboard.press('Escape');
      }

      await context.close();
    }
  } finally {
    await browser.close();
  }

  const issues = allChecks.flatMap((check) => (check.issues ?? []).map((issue) => `${check.viewport} ${check.label}: ${issue}`));
  const report = {
    checkedAt: new Date().toISOString(),
    base: BASE,
    viewports: VIEWPORTS,
    pages: ['home', 'order', 'track', 'owner-login', 'dashboard', 'dashboard-orders'],
    checks: allChecks,
    consoleErrors,
    issues,
    passed: issues.length === 0 && consoleErrors.length === 0,
  };
  await writeFile('qa-screenshots/responsive-qa-report.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    passed: report.passed,
    viewports: VIEWPORTS.map((item) => item.name),
    pages: report.pages,
    checks: allChecks.length,
    issues,
    consoleErrors,
    screenshots: 'qa-screenshots/',
  }, null, 2));
  if (!report.passed) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); }
  });
