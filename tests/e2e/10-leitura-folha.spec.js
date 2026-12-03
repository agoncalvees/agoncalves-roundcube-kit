import { test, expect } from '@playwright/test';
import { login, openFolder, shot } from './helpers.js';

// Leitura "Folha" (templates/message.html, js/triade.js, plugin triade):
// cartão com cabeçalho resumido, menu "Mais opções", anexos em miniatura e
// resposta rápida. A resposta rápida usa mensagens criadas pelo próprio teste
// (comercial -> comercial) para não mexer nas mensagens semeadas.

test.describe.configure({ mode: 'serial', timeout: 150_000 });

const stamp = Date.now();
const frame = (page) => page.frameLocator('#messagecontframe');

async function openMessage(page, subject) {
  await page.goto('/?_task=mail&_mbox=INBOX');
  await page.locator('#messagelist tbody tr', { hasText: subject }).first().locator('td.subject').click();
  await expect(frame(page).locator('.triade-sheet #messagebody')).toBeVisible();
}

async function sendToSelf(page, subject) {
  await page.goto('/?_task=mail&_action=compose');
  await page.locator('.recipient-input input').first().fill('comercial@triade.test');
  await page.locator('#compose-subject').fill(subject);
  await page.locator('#composebody').fill('Mensagem criada pelo teste da resposta rápida.');
  await page.locator('.formbuttons button.send, button.send').first().click();
  await expect(page.locator('#messagestack')).toContainText(/enviada/i);
  await page.waitForURL((u) => !u.search.includes('_action=compose'));
}

test.describe('Leitura Folha - cabeçalho e anexos', () => {
  test('cartão, avatar, data, destinatários e menu', async ({ page }) => {
    await login(page, 'admin');
    await openMessage(page, 'Relatório mensal');
    const f = frame(page);

    await expect(f.locator('.triade-avatar')).toHaveText('CR');
    await expect(f.locator('.triade-from')).toContainText('Carlos Eduardo Rocha');
    await expect(f.locator('.triade-from-addr')).toHaveText('carlos.rocha@zeta-industria.example');
    await expect(f.locator('.triade-to')).toContainText('para você');
    await expect(f.locator('time.triade-when')).toHaveAttribute('title', /2026/);
    // O resumo antigo ("De X em data") e os links soltos ficam ocultos.
    await expect(f.locator('#message-header .header-summary')).toBeHidden();
    await expect(f.locator('#message-header .header-links a.headers-all')).toBeHidden();

    // "detalhes" abre a tabela de cabeçalhos do Elastic e volta.
    await f.locator('.triade-recips-toggle').click();
    await expect(f.locator('#message-header .header-headers')).toBeVisible();
    await expect(f.locator('.triade-recips-toggle')).toHaveText('ocultar');
    await f.locator('.triade-recips-toggle').click();
    await expect(f.locator('#message-header .header-headers')).toBeHidden();

    // Menu "Mais opções" com as ações que saíram do cabeçalho.
    await f.locator('a.triade-msg-more').click();
    const menu = f.locator('#triade-message-menu');
    await expect(menu).toBeVisible();
    await expect(menu.locator('a')).toContainText(['Detalhes do envio', 'Cabeçalhos completos', 'Abrir em nova janela', 'Imprimir a mensagem']);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });

  test('anexos em miniatura com Ver e Baixar', async ({ page }) => {
    await login(page, 'admin');
    await openMessage(page, 'Logotipo para assinatura');
    const f = frame(page);
    await expect(f.locator('.triade-att-head')).toHaveText('1 anexo');
    const tile = f.locator('li.triade-att').first();
    await expect(tile.locator('.triade-att-prev img')).toHaveJSProperty('complete', true);
    expect(await tile.locator('.triade-att-prev img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
    await expect(tile.locator('.attachment-size')).toHaveText(/^\d/); // sem "(~ )"
    await expect(f.locator('p.image-attachment')).toBeHidden(); // sem prévia repetida
    await tile.hover();
    await expect(tile.locator('.triade-att-view')).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), tile.locator('.triade-att-dl').click()]);
    expect(download.suggestedFilename()).toMatch(/\.png$/);
    await shot(page, '10-leitura-folha');
  });
});

