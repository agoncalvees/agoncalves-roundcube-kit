import { test, expect } from '@playwright/test';
import { login, shot, contrast, textContrast, ensureLimitesContacts, ensureLimitesIdentity } from './helpers.js';

// Regressões encontradas com a conta de pior caso (lab/seed/seed.py --limites):
// nomes longos, texto RTL, pastas em 5 níveis, 1.284 mensagens. Cada teste trava
// uma correção da skin; se falhar, a correção foi desfeita ou o Elastic mudou.

test.describe('Pior caso - desktop', () => {
  test('assunto em árabe cortado no fim, não no começo', async ({ page }) => {
    await login(page, 'limites');
    const row = page.locator('#messagelist tbody tr', { hasText: 'تقرير المبيعات' });
    await expect(row).toBeVisible();

    const m = await row.evaluate((tr) => {
      const a = tr.querySelector('span.subject > a');
      const span = a.querySelector('span');
      // Assunto bem maior que a coluna: o corte fica evidente em qualquer largura.
      span.textContent = `${span.textContent} ${span.textContent}`;
      const range = document.createRange();
      range.setStart(span.firstChild, 0);
      range.setEnd(span.firstChild, 5); // "تقرير", a primeira palavra
      const word = range.getBoundingClientRect();
      // Área visível: do ícone de status até o fim do span que corta o texto.
      const icon = tr.querySelector('span.msgicon').getBoundingClientRect();
      const sub = tr.querySelector('span.subject').getBoundingClientRect();
      const linkLeft = a.getBoundingClientRect().left;
      return {
        wordVisible: word.left >= icon.right - 1 && word.right <= sub.right + 1,
        wordAtRight: Math.abs(word.right - sub.right) <= 2,
        iconLeft: icon.right <= linkLeft + 1,
      };
    });
    expect(m.wordVisible, 'a primeira palavra fica dentro da área visível').toBe(true);
    expect(m.wordAtRight, 'o texto RTL começa na borda direita').toBe(true);
    expect(m.iconLeft, 'o ícone de status continua à esquerda').toBe(true);
    await shot(page, '05-pior-caso-lista');
  });

  test('nomes cortados mostram o nome completo ao passar o mouse', async ({ page }) => {
    await login(page, 'limites');
    // Pastas recolhidas ficam salvas na conta; abre todas para chegar ao nível 5.
    const collapsed = page.locator('#mailboxlist .treetoggle.collapsed:visible');
    while (await collapsed.count()) await collapsed.first().click();
    const deep = page.locator('#mailboxlist li[aria-level="5"] > a');
    await deep.hover();
    await expect(deep).toHaveAttribute('title', 'Pendências do jurídico');

    const short = page.locator('#mailboxlist a[rel="Uma"]');
    await short.hover();
    await expect(short).not.toHaveAttribute('title', /.+/); // cabe: sem dica

    const account = page.locator('#layout-sidebar .header-title');
    await account.hover();
    await expect(account).toHaveAttribute('title', 'aleksandra.wisniewska-kowalczyk@triade.test');
  });

  test('menu lateral sem rótulos cortados', async ({ page }) => {
    await login(page, 'limites');
    const cut = await page.$$eval('#taskmenu a:not(.hidden)', (els) => els
      .filter((a) => a.offsetParent && a.scrollWidth > a.clientWidth + 1)
      .map((a) => a.textContent.trim()));
    expect(cut).toEqual([]);
  });

  test('botão secundário ("Anexar um arquivo") com contraste AA', async ({ page }) => {
    await login(page, 'limites');
    await page.goto('/?_task=mail&_action=compose');
    const btn = page.locator('button.attach');
    await expect(btn).toBeVisible();
    const [bg, fg] = await btn.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]);
    expect(contrast(bg, fg)).toBeGreaterThanOrEqual(4.5);
  });
});

