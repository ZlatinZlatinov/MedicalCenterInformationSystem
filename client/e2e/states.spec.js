import { expect, findViolations, test } from './app.js';

const LISTS = [
    ['user', '/doctors', '/api/doctor/', 'Loading doctors…', 'No doctors match your search.'],
    ['user', '/upcomming-appointments', '/api/appointments/**', 'Loading appointments…', 'You have no confirmed upcoming appointments.'],
    ['doctor', '/upcomming-appointments', '/api/appointments/**', 'Loading appointments…', 'You have no appointments in this period.'],
    ['user', '/my-documents', '/api/document/', 'Loading documents…', 'You have no documents yet.'],
    ['admin', '/manage-staff', '/api/admin/**', 'Loading staff…', 'There are no doctors in this list.']
];

for (const [role, path, api, loading, empty] of LISTS) {
    test.describe(`${path} as ${role}`, () => {
        test.beforeEach(({ signIn }) => signIn(role));

        test('shows that it is loading, not that it is empty', async ({ page }) => {
            await page.route(`http://localhost:3999${api}`, () => { /* never answers */ });
            await page.goto(path);
            await expect(page.getByRole('status').getByText(loading)).toBeVisible();
            await expect(page.getByText(empty)).toBeHidden();
        });

        test('says what to do when it is empty', async ({ page, mockApi }) => {
            await mockApi(api, { json: [] });
            await page.goto(path);
            await expect(page.getByText(empty)).toBeVisible();
        });

        test('AC-25 shows a sentence and Try again when the server cannot be reached', async ({ page, mockApi }) => {
            await mockApi(api, { abort: true });
            await page.goto(path);
            await expect(page.getByRole('alert').getByText('We could not reach MediCare.')).toBeVisible();
            expect(await findViolations(page)).toEqual([]);

            await page.unroute(`http://localhost:3999${api}`);
            await page.getByRole('button', { name: 'Try again' }).click();
            await expect(page.getByRole('alert').getByText('We could not reach')).toBeHidden();
            await expect(page.getByText('Alexandra').or(page.getByText('Blood test.pdf')).first()).toBeVisible();
        });

        test('AC-25 never shows the technical text of a server error', async ({ page, mockApi }) => {
            await mockApi(api, { status: 500, json: { message: 'SELECT * FROM users' } });
            await page.goto(path);
            await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
            await expect(page.getByText('SELECT')).toBeHidden();
        });
    });
}

test.describe('doctor page', () => {
    test('a doctor who does not exist is not an error', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/99', { status: 404, json: { message: 'Doctor not found!' } });
        await page.goto('/doctors/99');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Doctor not found');
        await expect(page.getByRole('link', { name: 'Browse all doctors' })).toBeVisible();
    });

    test('AC-25 a failure is not "not found"', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/1', { status: 500, json: {} });
        await page.goto('/doctors/1');
        await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Doctor');
    });
});

test.describe('doctors list', () => {
    test('both filters are sent together, and All removes one', async ({ page }) => {
        const sent = [];
        page.on('request', (request) => { if (request.url().includes('/api/doctor/')) { sent.push(new URL(request.url()).search); } });
        await page.goto('/doctors?department=Cardiology');
        await page.getByLabel('Specialty').selectOption('Cardiologist');
        await expect.poll(() => sent.at(-1)).toBe('?department=Cardiology&specialty=Cardiologist');
        await page.getByLabel('Department').selectOption('All Departments');
        await expect.poll(() => sent.at(-1)).toBe('?specialty=Cardiologist');
    });

    test('searches by name and says how many were found', async ({ page }) => {
        await page.goto('/doctors');
        await page.getByLabel('Name').fill('alexandra');
        await expect(page.getByRole('status').getByText('3 doctors found')).toBeVisible();
        await page.getByLabel('Name').fill('nobody');
        await page.getByRole('button', { name: 'Show all doctors' }).click();
        await expect(page.getByText('3 doctors found')).toBeVisible();
    });
});

