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

    // Template sobrescrito (login.html): modelo "painel" - imagem à esquerda, painel claro à direita
    const wall = page.locator('.triade-wall');
    await expect(wall).toHaveAttribute('data-triade-brand', 'triade');
    // Identidade TRIADE oficial: parede = imagem de fundo, sem comunicado nem diretório
    expect(await wall.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('login-fundo.webp');
    await expect(page.locator('.triade-login-notice, .triade-login-directory, .triade-desk-tagline')).toHaveCount(0);
    const [wallBox, deskBox, vw, vh] = await page.evaluate(() => [
      document.querySelector('.triade-wall').getBoundingClientRect().toJSON(),
      document.querySelector('.triade-desk').getBoundingClientRect().toJSON(),
      innerWidth, innerHeight,
    ]);
    expect(Math.round(wallBox.x)).toBe(0); // imagem encostada à esquerda
    expect(Math.round(deskBox.x + deskBox.width)).toBe(vw); // painel encostado à direita
    expect(Math.round(wallBox.width + deskBox.width)).toBe(vw);
    expect(deskBox.width).toBeGreaterThanOrEqual(352); // painel: clamp(22rem, 30vw, 30rem)
    expect(deskBox.width).toBeLessThanOrEqual(480);
    expect(Math.round(deskBox.height)).toBe(vh);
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

    // Botão principal na cor primária com texto branco (Elastic usa #37beff)
    const btn = await page.locator('#rcmloginsubmit').evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]);
    expect(btn).toEqual(['rgb(15, 47, 128)', 'rgb(255, 255, 255)']);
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

  // O Elastic deriva o modo escuro da cor principal; com a primária escura da
  // marca, textos e botões sumiam no fundo. Aqui vêm das variantes "on-dark".
  test('modo escuro mantém a marca e os textos legíveis', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await login(page, 'admin');
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
    const style = (sel, prop) => page.locator(sel).first().evaluate((el, p) => getComputedStyle(el)[p], prop);
    expect(await style('#layout-menu', 'backgroundColor')).toBe('rgb(0, 21, 48)'); // trilho na cor da marca
    expect(await style('#taskmenu .action-buttons a', 'color')).toBe('rgb(254, 186, 45)'); // "Criar email" dourado
    expect(await style('#mailboxlist li.selected > a', 'color')).toBe('rgb(150, 176, 243)'); // pasta selecionada
    await page.goto('/?_task=mail&_action=compose');
    expect(await style('.formbuttons button.btn-primary.send', 'backgroundColor')).toBe('rgb(59, 108, 232)'); // "Enviar"
    await page.goto('/?_task=mail&_mbox=INBOX');
  });
});
