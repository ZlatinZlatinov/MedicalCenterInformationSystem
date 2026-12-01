require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { OAuth2Client } = require('google-auth-library');
const { startApp, USERS } = require('./helpers/app');
const { transporter } = require('../src/config/mail');
const { createToken } = require('../src/utils/jwt');
const EmailToken = require('../src/models/EmailToken');
const User = require('../src/models/User');

const request = startApp();
const TOKEN = 'ab'.repeat(32);
const REGISTRATION = {
    username: 'Ivan Ivanov', email: 'ivan@example.bg', phoneNumber: '0888123456', password: 'secret1', confirmPassword: 'secret1'
};

let stored, record, sendMail;

beforeEach(() => {
    stored = null;
    record = null;
    mock.method(User, 'findOne', async () => stored);
    mock.method(User, 'create', async (values) => ({ id: 'new-user', ...values }));
    mock.method(EmailToken, 'create', async (values) => ({ token: TOKEN, ...values }));
    mock.method(EmailToken, 'findOne', async () => record);
    sendMail = mock.method(transporter, 'sendMail', async () => {});
    mock.method(console, 'log', () => {});
    mock.method(console, 'error', () => {});
});

afterEach(() => mock.restoreAll());

function storedUser(values = {}) {
    stored = {
        id: 'user-1', username: 'ivan', email: 'ivan@example.bg', role: 'user', isVerified: true, googleId: null, password: 'hash',
        validatePassword: async (password) => password === 'secret1',
        save: mock.fn(async () => {}),
        ...values
    };
    return stored;
}

function verification(values = {}) {
    record = {
        expiresAt: new Date(Date.now() + 1000),
        User: { isVerified: false, save: mock.fn(async () => {}) },
        destroy: mock.fn(async () => {}),
        ...values
    };
    return record;
}

const register = (changes) => request('POST', '/auth/register', { body: { ...REGISTRATION, ...changes } });
const verify = (verificationToken = TOKEN) => request('POST', '/auth/verify-email', { body: { verificationToken } });

test('AC-6 registering creates an unverified user and emails a link with the token', async () => {
    const { status, data } = await register({ role: 'admin', isVerified: true });

    assert.equal(status, 201);
    assert.deepEqual(data, { message: 'Verification email sent successfully!' });
    assert.deepEqual(User.create.mock.calls[0].arguments[0], {
        username: 'Ivan Ivanov', email: 'ivan@example.bg', password: 'secret1', phoneNumber: '0888123456'
    });
    assert.deepEqual(EmailToken.create.mock.calls[0].arguments[0], { userId: 'new-user' });

    const { to, html } = sendMail.mock.calls[0].arguments[0];
    assert.equal(to, 'ivan@example.bg');
    assert.ok(html.includes(`http://localhost:5173/verify-email?token=${TOKEN}`));
});

test('registering an existing email is refused with 409 and creates nothing', async () => {
    storedUser();
    const { status, data } = await register();

    assert.equal(status, 409);
    assert.deepEqual(data, { message: 'User already exists!' });
    assert.equal(User.create.mock.callCount(), 0);
    assert.equal(sendMail.mock.callCount(), 0);
});

test('a registration that cannot be saved answers 400', async () => {
    User.create.mock.mockImplementation(async () => { throw new Error('Phone number is taken'); });
    const { status, data } = await register();

    assert.equal(status, 400);
    assert.deepEqual(data, { message: 'Phone number is taken' });
    assert.equal(sendMail.mock.callCount(), 0);
});

for (const changes of [
    { username: 'Ivan' }, { username: 5 }, { email: 'not-an-email' }, { email: ['a@b.bg'] }, { phoneNumber: '12' }, { phoneNumber: '1234567890' },
    { password: 'short', confirmPassword: 'short' }, { password: undefined }, { confirmPassword: 'different' }
]) {
    test(`registering with ${JSON.stringify(changes)} is refused with 400`, async () => {
        const { status, data } = await register(changes);
        assert.equal(status, 400);
        assert.doesNotMatch(JSON.stringify(data), /secret1/);
        assert.equal(User.create.mock.callCount(), 0);
    });
}

test('AC-6 the link verifies the user and cannot be used again', async () => {
    const { User: user, destroy } = verification();
    const { status, data } = await verify();

    assert.equal(status, 202);
    assert.deepEqual(data, { message: 'Email verified successfully.' });
    assert.equal(EmailToken.findOne.mock.calls[0].arguments[0].where.token, TOKEN);
    assert.equal(user.isVerified, true);
    assert.equal(user.save.mock.callCount(), 1);
    assert.equal(destroy.mock.callCount(), 1);
});