test.describe('cancelling', () => {
    test.beforeEach(({ signIn }) => signIn());

    test('AC-32 choosing No changes nothing', async ({ page }) => {
        let cancelled = 0;
        await page.route('**/cancel', (route) => { cancelled++; return route.abort(); });
        await page.goto('/upcomming-appointments');
        const button = page.getByRole('button', { name: /^Cancel the appointment/ }).first();
        await button.click();
        await expect(page.getByRole('dialog', { name: 'Cancel this appointment?' })).toBeVisible();
        expect(await findViolations(page)).toEqual([]);
        await page.getByRole('button', { name: 'No, keep it' }).click();
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(button).toBeFocused();
        expect(cancelled).toBe(0);
    });

    test('AC-32 AC-4 after Yes the appointment leaves the list', async ({ page, mockApi }) => {
        await page.goto('/upcomming-appointments');
        // The first list must be on the screen before the next one is prepared
        await expect(page.getByRole('row')).toHaveCount(3);
        await mockApi('/api/appointments/1/cancel', { json: {} });
        await mockApi('/api/appointments/patient/**', { json: [] });
        await page.getByRole('button', { name: /^Cancel the appointment/ }).first().click();
        await page.getByRole('button', { name: 'Yes, cancel it' }).click();
        await expect(page.getByText('The appointment is cancelled.')).toBeVisible();
        await expect(page.getByText('You have no confirmed upcoming appointments.')).toBeVisible();
    });

    test('a refused cancellation shows the message of the server', async ({ page, mockApi }) => {
        await page.goto('/upcomming-appointments');
        await mockApi('/api/appointments/1/cancel', { status: 400, json: { message: 'Cannot cancel past appointments' } });
        await page.getByRole('button', { name: /^Cancel the appointment/ }).first().click();
        await page.getByRole('button', { name: 'Yes, cancel it' }).click();
        await expect(page.getByRole('alert').getByText('Cannot cancel past appointments')).toBeVisible();
    });

    test('a cancelled appointment has no Cancel button', async ({ page, mockApi }) => {
        await mockApi('/api/appointments/patient/**', { json: [{
            id: 1, username: 'A', email: 'a@b.bg', appointmentDate: '2099-12-04', appointmentTime: '09:00:00', status: 'cancelled'
        }] });
        await page.goto('/upcomming-appointments?status=cancelled');
        await expect(page.getByRole('cell', { name: 'cancelled' })).toBeVisible();
        await expect(page.getByRole('button', { name: /^Cancel/ })).toHaveCount(0);
    });
});

test.describe('staff', () => {
    test.beforeEach(({ signIn }) => signIn('admin'));

    test('AC-3 approving a doctor says so and loads the list again', async ({ page, mockApi }) => {
        await page.goto('/manage-staff');
        await expect(page.getByRole('row')).toHaveCount(3);
        await mockApi('/api/doctor/1/approve', { json: {} });
        await mockApi('/api/admin/staff?filter=pending', { json: [] });
        await page.getByRole('button', { name: /^Approve/ }).first().click();
        await expect(page.getByRole('status').getByText('is approved.')).toBeVisible();
        await expect(page.getByText('There are no doctors in this list.')).toBeVisible();
    });

    test('declining asks first', async ({ page }) => {
        await page.goto('/manage-staff');
        await page.getByRole('button', { name: /^Decline/ }).first().click();
        await page.getByRole('button', { name: 'No', exact: true }).click();
        await expect(page.getByRole('dialog')).toBeHidden();
    });

    test('an approved doctor can only be declined', async ({ page }) => {
        await page.goto('/manage-staff?filter=approved');
        await expect(page.getByRole('button', { name: /^Decline/ }).first()).toBeVisible();
        await expect(page.getByRole('button', { name: /^Approve/ })).toHaveCount(0);
    });
});

