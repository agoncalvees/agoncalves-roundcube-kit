import { test, expect } from '@playwright/test';
import { login, openFolder, contrast, shot } from './helpers.js';

// Ações rápidas na linha (js/triade.js + plugin triade): arquivar, lida/não lida,
// sinalizar e excluir agem só na linha do botão, sem mudar a seleção nem abrir a
// mensagem. Cada teste cria a própria mensagem (comercial -> comercial) para não
// mexer nas mensagens semeadas que os outros testes usam.

test.describe.configure({ mode: 'serial', timeout: 120_000 });

const stamp = Date.now();

async function sendToSelf(page, subject) {
  await page.goto('/?_task=mail&_action=compose');
  await page.locator('.recipient-input input').first().fill('comercial@triade.test');
  await page.locator('#compose-subject').fill(subject);
  await page.locator('#composebody').fill('Mensagem criada pelo teste de ações rápidas.');
  await page.locator('.formbuttons button.send, button.send').first().click();
  await expect(page.locator('#messagestack')).toContainText(/enviada/i);
  await page.waitForURL((u) => !u.search.includes('_action=compose'));
  await page.goto('/?_task=mail&_mbox=INBOX');
  const row = page.locator('#messagelist tbody tr', { hasText: subject });
  await expect(row).toBeVisible();
  return row;
}

const actions = (row) => row.locator('.triade-row-actions');
const button = (row, name) => row.locator(`.triade-ra-${name}`);
const nothingOpened = (page) => page.evaluate(() => ({
  selected: window.rcmail.message_list.get_selection().length,
  preview: document.querySelector('#messagecontframe').getAttribute('src') || '',
}));

