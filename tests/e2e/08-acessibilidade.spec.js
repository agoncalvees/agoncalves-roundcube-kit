import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { login } from './helpers.js';

// Acessibilidade automática (axe-core, WCAG 2.1 A/AA) nas telas principais, claro
// e escuro, na skin base e nas 3 identidades. Qualquer violação nova falha o teste.
//
// EXCEÇÕES: problemas do markup do Elastic/core que a skin não corrige sem editar
// o Elastic ou mudar comportamento (o Roundcube usa role="menuitem" para fechar
// menus e role="listbox/option" para navegar nas listas). Cada uma vale só para
// os elementos descritos; o mesmo problema em outro lugar continua falhando.
const UPSTREAM = [
  { rule: 'aria-required-parent', target: /menuitem|hidden-small|^#rcmrow/, why: 'Elastic: <li role="menuitem"> nas barras fora de menu; linhas role="option" do core dentro de <tbody>' },
  { rule: 'aria-required-children', target: /-table$/, why: 'core: <table role="listbox"> com <tbody>' },
  { rule: 'list', target: /^#toolbar(-list)?-menu$/, why: 'Elastic: <ul> da barra com <li role="menuitem">' },
  { rule: 'aria-command-name', target: /menuitem/, why: 'Elastic: item da barra cujo botão está oculto nesta largura (aparece no celular)' },
  { rule: 'aria-prohibited-attr', target: /^#layout-list$|^#flagicnrcmrow/, why: 'Elastic/core: aria-labelledby em <div> sem papel nas Configurações; aria-label no <span> da bandeira da lista' },
  { rule: 'meta-viewport', target: /viewport/, why: 'Elastic bloqueia zoom no celular (maximum-scale=1); será tratado na Fase 2 junto com a fonte dos campos' },
];

async function violations(page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const out = [];
  for (const v of result.violations) {
    for (const node of v.nodes) {
      const target = node.target.join(' ');
      if (UPSTREAM.some((u) => u.rule === v.id && u.target.test(target))) continue;
      out.push(`${v.id} (${v.impact}): ${target} - ${(node.failureSummary || '').split('\n').slice(1, 2).join(' ').trim()}`);
    }
  }
  return out;
}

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

async function openInbox(page) {
  await page.goto('/?_task=mail&_mbox=INBOX');
  await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
}

async function openMessage(page) {
  await openInbox(page);
  await page.locator('#messagelist tbody tr').first().click();
  await expect(page.frameLocator('#messagecontframe').locator('#messagebody')).toBeVisible();
}

test.describe.configure({ mode: 'serial', timeout: 180_000 });
// Sem animação: o axe mede cores no meio da entrada do login e erra o contraste.
test.use({ reducedMotion: 'reduce' });

for (const scheme of ['light', 'dark']) {
  test.describe(`Acessibilidade (axe) - TRIADE, ${scheme === 'light' ? 'claro' : 'escuro'}`, () => {
    test.use({ colorScheme: scheme });

    test('login', async ({ page }) => {
      await page.goto('/?_task=login');
      await expect(page.locator('#rcmloginuser')).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test('caixa de entrada, leitura, escrever, contatos e configurações', async ({ page }) => {
      await login(page, 'admin');
      const screens = {
        'caixa de entrada': () => openInbox(page),
        leitura: () => openMessage(page),
        escrever: async () => {
          await page.goto('/?_task=mail&_action=compose');
          await expect(page.locator('#compose-subject')).toBeVisible();
          await expect(page.locator('.recipient-input input').first()).toHaveAttribute('aria-label', /.+/);
        },
        contatos: async () => {
          await page.goto('/?_task=addressbook');
          await expect(page.locator('#contacts-table')).toBeAttached();
        },
        configurações: async () => {
          await page.goto('/?_task=settings&_action=preferences');
          await expect(page.locator('#sections-table')).toBeVisible();
        },
      };
      const found = {};
      for (const [name, open] of Object.entries(screens)) {
        await open();
        const v = await violations(page);
        if (v.length) found[name] = v;
      }
      expect(found).toEqual({});
    });
  });
}

test('Acessibilidade (axe) - identidades, claro e escuro', async ({ page }) => {
  await login(page, 'suporte');
  const found = {};
  try {
    for (const skin of ['triade_gobpb', 'triade_tern', 'triade_danaus']) {
      await setSkin(page, skin);
      for (const scheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: scheme });
        await openMessage(page);
        const v = await violations(page);
        if (v.length) found[`${skin} ${scheme}`] = v;
      }
    }
  } finally {
    await page.emulateMedia({ colorScheme: 'light' });
    await setSkin(page, 'triade');
  }
  expect(found).toEqual({});
});
