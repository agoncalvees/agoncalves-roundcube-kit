import fs from 'node:fs';
import path from 'node:path';
import { expect } from '@playwright/test';

const root = process.cwd(); // testes executados na raiz do projeto (scripts/test.ps1)

function envFile() {
  const file = path.join(root, '.env');
  const out = {};
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2];
    }
  }
  return out;
}
const env = { ...envFile(), ...process.env };

export const USERS = {
  admin: { email: 'admin@triade.test', password: env.LAB_PASS_ADMIN },
  comercial: { email: 'comercial@triade.test', password: env.LAB_PASS_COMERCIAL },
  suporte: { email: 'suporte@triade.test', password: env.LAB_PASS_SUPORTE },
  // Conta de pior caso (lab/seed/seed.py --limites)
  limites: { email: 'aleksandra.wisniewska-kowalczyk@triade.test', password: env.LAB_PASS_LIMITES },
};

export const SHOTS = path.join(root, 'docs', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
export const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

export async function login(page, who) {
  const u = USERS[who];
  await page.goto('/?_task=login');
  await page.locator('#rcmloginuser').fill(u.email);
  await page.locator('#rcmloginpwd').fill(u.password);
  await page.locator('#rcmloginsubmit').click();
  await expect(page.locator('#messagelist')).toBeVisible();
  await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
}

export async function logout(page) {
  await page.goto('/?_task=logout&_token=' + (await page.evaluate(() => window.rcmail?.env?.request_token || '')));
  await expect(page.locator('#rcmloginuser')).toBeVisible();
}

export async function cssVar(page, name) {
  return page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim().replace(/^["']|["']$/g, ''), name);
}

export async function openFolder(page, mbox) {
  await expect(page.locator('#messagelist')).toBeVisible();
  await page.locator(`#mailboxlist a[rel="${mbox}"]`).click();
  await expect.poll(() => page.evaluate(() => window.rcmail?.env?.mailbox)).toBe(mbox);
  await expect.poll(() => page.evaluate(() => !window.rcmail.busy)).toBe(true);
  await expect(page.locator('#messagelist tbody tr').first()).toBeVisible();
}

export async function search(page, text) {
  const input = page.locator('#mailsearchform');
  await input.fill(text);
  await input.press('Enter');
}

// Contraste WCAG entre duas cores "rgb(...)".
export function contrast(a, b) {
  const lum = (rgb) => {
    const [r, g, bl] = rgb.match(/[\d.]+/g).slice(0, 3).map((v) => {
      const c = Number(v) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Contraste do texto de um elemento com o primeiro fundo opaco atrás dele.
export async function textContrast(locator) {
  const [fg, bg] = await locator.evaluate((el) => {
    let bgc = 'rgb(255, 255, 255)';
    for (let e = el; e; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor;
      const a = c.match(/[\d.]+/g);
      if (a && (a.length === 3 || Number(a[3]) > 0.5)) { bgc = c; break; }
    }
    return [getComputedStyle(el).color, bgc];
  });
  return contrast(fg, bg);
}

// Contatos de pior caso (lab/seed/limites-contatos.vcf): importados pela própria
// interface na primeira vez, porque o catálogo fica no banco do Roundcube e não no IMAP.
export async function ensureLimitesContacts(page) {
  await page.goto('/?_task=addressbook');
  // A lista vazia esconde #contacts-table (estado vazio da skin) e no celular a lista de
  // grupos fica oculta: espera o catálogo carregar pelo próprio Roundcube.
  const loaded = () => page.waitForFunction(() => window.rcmail && window.rcmail.env.task === 'addressbook' && !window.rcmail.busy && window.rcmail.env.contactgroups !== undefined);
  await loaded();
  const groupNames = () => page.evaluate(() => Object.values(window.rcmail.env.contactgroups || {}).map((g) => g.name));
  // Catálogo pronto = linhas de contato carregadas (a busca digitada antes disso se perde).
  const listReady = () => expect(page.locator('#contacts-table tbody tr').first()).toBeVisible();
  let names = await groupNames();
  if (names.includes('Grupo sem nenhum contato') && names.includes('Diretoria')) return listReady();

  // 1) Contatos e grupos do .vcf (o grupo "Diretoria" marca que a importação já foi feita).
  if (!names.includes('Diretoria')) {
    await page.goto('/?_task=addressbook&_action=import&_framed=1&_target=0');
    await page.locator('#rcmImportForm input[type=file]').setInputFiles(path.join(root, 'lab', 'seed', 'limites-contatos.vcf'));
    const groups = page.locator('#rcmImportForm select[name="_groups"]');
    if (await groups.count()) await groups.selectOption('1');
    await Promise.all([page.waitForNavigation(), page.evaluate(() => document.getElementById('rcmImportForm').submit())]);
    await page.goto('/?_task=addressbook');
    await loaded();
    names = await groupNames();
  }

  // 2) Grupo vazio: um .vcf não cria grupo sem membros, então ele é criado pelo
  // mesmo comando do Roundcube que o botão "Adicionar grupo" usa.
  if (!names.includes('Grupo sem nenhum contato')) {
    await page.evaluate(() => window.rcmail.http_post('group-create',
      { _source: window.rcmail.env.source || '0', _name: 'Grupo sem nenhum contato' }, window.rcmail.set_busy(true, 'loading')));
    await expect(page.locator('#directorylist a', { hasText: 'Grupo sem nenhum contato' })).toBeAttached();
    await page.goto('/?_task=addressbook');
    await loaded();
  }
  await listReady();
}

// Identidade extra de pior caso (nome e e-mail longos), criada pelo formulário de
// identidades do Roundcube quando ainda não existe.
export async function ensureLimitesIdentity(page) {
  const email = 'aleksandra.wisniewska-kowalczyk.diretoria-juridica@triade.test';
  await page.goto('/?_task=settings&_action=identities');
  await expect(page.locator('#identities-table tbody tr').first()).toBeAttached();
  if (await page.locator('#identities-table td.mail', { hasText: email }).count()) return;
  await page.goto('/?_task=settings&_action=add-identity&_framed=1');
  await page.locator('input[name="_name"]').fill('Aleksandra Wiśniewska-Kowalczyk — Diretoria Jurídica, Contratos, Aditivos e Compliance');
  await page.locator('input[name="_email"]').fill(email);
  await Promise.all([page.waitForNavigation(), page.evaluate(() => window.rcmail.command('save'))]);
}
