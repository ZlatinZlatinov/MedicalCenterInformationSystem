import { expect, findViolations, PAGES, test } from './app.js';

for (const [role, path, heading] of PAGES) {
    test.describe(`${path} as ${role}`, () => {
        test.beforeEach(async ({ page, signIn }) => {
            if (role !== 'guest') {
                await signIn(role);
            }

            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
        });

        test(`AC-26 ${path} as ${role} has one h1, its own title and no axe violations`, async ({ page }) => {
            await page.waitForLoadState('networkidle');
            await expect(page).toHaveTitle(path === '/' ? 'MediCare' : /.+ \| MediCare/);
            await expect(page.locator('h1')).toHaveCount(1);

            expect(await findViolations(page)).toEqual([]);
        });

        // Two tests with the assertions of one, so a colour decision does not hide other problems
        test(`AC-26 ${path} as ${role} has no axe contrast violations`, async ({ page }) => {
            await page.waitForLoadState('networkidle');
            expect(await findViolations(page, true)).toEqual([]);
        });

        test(`${path} as ${role} has touch targets of at least 44px on a phone`, async ({ page }) => {
            await page.setViewportSize({ width: 380, height: 800 });
            await page.waitForLoadState('networkidle');
            // Links inside a sentence are exempt, as in WCAG 2.5.8; a checkbox is as large as its label
            const small = await page.evaluate(() => [...document.querySelectorAll('a, button, input, select, textarea')]
                .filter((e) => !e.matches('.skip-link, [type="checkbox"], p a:not(.form-redirect, .blue-redirect)'))
                .map((e) => ({ name: e.textContent || e.id, size: e.getBoundingClientRect() }))
                .filter(({ size }) => size.width > 0 && (size.height < 43.5 || size.width < 43.5))
                .map(({ name, size }) => `${name} ${Math.round(size.width)}x${Math.round(size.height)}`));
            expect(small).toEqual([]);
        });

        for (const width of [320, 380, 768, 1280]) {
            test(`AC-23 ${path} as ${role} has no horizontal scrollbar at ${width}px`, async ({ page }) => {
                await page.setViewportSize({ width, height: 800 });
                const overflow = await page.evaluate(() =>
                    document.documentElement.scrollWidth - document.documentElement.clientWidth);
                expect(overflow).toBe(0);
            });
        }

        test(`AC-23 ${path} as ${role} has no horizontal scrollbar at 320px with wide text spacing`, async ({ page }) => {
            await page.setViewportSize({ width: 320, height: 800 });
            // The values of WCAG 1.4.12
            await page.addStyleTag({
                content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }'
            });
            const overflow = await page.evaluate(() =>
                document.documentElement.scrollWidth - document.documentElement.clientWidth);
            expect(overflow).toBe(0);
        });
    });
}
