/**
 * Viewport checks against the fictional sample only.
 * Prints pass/fail lines and writes screenshots. Never prints bundled family fields.
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { importedPeople } from '../src/imported-family.js';
import { sampleFamily } from '../src/sample-family.js';

const chrome = process.env.CHROME_PATH || '/usr/local/bin/google-chrome';
const base = process.env.APP_URL || 'http://127.0.0.1:41773/?sample=1';
const outDir = process.env.SHOT_DIR || '/opt/cursor/artifacts';

const sample = sampleFamily();
const sampleNames = new Set(sample.map((person) => person.name));
const sampleDates = new Set(sample.map((person) => person.birthDate));
const privateNames = importedPeople.map((person) => person.name).filter((name) => name && !sampleNames.has(name) && name.length >= 5);
const privateDates = importedPeople.map((person) => person.birthDate).filter((date) => date && !sampleDates.has(date) && /^\d{4}-\d{2}-\d{2}$/.test(date));

let failed = 0;
function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', message);
  } else {
    console.log('PASS', message);
  }
}

function leaked(text) {
  return privateNames.some((name) => text.includes(name)) || privateDates.some((date) => text.includes(date));
}

function loadPuppeteer() {
  const candidates = [
    new URL('../node_modules/puppeteer-core/package.json', import.meta.url),
    new URL('file:///tmp/shot/package.json'),
  ];
  for (const pkg of candidates) {
    if (!existsSync(pkg)) continue;
    return createRequire(pkg)('puppeteer-core');
  }
  throw new Error('Install puppeteer-core to rerun viewport screenshots.');
}

const puppeteer = loadPuppeteer();
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

async function prepare(page, width, height) {
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(base, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.sample-banner');
}

async function pageText(page) {
  return page.evaluate(() => document.body.innerText);
}

async function metrics(page) {
  return page.evaluate(() => {
    const navTop = document.querySelector('.nav-top');
    const navBottom = document.querySelector('.nav-bottom');
    const buttons = [...document.querySelectorAll('.nav-bottom .nav-btn')].map((button) => button.getBoundingClientRect().height);
    const wheel = document.querySelector('.biwheel');
    const reading = document.querySelector('.asp-reading');
    const pillars = document.querySelectorAll('.pillar-tile').length;
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      topDisplay: navTop ? getComputedStyle(navTop).display : '',
      bottomDisplay: navBottom ? getComputedStyle(navBottom).display : '',
      buttonHeights: buttons,
      wheelWidth: wheel ? wheel.getBoundingClientRect().width : 0,
      reading: Boolean(reading),
      pillars,
      banner: Boolean(document.querySelector('.sample-banner')),
    };
  });
}

await mkdir(outDir, { recursive: true });
const page = await browser.newPage();
const results = [];

try {
  await prepare(page, 1280, 800);
  let text = await pageText(page);
  let box = await metrics(page);
  assert(box.banner && text.includes('Sample family'), 'desktop sample banner is visible');
  assert(!leaked(text), 'desktop sample screen has no bundled family fields');
  assert(box.overflow <= 1, `desktop page overflow ${box.overflow}px`);
  assert(box.topDisplay !== 'none' && box.bottomDisplay === 'none', 'desktop keeps the header nav');
  assert(box.pillars >= 4, 'desktop tree shows four pillar tiles');
  await page.evaluate(() => document.querySelector('#tree-root')?.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: path.join(outDir, 'screenshot_desktop_tree.png') });
  results.push('screenshot_desktop_tree.png');

  await prepare(page, 390, 844);
  text = await pageText(page);
  box = await metrics(page);
  assert(!leaked(text), '390px sample screen has no bundled family fields');
  assert(box.overflow <= 1, `390px page overflow ${box.overflow}px`);
  assert(box.topDisplay === 'none' && box.bottomDisplay === 'flex', '390px uses the bottom nav');
  assert(box.buttonHeights.length === 5 && box.buttonHeights.every((height) => height >= 44), '390px nav targets are at least 44px');
  assert(box.pillars >= 4, '390px tree shows four pillar tiles');
  const zoomText = await page.$eval('#zoom-level', (el) => el.textContent);
  assert(zoomText === '70%', `390px initial zoom is 70% (${zoomText})`);
  await page.evaluate(() => document.querySelector('#tree-root')?.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: path.join(outDir, 'screenshot_tree_390.png') });
  results.push('screenshot_tree_390.png');

  await prepare(page, 360, 800);
  await page.click('.nav-bottom [data-view="people"]');
  await page.waitForSelector('.people-row');
  text = await pageText(page);
  box = await metrics(page);
  assert(!leaked(text), '360px people screen has no bundled family fields');
  assert(box.overflow <= 1, `360px page overflow ${box.overflow}px`);
  assert(text.includes('Casey Hale') && text.includes('Quinn Hale'), '360px lists the sample family');
  await page.click('.people-row');
  await page.waitForSelector('#person-form');
  const formBox = await page.evaluate(() => {
    const name = document.querySelector('input[name="name"]').getBoundingClientRect();
    const save = document.querySelector('#person-form button[type="submit"]').getBoundingClientRect();
    const parent = document.querySelector('select[name="parentA"]').getBoundingClientRect();
    return {
      name: name.height,
      save: save.height,
      parent: parent.height,
      width: document.querySelector('.modal').getBoundingClientRect().width,
    };
  });
  assert(formBox.name >= 44 && formBox.save >= 44 && formBox.parent >= 44, '360px form controls are at least 44px');
  assert(formBox.width >= 350, '360px editor uses the phone width');
  text = await pageText(page);
  assert(!leaked(text), '360px editor has no bundled family fields');
  await page.screenshot({ path: path.join(outDir, 'screenshot_form_360.png') });
  results.push('screenshot_form_360.png');

  await prepare(page, 430, 900);
  await page.click('.nav-bottom [data-view="natal"]');
  await page.waitForSelector('#natal-person');
  await page.select('#natal-person', 'sample_casey');
  await page.waitForSelector('.biwheel');
  await page.click('.asp-row');
  await page.waitForSelector('.asp-reading');
  text = await pageText(page);
  box = await metrics(page);
  assert(!leaked(text), '430px natal screen has no bundled family fields');
  assert(box.overflow <= 1, `430px page overflow ${box.overflow}px`);
  assert(box.wheelWidth > 0 && box.wheelWidth <= 430, `430px wheel fits (${Math.round(box.wheelWidth)}px)`);
  const readingText = await page.$eval('.asp-reading', (el) => el.textContent.trim());
  assert(box.reading && readingText.length > 40, '430px aspect reading opens from a tap');
  await page.evaluate(() => {
    const el = document.querySelector('.asp-panel');
    const y = el.getBoundingClientRect().top + window.scrollY - 12;
    window.scrollTo(0, Math.max(0, y));
  });
  await page.screenshot({ path: path.join(outDir, 'screenshot_natal_430.png') });
  results.push('screenshot_natal_430.png');

  await prepare(page, 390, 844);
  await page.click('.nav-bottom [data-view="synastry"]');
  await page.select('#syn-a', 'sample_casey');
  await page.select('#syn-b', 'sample_june');
  await page.click('#btn-draw-chart');
  await page.waitForSelector('.biwheel');
  text = await pageText(page);
  box = await metrics(page);
  assert(!leaked(text), '390px synastry screen has no bundled family fields');
  assert(box.wheelWidth > 0 && box.wheelWidth <= 390, `390px synastry wheel fits (${Math.round(box.wheelWidth)}px)`);
  assert(box.overflow <= 1, `390px synastry page overflow ${box.overflow}px`);
  await page.evaluate(() => {
    const el = document.querySelector('.biwheel');
    const y = el.getBoundingClientRect().top + window.scrollY - 12;
    window.scrollTo(0, Math.max(0, y));
  });
  await page.screenshot({ path: path.join(outDir, 'screenshot_synastry_390.png') });
  results.push('screenshot_synastry_390.png');

  const ready = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return Boolean(reg.active);
  });
  assert(ready, 'service worker becomes active on the local preview');
  await page.reload({ waitUntil: 'networkidle0' });
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  assert(controlled, 'reloaded page is controlled by the service worker');
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.sample-banner', { timeout: 8000 });
  text = await pageText(page);
  assert(text.includes('Kin & Sky') && text.includes('Sample family'), 'offline reload still opens the sample shell');
  assert(!leaked(text), 'offline sample screen has no bundled family fields');
  await page.screenshot({ path: path.join(outDir, 'screenshot_offline_390.png') });
  results.push('screenshot_offline_390.png');
} finally {
  await browser.close();
}

await writeFile(path.join(outDir, 'viewport-results.txt'), `${results.join('\n')}\nfailed=${failed}\n`);
if (failed) {
  console.error(`Viewport checks FAILED (${failed})`);
  process.exit(1);
}
console.log('Viewport checks passed.');