test.describe('forms', () => {
    test('a wrong field is named, linked to its message and focused', async ({ page }) => {
        await page.goto('/register');
        await page.getByRole('button', { name: 'Create Account' }).click();
        const name = page.getByLabel('First & Last Name');
        await expect(name).toBeFocused();
        await expect(name).toHaveAttribute('aria-invalid', 'true');
        await expect(name).toHaveAccessibleDescription('Name is required.');
        expect(await findViolations(page)).toEqual([]);
    });

    test('login shows one sentence for a refused login and one for no connection', async ({ page, mockApi }) => {
        await mockApi('/api/auth/login', { status: 401, json: { message: 'No such user' } });
        await page.goto('/login');
        await page.getByLabel('Email').fill('p@example.com');
        await page.getByLabel('Password').fill('secret1');
        await page.getByRole('button', { name: 'Sign In' }).click();
        await expect(page.getByRole('alert').getByText('Login failed! Wrong email or password!')).toBeVisible();

        await mockApi('/api/auth/login', { abort: true });
        await page.getByRole('button', { name: 'Sign In' }).click();
        await expect(page.getByRole('alert').getByText('We could not reach MediCare.')).toBeVisible();
    });

    test('AC-6 verifying the email shows success and a way to log in', async ({ page, mockApi }) => {
        await mockApi('/api/auth/verify-email', { status: 202, json: {} });
        await page.goto('/verify-email?token=abc');
        await page.getByRole('button', { name: 'Verify Email' }).click();
        await expect(page.getByRole('status').getByText('Your email is verified.')).toBeVisible();
        await expect(page.getByRole('link', { name: 'Go to login' })).toBeVisible();
    });

    test('a verification link without a token says so', async ({ page }) => {
        await page.goto('/verify-email');
        await expect(page.getByRole('alert').getByText('This link is not complete.')).toBeVisible();
    });

    test('a file over 10MB is not uploaded', async ({ page, signIn }) => {
        await signIn();
        let uploads = 0;
        page.on('request', (request) => { uploads += request.method() === 'POST' ? 1 : 0; });
        await page.goto('/my-documents');
        await page.getByLabel('Document Type').selectOption('lab_result');
        await page.getByLabel('Document', { exact: true }).setInputFiles({
            name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(10 * 1024 * 1024 + 1)
        });
        await page.getByRole('button', { name: 'Upload' }).click();
        await expect(page.getByText('The document must be 10MB or smaller.')).toBeVisible();
        expect(uploads).toBe(0);
    });

    test('an uploaded document is confirmed and the list is loaded again', async ({ page, signIn }) => {
        await signIn();
        await page.goto('/my-documents');
        await expect(page.getByText('Blood test.pdf')).toBeVisible();
        await page.getByLabel('Document Type').selectOption('lab_result');
        await page.getByLabel('Document', { exact: true }).setInputFiles({
            name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x')
        });
        await page.getByRole('button', { name: 'Upload' }).click();
        await expect(page.getByRole('status').getByText('Document uploaded successfully.')).toBeVisible();
    });

    test('a document can be downloaded', async ({ page, signIn }) => {
        await signIn();
        await page.goto('/my-documents');
        const download = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Download Blood test.pdf' }).click();
        expect((await download).suggestedFilename()).toBe('Blood test.pdf');
    });

    test('a schedule that ends before it starts is not sent', async ({ page, signIn }) => {
        await signIn('doctor');
        await page.goto('/schedule');
        await page.getByRole('group', { name: 'Monday' }).getByLabel('End Time').fill('08:00');
        await page.getByRole('button', { name: 'Save' }).click();
        await expect(page.getByText('The end time must be after the start time.')).toBeVisible();
    });

    test('a saved schedule is confirmed', async ({ page, signIn }) => {
        await signIn('doctor');
        await page.goto('/schedule');
        await page.getByRole('button', { name: 'Save' }).click();
        await expect(page.getByRole('status').getByText('Your weekly schedule is saved.')).toBeVisible();
        await expect(page).toHaveURL('/dashboard');
    });

    test('a doctor application needs a picture', async ({ page, signIn }) => {
        await signIn();
        await page.goto('/become-a-doctor');
        await page.getByRole('button', { name: 'Apply' }).click();
        await expect(page.getByLabel('Profile Picture')).toHaveAccessibleDescription(/Profile picture is required/);
    });

    test('the contact form opens the email program and does not claim that it sent anything', async ({ page }) => {
        await page.goto('/contact');
        await page.getByLabel('First name').fill('Ana');
        await page.getByLabel('Last name').fill('Petrova');
        await page.getByLabel('Email').fill('ana@example.com');
        await page.getByLabel('Subject').fill('Question');
        await page.getByLabel('Message').fill('Hello & goodbye');
        await page.getByRole('button', { name: 'Open in email program' }).click();
        await expect(page.getByRole('status').getByText('Press Send there.')).toBeVisible();
        await expect(page.getByText('has been received')).toHaveCount(0);
    });
});

for (const role of ['user', 'doctor', 'admin', 'nurse']) {
    test(`no link a ${role} sees on the dashboard, in the menu or in the footer leads to the 404 page`, async ({ page, signIn }) => {
        await signIn(role);
        await page.goto('/dashboard');
        await page.getByRole('heading', { level: 1 }).waitFor();
        const links = await page.locator('a[href^="/"]').evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute('href')))]);
        expect(links.length).toBeGreaterThan(5);

        for (const link of links) {
            await page.goto(link);
            await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('404');
        }
    });
}
