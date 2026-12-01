import { expect, test } from './app.js';

const card = (id, name, specialty, department) => ({
    doctorId: id, username: name, specialty, department, experience: id, profilePicture: `/images/favicon.ico?doctor=${id}`
});
const DOCTORS = [
    card(1, 'Ana Petrova', 'Cardiologist', 'Cardiology'),
    card(2, 'Ivan Ivanov', 'Dentist', 'Dentistry'),
    card(3, 'Maria Koleva', 'Neurologist', 'Neurology')
];

test.describe('doctors', () => {
    test('AC-10 after signing in, each doctor is shown with name, specialty, department and picture', async ({ page, mockApi }) => {
        await mockApi('/api/auth/login', { json: { id: 'u', role: 'user', email: 'patient1@example.bg', username: 'Patient', accessToken: 'a.b.c' } });
        await mockApi('/api/doctor/', { json: DOCTORS });
        await page.goto('/login');
        await page.getByLabel('Email').fill('patient1@example.bg');
        await page.getByLabel('Password').fill('Password123!');
        await page.getByRole('button', { name: 'Sign In' }).click();
        await expect(page).toHaveURL('/');
        await page.getByRole('link', { name: 'Doctors' }).first().click();

        const cards = page.locator('.doctor-card');
        await expect(cards).toHaveCount(DOCTORS.length);

        for (const [i, { username, specialty, department, profilePicture }] of DOCTORS.entries()) {
            await expect(cards.nth(i).getByRole('heading')).toHaveText(`Dr. ${username}`);
            await expect(cards.nth(i).getByText(specialty, { exact: true })).toBeVisible();
            await expect(cards.nth(i).getByText(department, { exact: true })).toBeVisible();
            await expect(cards.nth(i).locator('img')).toHaveAttribute('src', profilePicture);
            await expect.poll(() => cards.nth(i).locator('img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
        }
    });

    test('AC-11 a deleted doctor is gone after a reload', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/', { json: DOCTORS });
        await page.goto('/doctors');
        await expect(page.getByText('Dr. Ivan Ivanov', { exact: true })).toBeVisible();

        await mockApi('/api/doctor/', { json: DOCTORS.filter(({ doctorId }) => doctorId !== 2) });
        await page.reload();
        await expect(page.locator('.doctor-card')).toHaveCount(2);
        await expect(page.getByText('Dr. Ivan Ivanov', { exact: true })).toHaveCount(0);
    });
});

test.describe('schedule of a doctor', () => {
    const WEEK = {
        duration: 45, isFree: false, price: '35.00',
        weekDays: [
            { dayOfWeek: 'Monday', isAvailable: true, startTime: '10:00:00', endTime: '14:00:00' },
            { dayOfWeek: 'Saturday', isAvailable: true, startTime: '08:00:00', endTime: '12:00:00' }
        ]
    };

    test.beforeEach(({ signIn }) => signIn('doctor'));

    test('AC-5 a doctor sees the saved hours, not the defaults', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/schedule', { json: WEEK });
        await page.goto('/schedule');
        const monday = page.getByRole('group', { name: 'Monday' });
        await expect(monday.getByLabel('Start Time')).toHaveValue('10:00');
        await expect(monday.getByLabel('End Time')).toHaveValue('14:00');
        await expect(page.getByRole('group', { name: 'Saturday' }).getByLabel('Start Time')).toHaveValue('08:00');
        await expect(page.getByLabel('Appointment Duration')).toHaveValue('45');
    });

    test('AC-5 a doctor without a saved schedule is told so', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/schedule', { json: { weekDays: [] } });
        await page.goto('/schedule');
        await expect(page.getByRole('group', { name: 'Monday' }).getByLabel('Start Time')).toHaveValue('09:00');
        await expect(page.getByText('You have no saved schedule yet.')).toBeVisible();
    });

    test('AC-5 a schedule that cannot be loaded shows a sentence and Try again', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/schedule', { abort: true });
        await page.goto('/schedule');
        await expect(page.getByRole('alert').getByText('We could not reach MediCare.')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    });

    test('AC-5 a schedule that cannot be loaded cannot be overwritten, and Try again loads it', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/schedule', { status: 500, json: { message: 'SELECT' } });
        await page.goto('/schedule');
        await expect(page.getByRole('alert').getByText('The schedule could not be loaded')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0);

        await mockApi('/api/doctor/schedule', { json: WEEK });
        await page.getByRole('button', { name: 'Try again' }).click();
        await expect(page.getByRole('group', { name: 'Monday' }).getByLabel('Start Time')).toHaveValue('10:00');
    });

    test('AC-5 the whole week is sent: working days with times, days off without', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/schedule', { json: WEEK });
        await page.goto('/schedule');
        const day = (name) => page.getByRole('group', { name });
        await expect(day('Tuesday').getByLabel('Working day')).not.toBeChecked();
        await expect(day('Tuesday').getByLabel('Start Time')).toHaveCount(0);

        // The times of a day off are not checked
        await day('Monday').getByLabel('Start Time').fill('');
        await day('Monday').getByLabel('Working day').uncheck();
        await day('Sunday').getByLabel('Working day').check();
        await day('Sunday').getByLabel('End Time').fill('12:30');

        const sent = page.waitForRequest((request) => request.method() === 'POST');
        await page.getByRole('button', { name: 'Save' }).click();
        const off = (dayOfWeek) => ({ dayOfWeek, isAvailable: false, startTime: null, endTime: null });
        expect((await sent).postDataJSON()).toEqual({
            duration: 45, isFree: false, price: '35.00',
            weekDays: [
                ...['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map(off),
                { dayOfWeek: 'Saturday', isAvailable: true, startTime: '08:00', endTime: '12:00' },
                { dayOfWeek: 'Sunday', isAvailable: true, startTime: '09:00', endTime: '12:30' }
            ]
        });
    });

    test('AC-5 a saved duration that is not in the list is shown as it is', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/schedule', { json: { ...WEEK, duration: 20 } });
        await page.goto('/schedule');
        await expect(page.getByLabel('Appointment Duration')).toHaveValue('20');
        await expect(page.getByLabel('Appointment Duration').locator('option:checked')).toHaveText('20 minutes');
    });

    test('the form keeps its width on a wide screen', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto('/schedule');
        await expect.poll(async () => (await page.locator('#doc-schedule-form').boundingBox())?.width).toBe(540);
    });

    test('a doctor who is not approved is told so before filling in the form', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/schedule', { status: 403, json: { message: 'Your doctor profile has not been approved yet' } });
        await page.goto('/schedule');
        await expect(page.getByText('Your doctor profile has not been approved yet')).toBeVisible();
        await expect(page.getByText('You have no saved schedule yet.')).toHaveCount(0);
    });

    test('the message of a refused schedule is shown, and a wrong price is not sent', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/schedule', { status: 403, json: { message: 'Your doctor profile has not been approved yet' } });
        await page.goto('/schedule');
        await page.getByLabel('Appointment Price').fill('501');
        await page.getByRole('button', { name: 'Save' }).click();
        await expect(page.getByText('Enter a price from 0 to 500.')).toBeVisible();

        await page.getByLabel('Appointment Price').fill('20');
        await page.getByLabel('Free Appointments').check();
        await page.getByRole('button', { name: 'Save' }).click();
        await expect(page.getByRole('alert').getByText('has not been approved yet')).toBeVisible();
    });

    test('a schedule needs both times of a day', async ({ page }) => {
        await page.goto('/schedule');
        await page.getByRole('group', { name: 'Monday' }).getByLabel('Start Time').fill('');
        await page.getByRole('group', { name: 'Tuesday' }).getByLabel('End Time').fill('');
        await page.getByRole('button', { name: 'Save' }).click();
        await expect(page.getByText('Enter the start time for Monday.')).toBeVisible();
        await expect(page.getByText('Enter the end time for Tuesday.')).toBeVisible();
    });
});