test.describe('Estados vazios ("Discreto")', () => {
  const note = (page) => page.locator('.triade-list-empty');
  const toasts = (page) => page.locator('#messagestack > div:visible');

  test('pasta vazia: uma linha no topo da lista, sem texto do Elastic nem aviso flutuante', async ({ page }) => {
    await login(page, 'limites');
    await page.locator('#mailboxlist a[rel="Vazia"]').click();
    await expect(note(page)).toHaveText('Nenhuma mensagem em Vazia.');
    await expect(page.locator('#messagelist ~ .listing-info')).toBeHidden();
    await expect(toasts(page)).toHaveCount(0);
    // A linha fica no topo da lista, não centralizada.
    const [noteTop, listTop] = await page.evaluate(() => [
      document.querySelector('.triade-list-empty').getBoundingClientRect().top,
      document.querySelector('#messagelist-content').getBoundingClientRect().top,
    ]);
    expect(noteTop - listTop).toBeLessThan(40);
  });

  test('busca sem resultado: diz o que foi buscado e onde, e limpa a pesquisa', async ({ page }) => {
    await login(page, 'limites');
    await page.locator('#mailsearchform').fill('xyzzy inexistente');
    await page.locator('#mailsearchform').press('Enter');
    await expect(note(page)).toContainText('Nenhum resultado para “xyzzy inexistente” em Caixa de entrada.');
    await expect(toasts(page)).toHaveCount(0);
    await page.locator('.triade-list-empty-reset').click();
    await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
    await expect(note(page)).toBeHidden();
    await expect(page.locator('#mailsearchform')).toHaveValue('');
  });

  test('painel de leitura vazio usa o símbolo da marca, não o logo do Roundcube', async ({ page }) => {
    await login(page, 'limites');
    await expect(page.locator('#messagecontframe')).toHaveAttribute('src', /skins\/triade\/watermark\.html/);
    const frame = page.frameLocator('#messagecontframe');
    await expect(frame.locator('#triade-mark')).toHaveAttribute('src', /skins\/triade\/images\/triade-simbolo-quadrado\.webp/);
    expect(await frame.locator('body').evaluate((b) => getComputedStyle(b).backgroundImage)).toBe('none');
  });
});

test.describe('Contatos - pior caso', () => {
  const note = (page) => page.locator('.triade-list-empty');
  const toasts = (page) => page.locator('#messagestack > div:visible');
  const box = (page) => page.locator('#searchform');

  test.beforeEach(async ({ page }) => {
    await login(page, 'limites');
    await ensureLimitesContacts(page);
  });

  test('grupo vazio: uma linha no topo, sem o texto centralizado do Elastic', async ({ page }) => {
    await page.locator('#directorylist a', { hasText: 'Grupo sem nenhum contato' }).click();
    await expect(note(page)).toHaveText('Nenhum contato em Grupo sem nenhum contato.');
    await expect(page.locator('#contacts-table ~ .listing-info')).toBeHidden();
    await expect(toasts(page)).toHaveCount(0);
  });

  test('busca: sem aviso flutuante; sem resultado diz o que foi buscado e limpa', async ({ page }) => {
    await box(page).fill('Aleksandra');
    await box(page).press('Enter');
    await expect(page.locator('#contacts-table tbody tr', { hasText: 'Aleksandra' })).toBeVisible();
    await page.waitForTimeout(500); // o aviso "N contatos encontrados." chegaria junto com a lista
    await expect(toasts(page)).toHaveCount(0);

    await box(page).fill('xyzzy inexistente');
    await box(page).press('Enter');
    await expect(note(page)).toContainText('Nenhum resultado para “xyzzy inexistente” em todos os catálogos.');
    await expect(toasts(page)).toHaveCount(0);
    await page.locator('.triade-list-empty-reset').click();
    await expect(page.locator('#contacts-table tbody tr').first()).toBeVisible();
    await expect(note(page)).toBeHidden();
    await expect(box(page)).toHaveValue('');
  });

  test('linhas cortadas (contato, identidade) mostram o nome completo', async ({ page }) => {
    await box(page).fill('Benachrichtigungs');
    await box(page).press('Enter');
    const contact = page.locator('#contacts-table td.name', { hasText: 'Benachrichtigungs' });
    await contact.hover();
    await expect(contact).toHaveAttribute('title', /^Benachrichtigungseinstellungen-.+-Produktivumgebung$/);

    await ensureLimitesIdentity(page);
    await page.goto('/?_task=settings&_action=identities');
    const identity = page.locator('#identities-table td.mail', { hasText: 'Diretoria Jurídica' });
    await identity.hover();
    await expect(identity).toHaveAttribute('title', /Compliance <aleksandra\.wisniewska-kowalczyk\.diretoria-juridica@triade\.test>$/);
  });
});