test.describe('Leitura Folha - resposta rápida', () => {
  test('desfazer, enviar com Ctrl+Enter e marcar como respondida', async ({ page }) => {
    const subject = `Resposta rápida ${stamp}`;
    await login(page, 'comercial');
    await sendToSelf(page, subject);
    await openMessage(page, subject);
    const f = frame(page);
    const qr = f.locator('.triade-qr');

    await qr.locator('.triade-qr-open').click();
    const ta = qr.locator('textarea');
    await expect(ta).toBeFocused();
    // Vazio não envia.
    await qr.locator('.triade-qr-send').click();
    await expect(qr.locator('.triade-qr-status')).toContainText('Escreva a resposta');

    await ta.fill('Recebido, obrigado.');
    await ta.press('Control+Enter');
    await expect(qr).toHaveAttribute('data-state', 'pending');
    await qr.locator('.triade-qr-undo').click();
    await expect(qr).toHaveAttribute('data-state', 'open');
    await expect(ta).toHaveValue('Recebido, obrigado.');

    await ta.press('Control+Enter');
    await expect(qr).toHaveAttribute('data-state', 'sent', { timeout: 20_000 });
    await expect(qr.locator('.triade-qr-status')).toContainText('Resposta enviada');
    // A linha da lista ganha o ícone de respondida.
    await expect(page.locator('#messagelist tbody tr', { hasText: subject }).first().locator('span.msgicon')).toHaveClass(/replied/);

    // A resposta chega (de si para si) e fica em Enviados, com assunto "Re:".
    await openFolder(page, 'Sent');
    await expect(page.locator('#messagelist tbody tr', { hasText: `Re: ${subject}` })).toBeVisible();
    await page.locator('#messagelist tbody tr', { hasText: `Re: ${subject}` }).first().locator('td.subject').click();
    await expect(frame(page).locator('#messagebody')).toContainText('Recebido, obrigado.');
    await expect(frame(page).locator('#messagebody')).toContainText('Mensagem criada pelo teste');
  });

  test('rascunho sobrevive à troca de mensagem e vai para o editor completo', async ({ page }) => {
    const subject = `Resposta rápida editor ${stamp}`;
    await login(page, 'comercial');
    await sendToSelf(page, subject);
    await openMessage(page, subject);
    let f = frame(page);
    await f.locator('.triade-qr-open').click();
    await f.locator('.triade-qr textarea').fill('Texto que vai para o editor.');

    // Abre outra mensagem e volta: o texto continua.
    await page.locator('#messagelist tbody tr').nth(3).locator('td.subject').click();
    await expect(frame(page).locator('.triade-sheet')).toBeVisible();
    await openMessage(page, subject);
    f = frame(page);
    await expect(f.locator('.triade-qr textarea')).toHaveValue('Texto que vai para o editor.');

    await f.locator('.triade-qr-full').click();
    await page.waitForURL(/_action=compose/);
    await expect(page.locator('#composebody')).toHaveValue(/Texto que vai para o editor\./);
  });
});

test.describe('Leitura Folha - celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('cartão ocupa a largura e nada transborda', async ({ page }) => {
    await login(page, 'admin');
    await page.locator('#messagelist tbody tr', { hasText: 'Relatório mensal' }).first().locator('td.subject').click();
    const f = frame(page);
    await expect(f.locator('.triade-sheet')).toBeVisible();
    const m = await f.locator('body').evaluate(() => ({
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      radius: getComputedStyle(document.querySelector('.triade-sheet')).borderTopLeftRadius,
      font: getComputedStyle(document.querySelector('.triade-qr-open')).fontSize,
    }));
    expect(m.over).toBeLessThanOrEqual(0);
    expect(m.radius).toBe('0px');
    await f.locator('.triade-qr-open').click();
    expect(await f.locator('.triade-qr textarea').evaluate((t) => parseFloat(getComputedStyle(t).fontSize))).toBeGreaterThanOrEqual(16);
  });
});
