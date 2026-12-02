require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { transporter } = require('../src/config/mail');
const { parseToken } = require('../src/utils/jwt');
const EmailToken = require('../src/models/EmailToken');
const User = require('../src/models/User');
const { loginUser, loginWithGoogle, logOutUser, registerUser, verifyEmail } = require('../src/services/authService');

const EMAIL = 'ivan@example.bg';
let stored, record;

beforeEach(() => {
    stored = null;
    record = null;
    mock.method(User, 'findOne', async () => stored);
    mock.method(User, 'create', async (values) => ({ id: 'new-user', ...values }));
    mock.method(EmailToken, 'create', async () => ({ token: 'email-token' }));
    mock.method(EmailToken, 'findOne', async () => record);
    mock.method(transporter, 'sendMail', async () => {});
    mock.method(console, 'log', () => {});
});

afterEach(() => mock.restoreAll());

function storedUser(values = {}) {
    stored = User.build({ id: 'user-1', username: 'ivan', email: EMAIL, role: 'user', isVerified: true, password: 'local-hash', ...values });
    stored.save = mock.fn(async () => stored);
    stored.validatePassword = async (password) => password === 'secret1';
    return stored;
}

const googleClient = (payload) => ({ verifyIdToken: mock.fn(async () => ({ getPayload: () => payload })) });
const googleUser = (values) => googleClient({ email: EMAIL, email_verified: true, sub: 'g-1', name: 'Ivan Ivanov', ...values });

async function assertGoogleRefused(client, statusCode, idToken = 'id-token') {
    await assert.rejects(loginWithGoogle(idToken, client), { statusCode });
    assert.equal(User.create.mock.callCount(), 0);
    assert.equal(stored?.save.mock.callCount() ?? 0, 0);
}

test('signing in returns the user and a token for the same user', async () => {
    storedUser({ role: 'doctor' });
    const { accessToken, ...user } = await loginUser(EMAIL, 'secret1');

    assert.deepEqual(user, { id: 'user-1', username: 'ivan', email: EMAIL, role: 'doctor' });
    const { id, email, role, userName } = parseToken(accessToken);
    assert.deepEqual({ id, email, role, userName }, { id: 'user-1', email: EMAIL, role: 'doctor', userName: 'ivan' });
    assert.deepEqual(User.findOne.mock.calls[0].arguments[0].where, { email: EMAIL });
});

test('an unknown email and a wrong password give the same message', async () => {
    await assert.rejects(loginUser(EMAIL, 'secret1'), { message: 'Wrong email or password!' });
    storedUser();
    await assert.rejects(loginUser(EMAIL, 'wrong'), { message: 'Wrong email or password!' });
});

test('a user whose email is not verified cannot sign in', async () => {
    storedUser({ isVerified: false });
    await assert.rejects(loginUser(EMAIL, 'secret1'), { message: 'Please verify your email!' });
});

test('an unverified account is not revealed to somebody without the password', { todo: 'B10, todo 10.7' }, async () => {
    storedUser({ isVerified: false });
    await assert.rejects(loginUser(EMAIL, 'wrong'), { message: 'Wrong email or password!' });
});

test('a Google sign-in without a token is refused', async () => {
    await assert.rejects(loginWithGoogle(''), { message: 'Google ID token is required!' });
});

test('a token that is not for this application is refused with 401', async () => {
    storedUser();
    await assertGoogleRefused({ verifyIdToken: async () => { throw new Error('Wrong recipient'); } }, 401);
});

for (const payload of [undefined, { sub: 'g-1', email_verified: true }]) {
    test(`a Google payload ${JSON.stringify(payload)} is refused with 400`, () => assertGoogleRefused(googleClient(payload), 400));
}

test('a Google email that is not verified links nothing and creates nobody', async () => {
    storedUser();
    await assertGoogleRefused(googleUser({ email_verified: false }), 403);
    assert.equal(stored.googleId, undefined);
});

test('the first Google sign-in links the account with the same email and keeps its password', async () => {
    const user = storedUser();
    const { id } = await loginWithGoogle('id-token', googleUser());

    assert.equal(id, 'user-1');
    assert.equal(user.googleId, 'g-1');
    assert.equal(user.password, 'local-hash');
    assert.equal(user.save.mock.callCount(), 1);
    assert.equal(User.create.mock.callCount(), 0);
});