test.describe('symptom assistant', () => {
    const SYMPTOMS = 'An itchy rash on my arm for a week';

    async function ask(page, text = SYMPTOMS) {
        await page.goto('/symptom-assistant');
        await page.getByLabel('Your symptoms').fill(text);
        await page.getByRole('button', { name: 'Get a suggestion' }).click();
    }

    test.beforeEach(({ signIn }) => signIn());

    test('AC-8 a suggestion of the model is labelled and leads to the doctors of the specialty', async ({ page, mockApi }) => {
        await mockApi('/api/triage', { json: { source: 'model', specialty: { id: 1, name: 'Dermatologist' }, explanation: 'Skin problems.' } });
        await ask(page);
        await expect(page.getByText('AI suggestion', { exact: true })).toBeVisible();
        await expect(page.getByText('not a medical diagnosis')).toBeVisible();
        await expect(page.getByRole('link', { name: 'See doctors: Dermatologist' })).toHaveAttribute('href', '/doctors?specialty=Dermatologist');
    });

    test('AC-12 keyword matching is named, and why the model did not answer', async ({ page, mockApi }) => {
        const answer = { source: 'fallback', specialty: null, explanation: 'No match.' };
        await mockApi('/api/triage', { json: { ...answer, fallbackReason: 'timeout' } });
        await ask(page);
        await expect(page.getByText('The AI assistant is not available right now.')).toBeVisible();
        await expect(page.getByText('This suggestion comes from simple keyword matching.')).toBeVisible();
        await expect(page.getByRole('link', { name: 'Browse all doctors', exact: true })).toHaveAttribute('href', '/doctors');

        await mockApi('/api/triage', { json: { ...answer, fallbackReason: 'rate_limited' } });
        await page.getByRole('button', { name: 'Get a suggestion' }).click();
        await expect(page.getByText('The AI assistant has reached its limit for now.')).toBeVisible();
    });

    test('AC-15 an emergency shows 112', async ({ page, mockApi }) => {
        await mockApi('/api/triage', { json: { emergency: true, explanation: 'Call 112 now.' } });
        await ask(page, 'I have a strong chest pain');
        await expect(page.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112');
    });

    test('a short text is not sent, and a failure is a sentence', async ({ page, mockApi }) => {
        let sent = 0;
        page.on('request', (request) => { sent += request.url().includes('/api/triage') && request.method() === 'POST' ? 1 : 0; });
        await mockApi('/api/triage', { status: 500, json: { message: 'SELECT' } });
        await ask(page, 'pain');
        await expect(page.getByText('at least 10 characters')).toBeVisible();
        expect(sent).toBe(0);

        await page.getByLabel('Your symptoms').fill(SYMPTOMS);
        await page.getByRole('button', { name: 'Get a suggestion' }).click();
        await expect(page.getByText('The symptom assistant is not available right now.')).toBeVisible();
    });

    test('the assistant shows that it is thinking and sends once', async ({ page }) => {
        let sent = 0;
        await page.route('http://localhost:3999/api/triage', (route) => {
            sent += route.request().method() === 'POST' ? 1 : 0;
            // A POST is never answered
            return route.request().method() === 'POST' ? undefined : route.fallback();
        });
        await ask(page);
        await expect(page.getByText('The assistant is thinking.')).toBeVisible();
        await page.getByRole('button', { name: 'Thinking…' }).focus();
        await page.keyboard.press('Enter');
        await expect.poll(() => sent).toBe(1);
    });
});

test.describe('registration', () => {
    async function fill(page, changes = {}) {
        const values = {
            'First & Last Name': 'Ivan Ivanov', 'Phone Number': '0888123456', Email: 'ivan@example.bg', Password: 'secret1', 'Confirm Password': 'secret1',
            ...changes
        };
        await page.goto('/register');
        for (const [label, value] of Object.entries(values)) {
            await page.getByLabel(label, { exact: true }).fill(value);
        }
        await page.getByRole('button', { name: 'Create Account' }).click();
    }

    test('AC-6 a new user is told to check the email, and the form is empty', async ({ page, mockApi }) => {
        await mockApi('/api/auth/register', { status: 201, json: {} });
        await fill(page);
        await expect(page.getByRole('status').getByText('Check your email for the verification link.')).toBeVisible();
        await expect(page.getByLabel('Email')).toHaveValue('');
    });

    test('an existing email is refused with the message of the server', async ({ page, mockApi }) => {
        await mockApi('/api/auth/register', { status: 409, json: { message: 'User already exists!' } });
        await fill(page);
        await expect(page.getByRole('alert').getByText('User already exists!')).toBeVisible();
        await expect(page.getByLabel('Email')).toHaveValue('ivan@example.bg');
    });

    test('wrong fields are named', async ({ page }) => {
        await fill(page, { 'First & Last Name': 'Ivo', 'Phone Number': '12', Email: 'x', Password: '123', 'Confirm Password': '1234' });
        for (const text of ['at least 5 characters', 'like 0888123456', 'The two passwords are not the same.']) {
            await expect(page.getByText(text)).toBeVisible();
        }
    });
});

test.describe('doctor application', () => {
    const PICTURE = { name: 'me.png', mimeType: 'image/png', buffer: Buffer.from('x') };

    async function fill(page, file = PICTURE, experience = '5') {
        await page.goto('/become-a-doctor');
        await page.getByLabel('Department').selectOption('Cardiology');
        await page.getByLabel('Specialty').selectOption('Cardiologist');
        await page.getByLabel('License number').fill('L-1');
        await page.getByLabel('Years of experience').fill(experience);
        await page.getByLabel('Profile Picture').setInputFiles(file);
        await page.getByLabel('Description').fill('Heart specialist.');
        await page.getByRole('button', { name: 'Apply' }).click();
    }

    test.beforeEach(({ signIn }) => signIn());

    test('an application is sent and confirmed', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/register', { json: {} });
        await fill(page);
        await expect(page.getByRole('status').getByText('Your application is sent.')).toBeVisible();
        await expect(page).toHaveURL('/dashboard');
    });

    test('a refused application shows the message of the server', async ({ page, mockApi }) => {
        await mockApi('/api/doctor/register', { status: 400, json: { message: 'License is taken' } });
        await fill(page);
        await expect(page.getByRole('alert').getByText('License is taken')).toBeVisible();
    });

    test('a wrong picture or experience is not sent', async ({ page }) => {
        await fill(page, { ...PICTURE, mimeType: 'image/gif', name: 'me.gif' }, '81');
        await expect(page.getByText('Only JPEG and PNG images are allowed.')).toBeVisible();
        await expect(page.getByText('from 0 to 80.')).toBeVisible();
        await page.getByLabel('Profile Picture').setInputFiles({ ...PICTURE, buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
        await page.getByRole('button', { name: 'Apply' }).click();
        await expect(page.getByText('The image must be 5MB or smaller.')).toBeVisible();
    });
});

for (const [role, path] of [['user', '/schedule'], ['admin', '/schedule'], ['user', '/manage-staff'], ['doctor', '/manage-staff']]) {
    test(`a ${role} who opens ${path} lands on /login`, async ({ page, signIn }) => {
        await signIn(role);
        await page.goto(path);
        await expect(page).toHaveURL('/login');
    });
}

test('declining a doctor says so after a confirmation', async ({ page, signIn, mockApi }) => {
    await signIn('admin');
    await page.goto('/manage-staff');
    await mockApi('/api/doctor/1/decline', { json: {} });
    await page.getByRole('button', { name: /^Decline/ }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: /^Yes|^Decline/ }).click();
    await expect(page.getByRole('status').getByText('is declined.')).toBeVisible();
});
