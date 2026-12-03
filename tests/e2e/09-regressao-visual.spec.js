import { test, expect } from '@playwright/test';
import { login } from './helpers.js';

// Regressão visual: compara telas com capturas de referência aprovadas
// (tests/e2e/09-regressao-visual.spec.js-snapshots/). Cobre a "moldura" da marca
// em cada identidade: login, trilho, pastas, barra, leitura, Escrever e Configurações.
// O que muda sozinho (datas, contadores, linhas da lista) fica mascarado.
//
// Mudou o visual de propósito? Confira as diferenças no relatório
// (playwright-report) e aprove com:
//   npx playwright test tests/e2e/09-regressao-visual.spec.js --update-snapshots
// As referências dependem do sistema (sufixo -darwin, -win32, -linux): numa
// máquina nova, gere as dela com o mesmo comando antes de usar o teste.

test.describe.configure({ mode: 'serial', timeout: 480_000 });
test.use({ reducedMotion: 'reduce' });

const SHOT = { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide' };

async function setSkin(page, skin) {
  await page.goto('/?_task=settings&_action=edit-prefs&_section=general&_framed=1');
  await page.locator(`input[name="_skin"][value="${skin}"]`).check();
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST' && (r.request().postData() || '').includes('save-prefs')),
    page.evaluate(() => window.rcmail.command('save')),
  ]);
  // A troca de skin recarrega a página; só segue quando ela já voltou com a skin nova
  // (senão a recarga atropela a próxima navegação e a tela fica nas preferências).
  await page.waitForFunction((s) => window.rcmail && window.rcmail.env && window.rcmail.env.skin === s, skin, { timeout: 30_000 });
  await page.waitForLoadState('load');
}

const dynamicMail = (page) => [
  page.locator('#messagelist tbody'),
  page.locator('#mailboxlist .unreadcount'),
  page.locator('#layout-list .pagenav'),
  page.locator('#quotadisplay, .quota-widget'),
];

for (const scheme of ['light', 'dark']) {
  test(`login TRIADE (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/?_task=login');
    await expect(page.locator('#rcmloginuser')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`login-triade-${scheme}.png`, SHOT);
  });
}

test('telas internas por identidade', async ({ page }) => {
  await login(page, 'suporte');
  try {
    for (const skin of ['triade', 'triade_gobpb', 'triade_tern', 'triade_danaus']) {
      await setSkin(page, skin);
      for (const scheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto('/?_task=mail&_mbox=INBOX');
        await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect(page).toHaveScreenshot(`caixa-${skin}-${scheme}.png`, { ...SHOT, mask: dynamicMail(page) });

        // Leitura "Folha": a data relativa ("há 12 dias") muda sozinha.
        await page.locator('#messagelist tbody tr', { hasText: 'Manual do usuário atualizado' }).first().locator('td.subject').click();
        const f = page.frameLocator('#messagecontframe');
        await expect(f.locator('.triade-sheet .triade-qr')).toBeVisible();
        await expect(f.locator('.triade-att-prev').first()).toBeVisible();
        await page.mouse.move(5, 5);
        await expect(page).toHaveScreenshot(`leitura-${skin}-${scheme}.png`, {
          ...SHOT, mask: [...dynamicMail(page), f.locator('time.triade-when')],
        });
      }
      await page.emulateMedia({ colorScheme: 'light' });

      await page.goto('/?_task=mail&_action=compose');
      await expect(page.locator('#compose-subject')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`escrever-${skin}.png`, { ...SHOT, mask: [page.locator('#composebody')] });

      await page.goto('/?_task=settings&_action=preferences');
      await page.locator('#rcmrowtriade').click();
      await expect(page.frameLocator('#preferences-frame').locator('#rcmfd_triade_density')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`aparencia-${skin}.png`, SHOT);
    }
  } finally {
    await page.emulateMedia({ colorScheme: 'light' });
    await setSkin(page, 'triade');
  }
});
