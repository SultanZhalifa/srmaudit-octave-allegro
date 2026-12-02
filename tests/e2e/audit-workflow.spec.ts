import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('a local auditor can assess an asset and download the PDF report', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Local browser storage')).toBeVisible();
  await page.getByRole('button', { name: 'Sign Up' }).click();
  await page.getByLabel('Full name').fill('Demo Auditor');
  await page.getByLabel('Email').fill('auditor@example.test');
  await page.getByLabel('Password', { exact: true }).fill('Local test password 2026');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Email').fill('auditor@example.test');
  await page.getByLabel('Password', { exact: true }).fill('Local test password 2026');
  await page.getByRole('button', { name: 'Sign In', exact: true }).last().click();

  await page.getByRole('button', { name: 'Asset Inventory' }).click();
  await page.getByRole('button', { name: 'Add Asset' }).click();
  await page.getByPlaceholder('e.g. Student Database').fill('Student Records');
  await page.getByPlaceholder('e.g. IT Department').fill('Registrar');
  await page.getByRole('button', { name: 'Save Asset' }).click();
  await expect(page.getByText('Student Records', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Threats & Vulnerabilities' }).click();
  await page.getByRole('button', { name: 'Student Records' }).click();
  await page.getByRole('checkbox', { name: /SQL Injection/ }).check();
  await page.getByRole('button', { name: 'Save Selection' }).click();

  await page.getByRole('button', { name: 'Risk Assessment' }).click();
  await page.getByRole('button', { name: 'Run Full Assessment' }).click();
  await expect(page.getByRole('heading', { name: 'Risk Register (1)' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Likelihood, 1 to 5' }).selectOption('3');
  await page.getByRole('combobox', { name: 'Impact, 1 to 5' }).selectOption('4');
  await expect(page.getByText('12 High', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Audit Reference' }).click();
  const question = page.getByRole('textbox', { name: 'Ask the assistant' });
  await question.fill('How should I test our backups?');
  await question.press('Enter');
  await expect(page.getByRole('log')).toContainText('Backup & Recovery');

  await page.getByRole('button', { name: 'Report Generator' }).click();
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(page.locator('#execSummary')).toHaveValue(/identified 1 risk/);
  const downloadReady = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Generate PDF Report' }).click();
  const download = await downloadReady;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);
  const path = await download.path();
  const pdf = await readFile(path);
  expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdf.toString('latin1')).toContain('Student Records');
});
