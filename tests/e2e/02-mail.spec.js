import { test, expect } from '@playwright/test';
import { login, logout, openFolder, search, shot } from './helpers.js';

const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const SUBJECT = `Teste E2E ${stamp} - envio local`;

test.describe.configure({ mode: 'serial' });

test.describe('Funcionalidades de e-mail (Roundcube real + GreenMail)', () => {
  test('caixa de entrada com mensagens fictícias, lidas e não lidas', async ({ page }) => {
    await login(page, 'admin');
    const rows = page.locator('#messagelist tbody tr');
    expect(await rows.count()).toBeGreaterThanOrEqual(15);
    expect(await page.locator('#messagelist tbody tr.unread').count()).toBeGreaterThan(0);
    expect(await page.locator('#messagelist tbody tr:not(.unread)').count()).toBeGreaterThan(0);
    expect(await page.locator('#messagelist tbody tr.flagged').count()).toBeGreaterThan(0);

    // Pastas especiais e personalizadas
    for (const mbox of ['INBOX', 'Drafts', 'Sent', 'Junk', 'Trash', 'Projetos']) {
      await expect(page.locator(`#mailboxlist a[rel="${mbox}"]`)).toBeVisible();
    }
  });

  test('leitura de mensagem com anexo', async ({ page }) => {
    await login(page, 'admin');
    await page.locator('#messagelist tbody tr', { hasText: 'Ata da reunião de planejamento' }).click();
    const frame = page.frameLocator('#messagecontframe');
    await expect(frame.locator('#message-header .subject')).toContainText('Ata da reunião de planejamento');
    await expect(frame.locator('#attachment-list')).toContainText('ata-planejamento.pdf');
    await expect(frame.locator('#messagebody')).toContainText('ata da reunião');
    await shot(page, '03-leitura-com-anexo');
  });

  test('conversa com respostas (Re:) presente na caixa', async ({ page }) => {
    await login(page, 'comercial');
    // Pesquisa: os testes de ações rápidas e resposta rápida criam mensagens nesta
    // caixa e empurram as semeadas para as páginas seguintes.
    await search(page, 'Proposta comercial');
    await expect(page.locator('#messagelist tbody tr', { hasText: 'Re: Proposta comercial - Cliente Alfa' }).first()).toBeVisible();
    await openFolder(page, 'Sent');
    await search(page, 'Proposta comercial');
    await expect(page.locator('#messagelist tbody tr', { hasText: 'Re: Proposta comercial - Cliente Alfa' }).first()).toBeVisible();
  });

  test('pesquisa', async ({ page }) => {
    await login(page, 'admin');
    await search(page, 'Backup');
    await expect(page.locator('#messagelist tbody tr', { hasText: 'Backup semanal concluído' })).toBeVisible();
    await expect.poll(() => page.locator('#messagelist tbody tr').count()).toBeLessThan(5);
    await shot(page, '04-pesquisa');
  });

  test('pastas de rascunhos, spam e lixeira populadas', async ({ page }) => {
    await login(page, 'suporte');
    for (const [mbox, text] of [['Drafts', 'Rascunho'], ['Junk', 'prêmio'], ['Trash', 'Reunião cancelada']]) {
      await openFolder(page, mbox);
      await expect(page.locator('#messagelist tbody tr', { hasText: text }).first()).toBeVisible();
    }
  });

  test('composição e envio (admin -> comercial)', async ({ page }) => {
    await login(page, 'admin');
    await page.goto('/?_task=mail&_action=compose');
    await expect(page.locator('#compose-subject')).toBeVisible();
    await page.locator('.recipient-input input').first().fill('comercial@triade.test');
    await page.locator('#compose-subject').fill(SUBJECT);
    await page.locator('#composebody').fill('Mensagem enviada pelo teste automatizado do laboratório TRIADE.\n\nAtenciosamente,\nAdmin');
    await shot(page, '05-composicao');
    await page.locator('.formbuttons button.send, button.send').first().click();
    await expect(page.locator('#messagestack')).toContainText(/enviada/i);
    await page.waitForURL((u) => !u.search.includes('_action=compose'));

    await openFolder(page, 'Sent');
    await expect(page.locator('#messagelist tbody tr', { hasText: SUBJECT })).toBeVisible();
  });

  test('recebimento local (comercial)', async ({ page }) => {
    await login(page, 'comercial');
    const row = page.locator('#messagelist tbody tr', { hasText: SUBJECT });
    await expect(row).toBeVisible();
    await expect(row).toHaveClass(/unread/);
    await row.click();
    await expect(page.frameLocator('#messagecontframe').locator('#messagebody')).toContainText('teste automatizado');
    await shot(page, '06-recebimento');
    await logout(page);
  });

  test('gerenciamento de pastas (criar e excluir)', async ({ page }) => {
    const folder = `Teste E2E ${stamp}`;
    await login(page, 'suporte');
    await page.goto('/?_task=settings&_action=folders');
    await page.locator('a.create').first().click();
    const prefs = page.frameLocator('#preferences-frame');
    await prefs.locator('input[name="_name"]').fill(folder);
    await page.evaluate(() => document.querySelector('#preferences-frame').contentWindow.rcmail.command('save'));
    const item = page.locator('#subscription-table li', { hasText: folder });
    await expect(item).toBeVisible();
    await shot(page, '07-pastas');

    // Exclusão via API do cliente Roundcube (mesmo comando do botão "Excluir")
    page.once('dialog', (d) => d.accept());
    await item.click();
    await page.evaluate((f) => window.rcmail.delete_folder(f), folder);
    const confirm = page.locator('.ui-dialog button.mainaction, .ui-dialog button.delete').first();
    if (await confirm.isVisible().catch(() => false)) await confirm.click();
    await expect(item).toHaveCount(0);
  });
});
