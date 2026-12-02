import { test, expect } from '@playwright/test';
import { cssVar, login, shot } from './helpers.js';

test.describe('Skin TRIADE', () => {
  test('tela de login carrega a skin triade herdando o Elastic', async ({ page }) => {
    const css = [];
    page.on('response', (r) => { if (r.url().endsWith('.css') || r.url().includes('.css?')) css.push(`${r.status()} ${new URL(r.url()).pathname}`); });

    await page.goto('/');
    await expect(page.locator('#rcmloginuser')).toBeVisible();

    // Estilo compilado da skin triade + dependências servidas pelo Elastic (herança)
    expect(css).toContain('200 /skins/triade/styles/styles.min.css');
    expect(css).toContain('200 /skins/elastic/deps/bootstrap.min.css');

    // Template sobrescrito (login.html) e textos vindos do meta.json
    await expect(page.locator('.triade-login-title')).toHaveText('TRIADE Webmail');
    await expect(page.locator('.triade-login-brand')).toHaveAttribute('data-triade-brand', 'triade');
    await expect(page.locator('.triade-login-support')).toContainText('suporte@triade.test');

    // Tokens expostos e JS complementar
    expect(await cssVar(page, '--triade-brand')).toBe('triade');
    expect(await cssVar(page, '--triade-color-primary')).toBe('#3346a8');
    await expect(page.locator('html')).toHaveClass(/triade-skin/);
    expect(await page.evaluate(() => window.TRIADE?.brand)).toBe('triade');

    // Logo e favicon provisórios da skin
    await expect(page.locator('#logo')).toHaveAttribute('src', /skins\/triade\/images\/logo\.svg/);
    await expect(page.locator('link[rel="shortcut icon"]')).toHaveAttribute('href', /skins\/triade\/images\/favicon\.svg/);

    // Alteração visual: botão principal com a cor primária TRIADE (Elastic usa #37beff)
    const btn = await page.locator('#rcmloginsubmit').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(btn).toBe('rgb(51, 70, 168)');
    await shot(page, '01-login-triade');
  });

  test('interface principal usa os tokens TRIADE', async ({ page }) => {
    await login(page, 'admin');
    const menuBg = await page.locator('#layout-menu').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(menuBg).toBe('rgb(36, 48, 107)'); // @triade-color-primary-strong (Elastic: #2f3a3f)
    const bar = await page.evaluate(() => getComputedStyle(document.body, '::before').backgroundColor);
    expect(bar).toBe('rgb(18, 165, 148)'); // faixa de identidade (@triade-color-accent)
    expect(await page.evaluate(() => window.rcmail.env.skin)).toBe('triade');
    await shot(page, '02-caixa-de-entrada');
  });
});