test('AC-6 an expired link verifies nobody and is deleted', async () => {
    const { User: user, destroy } = verification({ expiresAt: new Date(Date.now() - 1000) });
    const { status, data } = await verify();

    assert.equal(status, 400);
    assert.deepEqual(data, { message: 'Token expired!' });
    assert.equal(user.isVerified, false);
    assert.equal(user.save.mock.callCount(), 0);
    assert.equal(destroy.mock.callCount(), 1);
});

test('AC-6 an unknown link, or one whose user is deleted, is refused with 400', async () => {
    assert.deepEqual(await verify().then(({ status, data }) => [status, data.message]), [400, 'Invalid token!']);
    verification({ User: null });
    assert.deepEqual(await verify().then(({ status, data }) => [status, data.message]), [400, 'Invalid token!']);
});

test('a verification that cannot be saved answers 400', async () => {
    const { destroy } = verification({ User: { save: async () => { throw new Error('not saved'); } } });
    assert.equal((await verify()).status, 400);
    assert.equal(destroy.mock.callCount(), 0);
});

for (const token of ['abc', 'zz'.repeat(32), 5]) {
    test(`verifying with ${JSON.stringify(token).slice(0, 8)} is refused before the database`, async () => {
        assert.equal((await verify(token)).status, 400);
        assert.equal(EmailToken.findOne.mock.callCount(), 0);
    });
}

const login = (body, options) => request('POST', '/auth/login', { body: { email: 'ivan@example.bg', password: 'secret1', ...body }, ...options });

test('signing in answers with a session and no password', async () => {
    storedUser();
    const { status, data } = await login();

    assert.equal(status, 200);
    assert.deepEqual(Object.keys(data), ['id', 'username', 'email', 'role', 'accessToken']);
});

for (const [name, values, password] of [
    ['an unknown email', null, 'secret1'], ['a wrong password', {}, 'wrong-one'], ['an unverified email', { isVerified: false }, 'secret1']
]) {
    test(`signing in with ${name} answers 401`, async () => {
        if (values) {
            storedUser(values);
        }

        const { status, data } = await login({ password });
        assert.equal(status, 401);
        assert.equal(data.accessToken, undefined);
    });
}

test('signing in without an email or a password answers 400', async () => {
    assert.equal((await login({ email: undefined })).status, 400);
    assert.equal((await login({ password: '12345' })).status, 400);
});

test('a signed-in user cannot sign in or register again', async () => {
    assert.equal((await login({}, { as: 'user' })).status, 400);
    assert.equal((await request('POST', '/auth/register', { as: 'user', body: REGISTRATION })).status, 400);
});

const google = (body = { idToken: 'google-token' }) => request('POST', '/auth/google', { body });

test('signing in with Google checks the token for this application', async () => {
    storedUser({ googleId: 'g-1' });
    const check = mock.method(OAuth2Client.prototype, 'verifyIdToken', async () => ({
        getPayload: () => ({ email: 'ivan@example.bg', email_verified: true, sub: 'g-1' })
    }));
    const { status, data } = await google();

    assert.equal(status, 200);
    assert.equal(data.id, 'user-1');
    assert.deepEqual(check.mock.calls[0].arguments[0], { idToken: 'google-token', audience: 'test-client-id' });
});

test('a Google email that is not verified is refused with 403', async () => {
    mock.method(OAuth2Client.prototype, 'verifyIdToken', async () => ({ getPayload: () => ({ email: 'ivan@example.bg', sub: 'g-1' }) }));
    assert.equal((await google()).status, 403);
});

test('a Google sign-in without a token answers 400, and an unexpected failure 401', async () => {
    assert.equal((await google({})).status, 400);

    mock.method(OAuth2Client.prototype, 'verifyIdToken', async () => ({
        getPayload: () => ({ email: 'ivan@example.bg', email_verified: true, sub: 'g-1' })
    }));
    User.findOne.mock.mockImplementation(async () => { throw new Error('connection lost'); });
    assert.equal((await google()).status, 401);
});

test('signing out makes the token useless', async () => {
    const token = createToken({ ...USERS.user, username: 'signed-out' });
    assert.equal((await request('GET', '/auth/logout', { token })).status, 204);
    assert.equal((await request('GET', '/auth/logout', { token })).status, 401);
});

test('signing out without a session answers 401', async () => {
    assert.equal((await request('GET', '/auth/logout')).status, 401);
});
