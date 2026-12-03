import { test, expect } from '@playwright/test';
import { cssVar, login, shot, textContrast } from './helpers.js';

// Troca a skin na preferência do usuário (Configurações > Preferências > Interface)
async function setSkin(page, skin) {
  await page.goto('/?_task=settings&_action=edit-prefs&_section=general&_framed=1');
  await page.locator(`input[name="_skin"][value="${skin}"]`).check();
  await Promise.all([
    // _action=save-prefs vai no corpo do POST (campo oculto do formulário)
    page.waitForResponse((r) => r.request().method() === 'POST' && (r.request().postData() || '').includes('save-prefs')),
    page.evaluate(() => window.rcmail.command('save')),
  ]);
  // Ao trocar a skin o Roundcube recarrega a página; aguarda esse reload terminar.
  // A troca de skin recarrega a página; só segue quando ela já voltou com a skin nova
  // (senão a recarga atropela a próxima navegação e a tela fica nas preferências).
  await page.waitForFunction((s) => window.rcmail && window.rcmail.env && window.rcmail.env.skin === s, skin, { timeout: 30_000 });
  await page.waitForLoadState('load');
}

async function gotoMail(page) {
  for (let i = 0; i < 3; i++) {
    try {
      await page.goto('/?_task=mail');
      return;
    } catch (e) {
      if (!String(e).includes('ERR_ABORTED') || i === 2) throw e;
      await page.waitForTimeout(1000);
    }
  }
}

const BRANDS = [
  { skin: 'triade_gobpb', brand: 'gobpb', title: 'Webmail GOBPB', menu: 'rgb(31, 94, 58)', files: ['images/logo.svg', 'images/logo-small.svg', 'images/favicon.svg'], menuLogo: 'logo-small\.svg' },
  { skin: 'triade_tern', brand: 'tern', title: 'Webmail TERN', menu: 'rgb(42, 43, 42)', files: ['images/tern-logo.webp', 'images/tern-logo-negativo.webp', 'images/tern-simbolo-negativo.webp', 'images/favicon.png'], menuLogo: 'tern-simbolo-negativo\.webp' },
  { skin: 'triade_danaus', brand: 'danaus', title: 'Webmail DANAUS', menu: 'rgb(90, 42, 14)', files: ['images/logo.svg', 'images/logo-small.svg', 'images/favicon.svg'], menuLogo: 'logo-small\.svg' },
];

test.describe.configure({ mode: 'serial', timeout: 120_000 }); // troca de skin recarrega a página: é lenta

test.describe('Arquitetura white-label (skins de identidade herdando triade)', () => {
  test('arquivos de identidade servidos para todas as marcas', async ({ request }) => {
    for (const f of ['styles/styles.min.css', 'images/triade-logotipo.webp', 'images/triade-logotipo-negativo.webp', 'images/triade-simbolo-quadrado.webp', 'images/favicon.png', 'images/login-fundo.webp']) {
      const r = await request.get(`/skins/triade/${f}`);
      expect(r.status(), `triade/${f}`).toBe(200);
    }
    for (const { skin: s, files } of BRANDS) {
      for (const f of ['styles/styles.min.css', ...files]) {
        const r = await request.get(`/skins/${s}/${f}`);
        expect(r.status(), `${s}/${f}`).toBe(200);
      }
    }
  });

  for (const b of BRANDS) {
    test(`identidade ${b.brand} aplicada sem duplicar templates`, async ({ page }) => {
      await login(page, 'suporte');
      await setSkin(page, b.skin);
      await gotoMail(page);
      await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
      expect(await page.evaluate(() => window.rcmail.env.skin)).toBe(b.skin);
      expect(await cssVar(page, '--triade-brand')).toBe(b.brand);
      expect(await page.locator('#layout-menu').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(b.menu);
      await expect(page.locator('#layout-menu #logo')).toHaveAttribute('src', new RegExp(`skins/${b.skin}/images/${b.menuLogo}`));
      expect(await page.title()).toContain(b.title);
      // Painel de leitura vazio: watermark.html da triade, com o símbolo da identidade.
      await expect(page.locator('#messagecontframe')).toHaveAttribute('src', /skins\/triade\/watermark\.html/);
      await expect(page.frameLocator('#messagecontframe').locator('#triade-mark')).toHaveAttribute('src', new RegExp(`skins/${b.skin}/images/${b.menuLogo}`));
      // Contraste da marca no app: "Criar email" no trilho, contador de não lidas
      // (fundo = primária) e, no modo escuro, o item ativo do menu.
      expect(await textContrast(page.locator('#taskmenu a.compose'))).toBeGreaterThanOrEqual(4.5);
      expect(await textContrast(page.locator('#mailboxlist .unreadcount').first())).toBeGreaterThanOrEqual(4.5);
      await shot(page, `08-identidade-${b.brand}`);
      await page.emulateMedia({ colorScheme: 'dark' });
      await gotoMail(page);
      await expect(page.locator('html')).toHaveClass(/dark-mode/);
      expect(await textContrast(page.locator('#taskmenu a.selected'))).toBeGreaterThanOrEqual(4.5);
      await page.emulateMedia({ colorScheme: 'light' });
    });
  }

  test.afterAll(async ({ browser }) => {
    const page = await browser.newPage();
    await login(page, 'suporte');
    await setSkin(page, 'triade');
    await page.close();
  });
});
