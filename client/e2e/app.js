// Opens the real frontend with a mocked API. No request leaves the machine.
import { mkdirSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';

const API = 'http://localhost:3999';
const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': '*'
};

const doctor = {
    id: 1, doctorId: 1, username: 'Alexandra Konstantinova', doctorName: 'Alexandra Konstantinova',
    department: 'Cardiology', specialty: 'Cardiologist', experience: 12, description: 'Heart specialist.',
    education: 'Medical University Sofia', phoneNumber: '0888000000', isNzok: true,
    profilePicture: '/images/favicon.ico', imgSrc: '/images/favicon.ico'
};

const person = { username: 'Dr. Alexandra Konstantinova', email: 'alexandra.konstantinova@medicare-demo.bg' };

// Path → answer. A test replaces one with mockApi({ '/api/…': { status, json } }).
const ANSWERS = [
    [/^\/api\/doctor\/\d+\/schedule/, {
        schedule: { isAvailable: true, startTime: '09:00:00', endTime: '17:00:00', duration: 30, price: 50 },
        availableSlots: [{ time: '09:00:00' }, { time: '10:00:00' }],
        bookedSlots: [{ time: '09:30:00' }]
    }],
    [/^\/api\/doctor\/\d+$/, doctor],
    [/^\/api\/doctor\/$/, [doctor, { ...doctor, doctorId: 2 }, { ...doctor, doctorId: 3 }]],
    [/^\/api\/appointments\//, [1, 2].map((id) => ({
        id, ...person, appointmentDate: '2099-12-04', appointmentTime: '09:00', status: 'confirmed', isInitial: true
    }))],
    [/^\/api\/admin\/staff/, [1, 2].map((id) => ({
        userId: id, doctorId: id, ...person, type: 'doctor', specialization: 'Gastroenterologist'
    }))],
    [/^\/api\/document\/$/, [{
        documentId: 'doc-1', documentName: 'Blood test.pdf', documentType: 'lab_result', createdAt: '2026-11-01T10:00:00Z'
    }]],
    [/^\/api\/internal\//, {
        specialties: [{ id: 1, name: 'Cardiologist' }], departments: [{ id: 1, name: 'Cardiology' }]
    }]
];

export function makeToken(secondsLeft = 3600) {
    const payload = { id: 'user-1', exp: Math.floor(Date.now() / 1000) + secondsLeft };
    return `header.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;
}

// Only for "npm run coverage", which sets the folder
const { CLIENT_COVERAGE } = process.env;

async function saveCoverage(page) {
    const entries = await page.coverage.stopJSCoverage();
    const modules = entries.filter(({ url }) => /\/src\/[^?]+\.jsx?/.test(url));

    mkdirSync(CLIENT_COVERAGE, { recursive: true });
    writeFileSync(path.join(CLIENT_COVERAGE, `${randomUUID()}.json`), JSON.stringify(modules));
}

export const test = base.extend({
    page: async ({ page }, use) => {
        await page.route('**/*', async (route) => {
            const url = new URL(route.request().url());

            if (url.origin === API) {
                const answer = ANSWERS.find(([path]) => path.test(url.pathname))?.[1] ?? {};
                return route.fulfill({ json: answer, headers: CORS });
            }

            return url.hostname === 'localhost' || url.protocol === 'data:' ? route.continue() : route.abort();
        });

        if (CLIENT_COVERAGE) {
            await page.coverage.startJSCoverage({ resetOnNavigation: false });
        }

        await use(page);

        if (CLIENT_COVERAGE) {
            await saveCoverage(page);
        }
    },

    mockApi: async ({ page }, use) => {
        await use((path, { status = 200, json = {}, abort = false }) =>
            page.route(`${API}${path}`, (route) => (abort
                ? route.abort()
                : route.fulfill({ status, json, headers: CORS }))));
    },

    signIn: async ({ page }, use) => {
        await use((role = 'user', token = makeToken()) => page.addInitScript(([r, t]) => {
            // Only once per tab, so that signing out and refreshing can be tested
            if (sessionStorage.getItem('seeded')) {
                return;
            }

            sessionStorage.setItem('seeded', 'yes');
            sessionStorage.setItem('accessToken', t);
            sessionStorage.setItem('authUser', JSON.stringify({
                id: 'user-1', role: r, email: 'patient@example.com', username: 'Patient One'
            }));
        }, [role, token]));
    }
});

export { expect };

export const PAGES = [
    ['guest', '/', 'Welcome to MediCare'],
    ['guest', '/about', 'About MediCare'],
    ['guest', '/contact', 'Contact MediCare'],
    ['guest', '/login', 'Welcome Back'],
    ['guest', '/register', 'Create Account'],
    ['guest', '/verify-email?token=abc', 'Verify Email'],
    ['guest', '/doctors', 'Browse Doctors'],
    ['guest', '/doctors/1', 'Dr. Alexandra Konstantinova'],
    ['guest', '/no-such-page', '404'],
    ['user', '/dashboard', 'Dashboard'],
    ['user', '/upcomming-appointments', 'Upcoming appointments'],
    ['user', '/my-documents', 'My Documents'],
    ['user', '/symptom-assistant', 'Symptom Assistant'],
    ['user', '/become-a-doctor', 'Apply for Doctor'],
    ['doctor', '/dashboard', 'Dashboard'],
    ['doctor', '/schedule', 'Manage Schedule'],
    ['doctor', '/upcomming-appointments', 'Upcoming appointments'],
    ['admin', '/dashboard', 'Dashboard'],
    ['admin', '/manage-staff', 'Doctors & Staff']
];

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** WCAG A and AA violations: the contrast ones, or all the others. */
export async function findViolations(page, isContrast = false) {
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();

    return violations
        .filter((v) => (v.id === 'color-contrast') === isContrast)
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ; ')}`);
}
