import fs from 'node:fs';
import path from 'node:path';
import { expect } from '@playwright/test';

const root = process.cwd(); // testes executados na raiz do projeto (scripts/test.ps1)

function envFile() {
  const file = path.join(root, '.env');
  const out = {};
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2];
    }
  }
  return out;
}
const env = { ...envFile(), ...process.env };

export const USERS = {
  admin: { email: 'admin@triade.test', password: env.LAB_PASS_ADMIN },
  comercial: { email: 'comercial@triade.test', password: env.LAB_PASS_COMERCIAL },
  suporte: { email: 'suporte@triade.test', password: env.LAB_PASS_SUPORTE },
};

export const SHOTS = path.join(root, 'docs', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
export const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

export async function login(page, who) {
  const u = USERS[who];
  await page.goto('/?_task=login');
  await page.locator('#rcmloginuser').fill(u.email);
  await page.locator('#rcmloginpwd').fill(u.password);
  await page.locator('#rcmloginsubmit').click();
  await expect(page.locator('#messagelist')).toBeVisible();
  await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
}

export async function logout(page) {
  await page.goto('/?_task=logout&_token=' + (await page.evaluate(() => window.rcmail?.env?.request_token || '')));
  await expect(page.locator('#rcmloginuser')).toBeVisible();
}

export async function cssVar(page, name) {
  return page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim().replace(/^["']|["']$/g, ''), name);
}

export async function openFolder(page, mbox) {
  await expect(page.locator('#messagelist')).toBeVisible();
  await page.locator(`#mailboxlist a[rel="${mbox}"]`).click();
  await expect.poll(() => page.evaluate(() => window.rcmail?.env?.mailbox)).toBe(mbox);
  await expect.poll(() => page.evaluate(() => !window.rcmail.busy)).toBe(true);
  await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
}

export async function search(page, text) {
  const input = page.locator('#mailsearchform');
  await input.fill(text);
  await input.press('Enter');
}
