import { expect, makeToken, test } from './app.js';

const MOBILE = { width: 380, height: 800 };

test.describe('mobile menu', () => {
    test.use({ viewport: MOBILE });

    test('AC-24 the Menu button opens the menu, and Esc closes it and returns the focus', async ({ page }) => {
        await page.goto('/');
        const button = page.getByRole('button', { name: 'Menu' });
        const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Find a Doctor' });

        await expect(link).toBeHidden();
        await expect(button).toHaveAttribute('aria-expanded', 'false');
        await button.focus();
        await page.keyboard.press('Enter');
        await expect(button).toHaveAttribute('aria-expanded', 'true');
        await expect(link).toBeVisible();

        await page.keyboard.press('Tab');
        await page.keyboard.press('Escape');
        await expect(link).toBeHidden();
        await expect(button).toBeFocused();
    });

    test('AC-24 a closed menu cannot take the focus', async ({ page }) => {
        await page.goto('/about');
        await page.getByRole('button', { name: 'Menu' }).focus();
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => Boolean(document.activeElement.closest('#site-menu')))).toBe(false);
    });

    test('AC-24 choosing a link or clicking outside closes the menu', async ({ page }) => {
        await page.goto('/');
        const button = page.getByRole('button', { name: 'Menu' });

        await button.click();
        await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click();
        await expect(page).toHaveURL('/about');
        await expect(button).toHaveAttribute('aria-expanded', 'false');

        await button.click();
        await page.mouse.click(190, 780);
        await expect(button).toHaveAttribute('aria-expanded', 'false');
    });

    test('AC-24 a signed-in user can log out from the menu', async ({ page, signIn, mockApi }) => {
        await signIn();
        await mockApi('/api/auth/logout', { json: null });
        await page.goto('/dashboard');
        await page.getByRole('button', { name: 'Menu' }).click();
        await page.getByRole('button', { name: 'Logout' }).click();

        await expect(page.getByRole('status').getByText('You are logged out.')).toBeVisible();
        expect(await page.evaluate(() => sessionStorage.getItem('accessToken'))).toBeNull();
    });

    test('the header is at most 72px high', async ({ page }) => {
        await page.goto('/');
        expect((await page.locator('#site-header').boundingBox()).height).toBeLessThanOrEqual(72);
    });
});

test('at 901px and 1280px the navigation is visible without a button', async ({ page, signIn }) => {
    await signIn();

    for (const width of [901, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/');
        await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
        await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();
        expect((await page.locator('#site-header').boundingBox()).height).toBeLessThanOrEqual(90);
        const fits = await page.evaluate(() => {
            const header = document.querySelector('#site-header');
            return header.scrollWidth <= header.clientWidth;
        });
        expect(fits).toBe(true);
    }
});

test('the active page is marked in the navigation', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }))
        .toHaveAttribute('aria-current', 'page');
});

test('AC-22 the first Tab reaches a visible skip link that moves the focus to the content', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('#site-main')).toBeFocused();
});

test('AC-22 after navigation the focus is on the title of the new page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('AC-22 a focused element has a visible outline', async ({ page }) => {
    await page.goto('/login');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    expect(outline).toBe('solid');
});

test('AC-33 a user who refreshes stays signed in', async ({ page, signIn }) => {
    await signIn();
    await page.goto('/dashboard');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard');
});

test('AC-33 an expired token does not keep the user signed in', async ({ page, signIn }) => {
    await signIn('user', makeToken(-1));
    await page.goto('/dashboard');
    await expect(page).toHaveURL('/login');
});

test('AC-33 a token without readable content does not keep the user signed in', async ({ page, signIn }) => {
    await signIn('user', 'not-a-token');
    await page.goto('/dashboard');
    await expect(page).toHaveURL('/login');
});

test('AC-2 a guest who opens /dashboard lands on /login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL('/login');
});

test('a 401 signs the user out and says that the session has expired', async ({ page, signIn, mockApi }) => {
    await signIn();
    await mockApi('/api/triage', { status: 401, json: { message: 'Invalid token!' } });
    await page.goto('/symptom-assistant');
    await page.getByLabel('Your symptoms').fill('An itchy rash on my arm');
    await page.getByRole('button', { name: 'Get a suggestion' }).click();

    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('alert').getByText('Your session has expired')).toBeVisible();
});

test('a 401 for the wrong role does not sign the user out', async ({ page, signIn, mockApi }) => {
    await signIn('admin');
    await mockApi('/api/admin/staff?filter=pending', { status: 401, json: { message: 'You are not authorized!' } });
    await page.goto('/manage-staff');
    await expect(page.getByRole('alert').getByText('You are not authorized!')).toBeVisible();
    await expect(page).toHaveURL('/manage-staff');
});

test('logging out works when the server cannot be reached, and says so', async ({ page, signIn, mockApi }) => {
    await signIn();
    await mockApi('/api/auth/logout', { abort: true });
    await page.goto('/');
    await page.getByRole('button', { name: 'Logout' }).click();

    await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();
    const error = page.getByRole('alert').getByText('logged out on this device');
    await expect(error).toBeVisible();
    await page.getByRole('button', { name: 'Close message' }).click();
    await expect(error).toBeHidden();
});