test('both ways of signing in give the same session', async () => {
    storedUser();
    const { accessToken: first, ...local } = await loginUser(EMAIL, 'secret1');
    const { accessToken: second, ...google } = await loginWithGoogle('id-token', googleUser());
    const claims = (token) => { const { id, email, role, userName } = parseToken(token); return { id, email, role, userName }; };

    assert.deepEqual(google, local);
    assert.deepEqual(claims(second), claims(first));
});

test('linking an account that nobody verified removes its password, because somebody else may have set it', async () => {
    const user = storedUser({ isVerified: false });
    await loginWithGoogle('id-token', googleUser());

    assert.equal(user.isVerified, true);
    assert.equal(user.password, null);
    delete user.validatePassword;
    await assert.rejects(loginUser(EMAIL, 'secret1'), { message: 'Wrong email or password!' });
});

test('a linked account is not saved again', async () => {
    const user = storedUser({ googleId: 'g-1' });
    await loginWithGoogle('id-token', googleUser());
    assert.equal(user.save.mock.callCount(), 0);
});

test('a linked account refuses another Google ID', { todo: 'B11, todo 10.8' }, async () => {
    storedUser({ googleId: 'g-1' });
    await assert.rejects(loginWithGoogle('id-token', googleUser({ sub: 'g-2' })));
});

for (const [name, username] of [['Ivan Ivanov', 'Ivan Ivanov'], [undefined, 'ivan']]) {
    test(`a new Google user is called ${username}, has no password and is verified`, async () => {
        const { id, role } = await loginWithGoogle('id-token', googleUser({ name }));

        assert.deepEqual({ id, role }, { id: 'new-user', role: 'user' });
        assert.deepEqual(User.create.mock.calls[0].arguments[0], {
            username, email: EMAIL, password: null, googleId: 'g-1', provider: 'google', isVerified: true, role: 'user', phoneNumber: null
        });
    });
}

test('registration refuses an existing email with 409 and sends no email', async () => {
    storedUser();
    await assert.rejects(registerUser({ email: EMAIL }), { statusCode: 409, message: 'User already exists!' });
    assert.equal(User.create.mock.callCount(), 0);
    assert.equal(transporter.sendMail.mock.callCount(), 0);
});

test('AC-6 registration takes only the fields of the form and gives no session', async () => {
    const result = await registerUser({ username: 'Ivan', email: EMAIL, password: 'secret1', phoneNumber: '0888123456', role: 'admin', isVerified: true });

    assert.equal(result, undefined);
    assert.deepEqual(User.create.mock.calls[0].arguments[0], { username: 'Ivan', email: EMAIL, password: 'secret1', phoneNumber: '0888123456' });
    assert.match(transporter.sendMail.mock.calls[0].arguments[0].html, /verify-email\?token=email-token/);
});

test('registration does not write the email address to the log', { todo: 'B6, todo 10.4' }, async () => {
    await registerUser({ username: 'Ivan', email: EMAIL, password: 'secret1', phoneNumber: '0888123456' });
    assert.doesNotMatch(JSON.stringify(console.log.mock.calls.map((call) => call.arguments)), /ivan@example/);
});

const verification = (secondsLeft, user = { isVerified: false, save: mock.fn(async () => {}) }) => {
    record = { expiresAt: new Date(Date.now() + secondsLeft * 1000), User: user, destroy: mock.fn(async () => {}) };
    return record;
};

test('AC-6 verifying sets isVerified and deletes the token', async () => {
    const { User: user, destroy } = verification(60);
    await verifyEmail('email-token');

    assert.equal(user.isVerified, true);
    assert.equal(user.save.mock.callCount(), 1);
    assert.equal(destroy.mock.callCount(), 1);
});

test('AC-6 an expired token is deleted and verifies nobody', async () => {
    const { User: user, destroy } = verification(-1);
    await assert.rejects(verifyEmail('email-token'), { statusCode: 400, message: 'Token expired!' });

    assert.equal(user.isVerified, false);
    assert.equal(user.save.mock.callCount(), 0);
    assert.equal(destroy.mock.callCount(), 1);
});

test('AC-6 an unknown token, or one of a deleted user, is refused', async () => {
    await assert.rejects(verifyEmail('email-token'), { statusCode: 400, message: 'Invalid token!' });
    verification(60, null);
    await assert.rejects(verifyEmail('email-token'), { statusCode: 400, message: 'Invalid token!' });
});

test('a token is refused after signing out', async () => {
    storedUser();
    const { accessToken } = await loginUser(EMAIL, 'secret1');
    await logOutUser(accessToken);
    assert.throws(() => parseToken(accessToken), { message: 'Token is blacklisted!' });
});