test.describe('Contraste AA (verde, vermelho, modo escuro)', () => {
  test('aviso verde, sinalizada selecionada e botão Excluir', async ({ page }) => {
    await login(page, 'limites');
    const flagged = page.locator('#messagelist tr.flagged').first();
    await flagged.click();
    await expect(flagged).toHaveClass(/selected/);
    expect(await textContrast(flagged.locator('span.subject a'))).toBeGreaterThanOrEqual(4.5);

    await page.evaluate(() => window.rcmail.display_message('Salvo com sucesso.', 'confirmation', 10000));
    expect(await textContrast(page.locator('#messagestack > div').first())).toBeGreaterThanOrEqual(4.5);

    const [bg, fg] = await page.evaluate(() => {
      const b = document.createElement('button');
      b.className = 'btn btn-danger';
      b.textContent = 'Excluir';
      document.body.appendChild(b);
      const cs = getComputedStyle(b);
      return [cs.backgroundColor, cs.color];
    });
    expect(contrast(bg, fg)).toBeGreaterThanOrEqual(4.5);
  });

  test('modo escuro: menu lateral, botão principal e sinalizada', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await login(page, 'limites');
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
    expect(await textContrast(page.locator('#taskmenu a.selected'))).toBeGreaterThanOrEqual(4.5);
    expect(await textContrast(page.locator('#messagelist tr.flagged span.subject a').first())).toBeGreaterThanOrEqual(4.5);
    await page.goto('/?_task=mail&_action=compose');
    expect(await textContrast(page.locator('.formbuttons button.btn-primary').first())).toBeGreaterThanOrEqual(4.5);
  });
});

for (const [name, viewport] of [['celular 390px', { width: 390, height: 844 }], ['celular 320px', { width: 320, height: 640 }], ['zoom 200%', { width: 720, height: 450 }]]) {
  test.describe(`Pior caso - ${name}`, () => {
    test.use({ viewport });

    test('botão flutuante não cobre a última mensagem e nada vaza para o lado', async ({ page }) => {
      await login(page, 'limites');
      await page.locator('#messagelist-content').evaluate((s) => { s.scrollTop = s.scrollHeight; });
      const m = await page.evaluate(() => {
        const fab = document.querySelector('#layout-list .floating-action-buttons').getBoundingClientRect();
        const last = [...document.querySelectorAll('#messagelist tbody tr')].pop().getBoundingClientRect();
        const de = document.documentElement;
        return { lastBottom: last.bottom, fabTop: fab.top, hOverflow: de.scrollWidth > de.clientWidth };
      });
      expect(m.lastBottom).toBeLessThanOrEqual(m.fabTop + 1);
      expect(m.hOverflow).toBe(false);
      if (viewport.width === 390) await shot(page, '05-pior-caso-celular');
    });

    test('ficha do contato não rola para o lado e as abas ficam inteiras', async ({ page }) => {
      await login(page, 'limites');
      await ensureLimitesContacts(page);
      await page.locator('#searchform').fill('Aleksandra');
      await page.locator('#searchform').press('Enter');
      await page.locator('#contacts-table tbody tr', { hasText: 'Aleksandra' }).click();
      const frame = page.frameLocator('#contact-frame');
      await expect(frame.locator('a.url')).toBeVisible();
      const m = await frame.locator('body').evaluate(() => ({
        hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        cutTabs: [...document.querySelectorAll('.nav-tabs .nav-link')].filter((a) => a.scrollWidth > a.clientWidth + 1).map((a) => a.textContent),
      }));
      expect(m.hOverflow).toBe(false);
      expect(m.cutTabs).toEqual([]);
    });
  });
}
