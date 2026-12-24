// Debt & loans smoke test. Usage: node e2e/debt-check.cjs http://localhost:PORT/   (not part of the shared runner's port; run it on your own server)
const { launch, baseUrl, reporter, watch, seed } = require('./lib.cjs');
(async () => {
  const base = baseUrl(), { ok, finish } = reporter(), errors = [];
  const b = await launch();
  for (const w of [320, 390, 1280]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 } });
    await seed(ctx, { cardIds: ['amex-gold'] });
    const page = await ctx.newPage(); watch(page, errors, base);
    await page.goto(base + '#/debts');
    await page.getByRole('button', { name: 'Add what you owe' }).click();
    const dlg = page.locator('ion-modal');
    await dlg.getByLabel('Name', { exact: true }).fill('Visa');
    await dlg.getByLabel('How much you owe').fill('3000');
    await dlg.getByLabel('Yearly interest rate').fill('22');
    await dlg.getByLabel('Smallest monthly payment').fill('90');
    await dlg.getByRole('button', { name: 'Add', exact: true }).click();
    ok(await page.getByText('You owe', { exact: true }).isVisible(), `${w}px: totals show after adding`);
    ok(await page.evaluate(() => JSON.stringify(localStorage).includes('Visa')), `${w}px: debt stored on the device`);
    await page.goto(base + '#/payoff'); await page.getByText('You could be debt-free in').waitFor();
    ok(!(await page.evaluate(() => (m => innerWidth + Math.max(0, m.scrollWidth - m.clientWidth))(document.querySelector('#main')) > innerWidth + 1)), `${w}px: payoff has no sideways scroll`);
    await page.goto(base + '#/loans'); await page.getByText('Your payment').first().waitFor();
    ok(await page.getByText('$2,026.22').first().isVisible(), `${w}px: loan payment shown`);
    await page.goto(base + '#/learn/apr-vs-interest-rate');
    await page.getByText('This is general information, not financial advice.').waitFor({ timeout: 5000 }).catch(() => {});
    ok(await page.getByText('This is general information, not financial advice.').isVisible(), `${w}px: learn topic`);
    await ctx.close();
  }
  ok(errors.length === 0, 'no console errors or outside requests ' + errors.join(' | '));
  await b.close(); finish();
})();
