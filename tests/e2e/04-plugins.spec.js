import { test, expect } from '@playwright/test';
import { login, shot } from './helpers.js';

// Plugins core usados em produção (password) devem renderizar herdando a skin.
// No laboratório o password NÃO altera senhas (driver stub) - valida-se só a UI.
test('plugin password renderiza sob a skin TRIADE', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/?_task=settings&_action=plugin.password');
  await expect(page.locator('#settings-menu a', { hasText: 'Senha' }).first()).toBeVisible();
  await expect(page.locator('input[name="_newpasswd"]')).toBeVisible();
  await expect(page.locator('input[name="_confpasswd"]')).toBeVisible();
  // botão principal herda a cor primária TRIADE
  const bg = await page.locator('.formbuttons button.mainaction, button.submit').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe('rgb(15, 47, 128)');
  expect(await page.locator('link[href*="styles.min.css"]').getAttribute('href')).toContain('skins/triade/');
  await shot(page, '09-plugin-password');
});
