import { expect, findViolations, test } from './app.js';

// The mocked doctor works every day, so the next month always has free days
async function openCalendar(page) {
    await page.goto('/doctors/1');
    await page.getByRole('button', { name: 'Book', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Book with Dr. Alexandra Konstantinova' });
    await expect(dialog.getByRole('radio').first()).toBeAttached();
    return dialog;
}

async function pressUntilFocused(page, locator, key = 'Tab', limit = 80) {
    for (let i = 0; i < limit; i++) {
        if (await locator.evaluate((element) => element === document.activeElement).catch(() => false)) {
            return;
        }

        await page.keyboard.press(key);
    }

    throw new Error('The element cannot be reached with the keyboard');
}

async function expectVisibleFocus(page) {
    const outline = await page.evaluate(() => {
        const active = document.activeElement;
        const target = active.matches('.slot input') ? active.nextElementSibling : active;
        const { outlineStyle, outlineWidth } = getComputedStyle(target);
        return outlineStyle === 'solid' && parseFloat(outlineWidth) >= 2;
    });
    expect(outline).toBe(true);
}

test('AC-22 keyboard only: sign in, book, cancel, sign out', async ({ page, mockApi }) => {
    let sent;
    await mockApi('/api/auth/logout', { json: null });
    await page.route('**/api/auth/login', (route) => route.fulfill({
        json: { id: 'user-1', role: 'user', email: 'p@example.com', username: 'Patient One', accessToken: 'a.b.c' },
        headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }
    }));
    await page.route('**/api/appointments/', (route) => {
        sent = route.request().postDataJSON();
        return route.fulfill({
            status: 201, json: {}, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }
        });
    });

    const reach = async (locator, key = 'Tab') => {
        await pressUntilFocused(page, locator, key);
        await expectVisibleFocus(page);
    };

    // Sign in
    await page.goto('/login');
    await reach(page.getByLabel('Email'));
    await page.keyboard.type('p@example.com');
    await reach(page.getByLabel('Password'));
    await page.keyboard.type('secret1');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();

    // Book
    await reach(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Find a Doctor' }), 'Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Browse Doctors');
    await reach(page.getByRole('link', { name: 'View Details and Book' }).first());
    await page.keyboard.press('Enter');
    await reach(page.getByRole('button', { name: 'Book', exact: true }));
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog');
    await reach(dialog.getByRole('button', { name: 'Next month' }));
    await page.keyboard.press('Enter');
    const day = dialog.getByRole('table').getByRole('button', { name: /\b15 / });
    await reach(day);
    await page.keyboard.press('Space');
    await expect(day).toHaveAttribute('aria-pressed', 'true');
    const slot = dialog.getByRole('radio', { name: '10:00' });
    await expect(slot).toBeAttached();
    await reach(dialog.getByRole('radio', { name: '09:00' }));
    await page.keyboard.press('ArrowRight');
    await expect(slot).toBeChecked();
    await reach(dialog.getByRole('button', { name: 'Book Appointment' }));
    await page.keyboard.press('Enter');

    await expect(page.getByRole('status').getByText('Your appointment is booked for')).toBeVisible();
    await expect(dialog).toBeHidden();
    expect(sent).toMatchObject({ doctorId: '1', appointmentTime: '10:00', isNzok: false });
    expect(sent.appointmentDate).toMatch(/-15$/);

    // Cancel
    await reach(page.getByRole('link', { name: /Patient One/ }), 'Shift+Tab');
    await page.keyboard.press('Enter');
    await reach(page.getByRole('link', { name: 'View All' }));
    await page.keyboard.press('Enter');
    await reach(page.getByRole('button', { name: /^Cancel the appointment/ }).first());
    await page.keyboard.press('Enter');
    await reach(page.getByRole('button', { name: 'Yes, cancel it' }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').getByText('The appointment is cancelled.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

    // Sign out
    await reach(page.getByRole('button', { name: 'Logout' }), 'Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();
});

test('AC-9 a guest who tries to book is asked to log in, and returns to the doctor after it', async ({ page, mockApi }) => {
    await mockApi('/api/auth/login', { json: { id: 'u', role: 'user', email: 'p@e.bg', username: 'Patient One', accessToken: 'a.b.c' } });
    const dialog = await openCalendar(page);
    await dialog.getByRole('radio', { name: '09:00' }).check();
    await dialog.getByRole('button', { name: 'Book Appointment' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Please log in to book an appointment.');

    await dialog.getByRole('link', { name: 'Go to login' }).click();
    await page.getByLabel('Email').fill('p@example.com');
    await page.getByLabel('Password').fill('secret1');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL('/doctors/1');
});

test('Esc closes the calendar and returns the focus to the Book button', async ({ page }) => {
    const dialog = await openCalendar(page);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Book', exact: true })).toBeFocused();
});

test('a booked slot cannot be chosen, and booking without a time asks for one', async ({ page, signIn }) => {
    await signIn();
    const dialog = await openCalendar(page);
    await expect(dialog.getByRole('radio', { name: '09:30 booked' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Book Appointment' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Please choose a time.');
});

test('changing the day clears the chosen time, and past days cannot be chosen', async ({ page, signIn }) => {
    await page.clock.setFixedTime('2026-12-10T09:00:00Z');
    await signIn();
    const dialog = await openCalendar(page);
    await expect(dialog.getByRole('button', { name: 'Wednesday, 9 December 2026' })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Previous month' })).toBeDisabled();

    await dialog.getByRole('radio', { name: '09:00' }).check();
    await dialog.getByRole('button', { name: 'Friday, 11 December 2026' }).click();
    await expect(dialog.getByRole('radio', { name: '09:00' })).not.toBeChecked();
    await expect(dialog.getByRole('group', { name: 'Times on Friday, 11 December 2026' })).toBeVisible();
});

test('the day is the day in the clinic, also around midnight and at the end of the year', async ({ page }) => {
    // 23:30 on 31 December in UTC is already 1 January in Sofia
    await page.clock.setFixedTime('2026-12-31T23:30:00Z');
    const dialog = await openCalendar(page);
    await expect(dialog.getByRole('heading', { name: 'January 2027' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Friday, 1 January 2027' })).toHaveAttribute('aria-pressed', 'true');
});

test('AC-1 a slot that was just taken shows the message of the server and loads the times again', async ({ page, signIn, mockApi }) => {
    await signIn();
    await mockApi('/api/appointments/', { status: 409, json: { message: 'Time slot is already booked' } });
    const dialog = await openCalendar(page);
    let reloads = 0;
    page.on('request', (request) => { reloads += request.url().includes('/schedule') ? 1 : 0; });
    await dialog.getByRole('radio', { name: '10:00' }).check();
    await dialog.getByRole('button', { name: 'Book Appointment' }).click();
    await expect(dialog.getByRole('alert').first()).toContainText('Time slot is already booked');
    await expect.poll(() => reloads).toBeGreaterThan(0);
});

test('a day without free times says so', async ({ page, mockApi }) => {
    await mockApi('/api/doctor/1/schedule**', { json: { schedule: null, availableSlots: [], bookedSlots: [] } });
    await page.goto('/doctors/1');
    await page.getByRole('button', { name: 'Book', exact: true }).click();
    await expect(page.getByText('There are no free times on this day.')).toBeVisible();
});

for (const width of [320, 380, 1280]) {
    test(`AC-23 AC-26 the open calendar fits and has no axe violations at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        const dialog = await openCalendar(page);
        expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0);
        expect(await findViolations(page)).toEqual([]);
    });
}
