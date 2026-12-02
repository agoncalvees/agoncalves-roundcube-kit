import { test, expect } from '@playwright/test';
import { login } from './helpers.js';

// Plugin próprio roundcube/plugins/triade: seção "Aparência" nas Preferências,
// densidade da lista salva por usuário e configuração exposta em rcmail.env.triade.
// Fora da família triade (ex.: elastic) o plugin não pode fazer nada.

test.describe.configure({ mode: 'serial', timeout: 120_000 });

async function savePrefs(page, section, fill) {
  await page.goto(`/?_task=settings&_action=edit-prefs&_section=${section}&_framed=1`);
  await fill();
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && (r.request().postData() || '').includes('save-prefs')),
    page.evaluate(() => window.rcmail.command('save')),
  ]);
  // Trocar a skin recarrega a página; espera terminar antes de navegar.
  await page.waitForTimeout(1500);
  await page.waitForLoadState('load');
}

const setDensity = (page, value) => savePrefs(page, 'triade', () => page.locator('#rcmfd_triade_density').selectOption(value));
const setSkin = (page, skin) => savePrefs(page, 'general', () => page.locator(`input[name="_skin"][value="${skin}"]`).check());

async function rowHeight(page) {
  await page.goto('/?_task=mail');
  await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
  return page.locator('#messagelist tbody tr').first().evaluate((tr) => tr.getBoundingClientRect().height);
}

test('Aparência: densidade compacta salva por usuário, mais linhas na tela', async ({ page }) => {
  await login(page, 'suporte');
  try {
    await page.goto('/?_task=settings&_action=preferences');
    await expect(page.locator('#sections-table tr#rcmrowtriade')).toHaveText('Aparência');

    const env = await page.evaluate(() => window.rcmail.env.triade);
    expect(env.features.density).toBe(true);
    const normal = await rowHeight(page);
    await expect(page.locator('body')).not.toHaveClass(/triade-compact/);

    await setDensity(page, 'compact');
    const compact = await rowHeight(page);
    await expect(page.locator('body')).toHaveClass(/triade-compact/);
    expect(await page.evaluate(() => window.rcmail.env.triade.density)).toBe('compact');
    expect(compact).toBeLessThan(normal - 6);

    // Continua valendo depois de sair e entrar de novo (salvo na conta, não no navegador).
    await page.context().clearCookies();
    await login(page, 'suporte');
    await expect(page.locator('body')).toHaveClass(/triade-compact/);
  } finally {
    await setDensity(page, 'normal');
  }
  await page.goto('/?_task=mail');
  await expect(page.locator('body')).not.toHaveClass(/triade-compact/);
});

test('fora da família triade o plugin fica inerte', async ({ page }) => {
  await login(page, 'suporte');
  try {
    await setSkin(page, 'elastic');
    await page.goto('/?_task=settings&_action=preferences');
    await expect(page.locator('#sections-table')).toBeVisible();
    await expect(page.locator('#rcmrowtriade')).toHaveCount(0);
    expect(await page.evaluate(() => window.rcmail.env.triade ?? null)).toBeNull();
  } finally {
    await setSkin(page, 'triade');
  }
  await page.goto('/?_task=settings&_action=preferences');
  await expect(page.locator('#rcmrowtriade')).toBeVisible();
});
