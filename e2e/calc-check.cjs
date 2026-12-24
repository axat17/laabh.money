// Calculators and the home-buying page, on a phone and a computer: every calculator opens, answers and never scrolls sideways.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:4173/';
let bad = 0; const ok = (c, m) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) bad++; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([[360, 780], [1280, 900]].map(async ([w, h]) => {
    const page = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    await page.goto(base + '#/calculators'); await page.getByRole('heading', { name: 'Calculators', level: 1 }).waitFor();
    const ids = await page.locator('a[href*="#/calculators/"]').evaluateAll(a => [...new Set(a.map(x => x.getAttribute('href')))]);
    ok(ids.length >= 38, `${w}px: ${ids.length} calculators listed`);
    await page.getByLabel('Find a calculator').fill('biweekly'); ok(await page.getByText('Pay my mortgage off early').isVisible(), `${w}px: search finds by other words`);
    const wrong = [];
    for (const id of ids) {
      await page.goto(base + id); const a = page.getByTestId('calc-answer'); await a.waitFor();
      const t = await a.innerText(); if (!t.trim() || /NaN|undefined/.test(await page.locator('main').innerText()) || !(await fits())) wrong.push(id);
    }
    ok(!wrong.length, `${w}px: every calculator answers and fits ${wrong.join(' ')}`);
    await page.goto(base + '#/calculators/tip'); await page.getByLabel('The bill').fill('100'); ok((await page.getByTestId('calc-answer').innerText()) === '$60.00', `${w}px: tip updates as you type`);
    await page.getByRole('button', { name: 'Start over' }).click(); ok((await page.getByLabel('The bill').inputValue()) === '64', `${w}px: start over`);
    await page.goto(base + '#/calculators/nope'); ok(await page.getByText('We don’t have that calculator').isVisible(), `${w}px: unknown calculator`);

    await page.goto(base + '#/buy-a-home'); await page.getByTestId('calc-answer').waitFor();
    const cash = async () => Number((await page.getByTestId('calc-answer').innerText()).replace(/\D/g, ''));
    const tx = await cash(); ok(tx > 40000 && tx < 100000, `${w}px: Texas cash needed ${tx}`);
    const st = page.getByRole('combobox', { name: 'State' }); await st.click(); await st.fill('New York'); await page.getByRole('option', { name: 'New York' }).click();
    await page.getByRole('combobox', { name: 'City or area' }).click(); const ny = await cash(); await page.getByRole('option', { name: 'New York City' }).click();
    ok(await cash() > ny, `${w}px: New York City costs more to close`);
    await page.getByRole('button', { name: /Checks and paperwork/ }).click(); const before = await cash();
    await page.getByLabel('Home inspection, amount').fill('1450'); ok(await cash() === before + 1000, `${w}px: a typed-in cost changes the total`);
    await page.getByRole('button', { name: /Could also come up/ }).click(); await page.getByRole('checkbox', { name: /own agent/ }).check(); ok(await cash() === before + 11000, `${w}px: a ticked cost is counted`);
    await page.getByRole('button', { name: /same home in every state/ }).click(); ok(await page.getByRole('table', { name: /every state/ }).locator('tbody tr').count() === 51, `${w}px: 51 states compared`);
    ok(await fits(), `${w}px: home page fits`);
    await page.reload(); ok(await cash() === before + 11000, `${w}px: remembers your numbers`);
    await page.goto(base + '#/loans?kind=car'); ok(await page.getByRole('radio', { name: 'Car', exact: true }).isChecked(), `${w}px: loan link opens the right kind`);
    ok(!errs.length, `${w}px: no errors ${errs.slice(0, 3).join(' | ')}`);
  }));
  await b.close(); process.exit(bad ? 1 : 0);
})();
