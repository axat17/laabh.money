// Any store or restaurant gets an answer, even one we don't have by name.
const { launch, baseUrl, reporter, watch, seed, RAVI } = require('./lib.cjs');
const BASE = baseUrl(), { ok, finish } = reporter();
(async () => {
  const browser = await launch(), errors = [];
  await Promise.all([390, 1280].map(async width => {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' }); ctx.setDefaultTimeout(8000);
    await seed(ctx, { cardIds: RAVI });
    const page = await ctx.newPage(); watch(page, errors, BASE);
    const answer = page.locator('#ans-h'), box = page.getByRole('textbox', { name: 'Where are you shopping today?' });
    const home = async q => { await page.goto(`${BASE}#/`); await box.fill(q); };
    await home('ani ramen');
    await page.getByLabel('Matching stores').getByText('Ani Ramen House').click(); await answer.waitFor();
    ok(/Amex Gold/.test(await answer.innerText()), `${width}: Ani Ramen → a card (${await answer.innerText()})`);

    await home("nonna's hidden table");
    const any = page.getByTestId('any-place'); await any.waitFor();
    ok(await any.locator('ion-item').count() === 6, `${width}: unknown name asks what it is`);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/p${width}a.png` });
    await any.getByText('Restaurant, cafe or bar').click(); await answer.waitFor();
    ok(await page.getByText("For Nonna's Hidden Table", { exact: true }).isVisible(), `${width}: the answer uses the name typed`);
    ok(/as a restaurant/.test(await page.getByTestId('answer-kind').innerText()), `${width}: says how we counted it`);
    if (process.env.SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOT}/p${width}b.png` }); }

    await home('zzyx thai kitchen'); await page.getByRole('button', { name: 'Find my best card' }).click(); await answer.waitFor();
    ok(await page.getByText('For Zzyx Thai Kitchen', { exact: true }).isVisible(), `${width}: the big button works for an unknown restaurant`);
    await home('zzyxqv vrmm'); await page.getByRole('button', { name: 'Find my best card' }).click(); await any.waitFor();
    ok(await any.isVisible() && !(await answer.count()), `${width}: a name that says nothing asks, never guesses`);
    await ctx.close();
  }));
  ok(!errors.length, `no errors or outside requests ${errors.slice(0, 3).join(' | ')}`);
  await browser.close(); finish();
})().catch(e => { console.log('  FAIL', e); process.exit(1); });