test.describe('Ações rápidas na linha - desktop', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'comercial');
  });

  test('aparecem só na linha sob o mouse, com rótulos', async ({ page }) => {
    const rows = page.locator('#messagelist tbody tr');
    await rows.nth(1).hover();
    await expect(actions(rows.nth(1))).toBeVisible();
    await expect(actions(rows.nth(0))).toBeHidden();
    await expect(actions(rows.nth(2))).toBeHidden();
    const labels = await actions(rows.nth(1)).locator('button:visible').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')));
    expect(labels).toEqual(['Arquivar', expect.stringMatching(/^Marcar como (não )?lida$/), expect.stringMatching(/^(Sinalizar|Remover sinalização)$/), 'Excluir']);
    // A bandeira de contorno do Elastic não aparece duplicada ao lado do botão.
    const elasticFlag = await rows.nth(1).locator('td.flags span.unflagged').evaluate((s) => getComputedStyle(s, '::before').visibility).catch(() => 'hidden');
    if (!(await rows.nth(1).getAttribute('class')).includes('flagged')) expect(elasticFlag).toBe('hidden');
    await shot(page, '07-acoes-rapidas');
  });

  test('lida/não lida e sinalizar: só a linha, sem selecionar nem abrir', async ({ page }) => {
    const row = await sendToSelf(page, `Ações rápidas lida ${stamp}`);
    await expect(row).toHaveClass(/unread/);
    const before = await nothingOpened(page);

    await row.hover();
    await expect(button(row, 'read')).toHaveAttribute('aria-label', 'Marcar como lida');
    await button(row, 'read').click();
    await expect(row).not.toHaveClass(/unread/);
    await expect(button(row, 'read')).toHaveAttribute('aria-label', 'Marcar como não lida');
    await button(row, 'read').click();
    await expect(row).toHaveClass(/unread/);

    await button(row, 'flag').click();
    await expect(row).toHaveClass(/flagged/);
    await expect(button(row, 'flag')).toHaveAttribute('aria-label', 'Remover sinalização');
    await button(row, 'flag').click();
    await expect(row).not.toHaveClass(/flagged/);

    expect(await nothingOpened(page)).toEqual(before);

    // O estado foi salvo no servidor: continua depois de recarregar.
    await button(row, 'read').click();
    await expect(row).not.toHaveClass(/unread/);
    await page.reload();
    await expect(page.locator('#messagelist tbody tr', { hasText: `Ações rápidas lida ${stamp}` })).not.toHaveClass(/unread/);
  });

  test('arquivar e excluir tiram só aquela linha e mantêm a seleção', async ({ page }) => {
    const archived = `Ações rápidas arquivar ${stamp}`;
    const deleted = `Ações rápidas excluir ${stamp}`;
    await sendToSelf(page, archived);
    await sendToSelf(page, deleted);

    // Outra mensagem selecionada continua selecionada depois da ação.
    const other = page.locator('#messagelist tbody tr').nth(3);
    await other.click();
    await expect(other).toHaveClass(/selected/);

    const a = page.locator('#messagelist tbody tr', { hasText: archived });
    await a.hover();
    await button(a, 'archive').click();
    await expect(a).toBeHidden(); // o Roundcube esconde a linha removida
    await expect(other).toHaveClass(/selected/);

    const d = page.locator('#messagelist tbody tr', { hasText: deleted });
    await d.hover();
    await button(d, 'delete').click();
    await expect(d).toBeHidden();
    await expect(other).toHaveClass(/selected/);

    // No primeiro arquivamento a pasta é criada; a lista de pastas só a mostra
    // depois de recarregar (igual ao botão "Arquivar" do Roundcube).
    await page.goto('/?_task=mail');
    await openFolder(page, 'Archive');
    await expect(page.locator('#messagelist tbody tr', { hasText: archived })).toBeVisible();
    await openFolder(page, 'Trash');
    await expect(page.locator('#messagelist tbody tr', { hasText: deleted })).toBeVisible();

    // Na pasta de arquivo não há "Arquivar".
    await openFolder(page, 'Archive');
    const inArchive = page.locator('#messagelist tbody tr', { hasText: archived });
    await inArchive.hover();
    await expect(button(inArchive, 'archive')).toBeHidden();
    await expect(button(inArchive, 'delete')).toBeVisible();
  });

  test('teclado: Tab entra nos botões da linha em foco, Enter age, Esc volta', async ({ page }) => {
    const row = await sendToSelf(page, `Ações rápidas teclado ${stamp}`);
    await page.locator('#messagelist').focus();
    // Leva o foco da lista até a linha da mensagem nova (primeira da lista).
    await page.keyboard.press('Home');
    await expect(row).toHaveClass(/focused/);
    await expect(actions(row)).toBeVisible();
    const before = await nothingOpened(page);

    await page.keyboard.press('Tab');
    await expect(button(row, 'archive')).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(button(row, 'flag')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(row).toHaveClass(/flagged/);
    await page.keyboard.press('Space');
    await expect(row).not.toHaveClass(/flagged/);
    await page.keyboard.press('Escape');
    // Foco de volta na lista (o Roundcube o põe na célula da linha em foco).
    await expect.poll(() => page.evaluate(() => {
      const a = document.activeElement;
      return !!a.closest('#messagelist') && !a.closest('.triade-row-actions');
    })).toBe(true);
    // Ainda navegando pelo teclado: a linha em foco continua mostrando os botões.
    await expect(row).not.toHaveClass(/triade-ra-armed/);
    expect(await nothingOpened(page)).toEqual(before); // Enter no botão não abriu nem selecionou nada
  });

  test('ícones com contraste ≥3:1 (claro e escuro)', async ({ page }) => {
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/?_task=mail');
      const row = page.locator('#messagelist tbody tr').nth(1);
      await row.hover();
      const [bg, fg] = await button(row, 'delete').evaluate((b) => {
        const box = b.closest('.triade-row-actions');
        const probe = document.createElement('div');
        probe.style.background = getComputedStyle(box).getPropertyValue('--triade-ra-bg');
        document.body.appendChild(probe);
        const out = [getComputedStyle(probe).backgroundColor, getComputedStyle(b).color];
        probe.remove();
        return out;
      });
      expect(contrast(bg, fg), scheme).toBeGreaterThanOrEqual(3);
    }
  });
});

test.describe('Ações rápidas na linha - desligar e celular', () => {
  test('o usuário desliga em Preferências > Aparência', async ({ page }) => {
    await login(page, 'comercial');
    const save = async (on) => {
      await page.goto('/?_task=settings&_action=edit-prefs&_section=triade&_framed=1');
      await page.locator('#rcmfd_triade_row_actions').setChecked(on, { force: true }); // o interruptor do Elastic cobre o input
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === 'POST' && (r.request().postData() || '').includes('save-prefs')),
        page.evaluate(() => window.rcmail.command('save')),
      ]);
      // Depois de salvar o Roundcube recarrega a página; espera antes de navegar.
      await page.waitForTimeout(1500);
      await page.waitForLoadState('load');
    };
    try {
      await save(false);
      await page.goto('/?_task=mail');
      await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
      expect(await page.evaluate(() => window.rcmail.env.triade.row_actions)).toBe(false);
      await expect(page.locator('.triade-row-actions')).toHaveCount(0);
    } finally {
      await save(true);
    }
    await page.goto('/?_task=mail');
    await expect(page.locator('#messagelist tbody tr .triade-row-actions').first()).toBeAttached();
  });

  test.describe('celular 390px', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('não aparecem no toque', async ({ page }) => {
      await login(page, 'comercial');
      const shown = await page.locator('.triade-row-actions').evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== 'none').length);
      expect(shown).toBe(0);
    });
  });
});
