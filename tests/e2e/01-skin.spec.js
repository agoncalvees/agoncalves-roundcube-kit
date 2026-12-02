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

    // Template sobrescrito (login.html): parede de marca + balcão
    const wall = page.locator('.triade-wall');
    await expect(wall).toHaveAttribute('data-triade-brand', 'triade');
    // Identidade TRIADE oficial: parede = imagem de fundo, sem textos
    expect(await wall.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('login-fundo.webp');
    await expect(page.locator('.triade-wall-mark, .triade-wall-notice, .triade-wall-directory')).toHaveCount(0);
    const halves = await page.evaluate(() => [document.querySelector('.triade-wall'), document.querySelector('.triade-desk')].map((e) => Math.round(e.getBoundingClientRect().width)));
    expect(Math.abs(halves[0] - halves[1])).toBeLessThanOrEqual(1); // 50% / 50%
    expect(await wall.evaluate((el) => getComputedStyle(el).borderRadius)).toBe('0px');
    await expect(page.locator('.triade-desk-title')).toHaveText('Entrar na sua conta');

    // Rótulos visíveis (acessibilidade) e campos com largura útil
    await expect(page.locator('label[for="rcmloginuser"]')).toBeVisible();
    await expect(page.locator('label[for="rcmloginuser"]')).toHaveText('E-mail');
    await expect(page.locator('label[for="rcmloginpwd"]')).toBeVisible();
    expect((await page.locator('#rcmloginuser').boundingBox()).width).toBeGreaterThan(300);

    // Fonte própria hospedada na skin
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Atkinson Hyperlegible Next');
    expect(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Atkinson Hyperlegible Next"'); })).toBe(true);

    // Tokens expostos e JS complementar
    expect(await cssVar(page, '--triade-brand')).toBe('triade');
    expect(await cssVar(page, '--triade-color-primary')).toBe('#0f2f80');
    await expect(page.locator('html')).toHaveClass(/triade-skin/);
    expect(await page.evaluate(() => window.TRIADE?.brand)).toBe('triade');

    // Logo e favicon oficiais da TRIADE
    await expect(page.locator('#logo')).toHaveAttribute('src', /skins\/triade\/images\/triade-logotipo\.webp/);
    await expect(page.locator('link[rel="shortcut icon"]')).toHaveAttribute('href', /skins\/triade\/images\/favicon\.png/);

    // Botão principal com a cor primária TRIADE oficial (Elastic usa #37beff)
    const btn = await page.locator('#rcmloginsubmit').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(btn).toBe('rgb(15, 47, 128)');
    await shot(page, '01-login-triade');
  });

  test('falha de login aparece no formulário, com orientação', async ({ page }) => {
    await page.goto('/');
    await page.locator('#rcmloginuser').fill('admin@triade.test');
    await page.locator('#rcmloginpwd').fill('senha-errada');
    await page.locator('#rcmloginsubmit').click();
    const alert = page.locator('#triade-login-alert');
    await expect(alert).toBeVisible();
    await expect(alert).toHaveText(/incorretos.*tente de novo/i);
    await expect(alert).toHaveAttribute('role', 'alert');
    await expect(page.locator('#rcmloginpwd')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#messagestack .warning, #messagestack .error')).toHaveCount(0);
    await shot(page, '01b-login-erro');
  });

  test('interface principal usa os tokens TRIADE', async ({ page }) => {
    await login(page, 'admin');
    const menuBg = await page.locator('#layout-menu').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(menuBg).toBe('rgb(0, 21, 48)'); // azul-marinho do logotipo (Elastic: #2f3a3f)
    expect(await page.evaluate(() => window.rcmail.env.skin)).toBe('triade');
    await shot(page, '02-caixa-de-entrada');
  });
});
