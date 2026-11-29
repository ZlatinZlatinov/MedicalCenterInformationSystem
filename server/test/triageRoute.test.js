require('./setup');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const session = require('../src/middlewares/session');
const { hasUser } = require('../src/middlewares/guard');
const { triageController } = require('../src/controllers/triageController');
const { createToken } = require('../src/utils/jwt');
const Specialties = require('../src/models/Specialties');
const TriageLog = require('../src/models/TriageLog');

const RASH = 'An itchy rash on my arm for a week';
const token = createToken({ id: 'user-1', email: 'p@example.bg', role: 'user', username: 'p' });
let server;

before(async () => {
    const app = express();
    app.use(express.json());
    app.use(session());
    app.use('/api/triage', hasUser(), triageController);
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
});

after(() => server.close());

async function post(body, withToken = true) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/triage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(withToken && { Authorization: `Bearer ${token}` }) },
        body: JSON.stringify(body)
    });
    return { status: response.status, data: await response.json() };
}

test('AC-14 POST /api/triage without a token is 401', async () => {
    assert.equal((await post({ symptoms: RASH }, false)).status, 401);
});

for (const symptoms of [undefined, 5, ['a'.repeat(20)], 'short', 'x'.repeat(501)]) {
    test(`AC-8 POST /api/triage refuses ${JSON.stringify(symptoms)?.slice(0, 12)} with 400`, async () => {
        const { status, data } = await post({ symptoms });
        assert.equal(status, 400);
        assert.equal(typeof data.message, 'string');
    });
}

test('AC-12 POST /api/triage answers 200 from the fallback without a key', async (t) => {
    t.mock.method(Specialties, 'findAll', async () => [{ id: 5, name: 'Dermatologist' }]);
    t.mock.method(TriageLog, 'create', async () => {});
    const { status, data } = await post({ symptoms: RASH });

    assert.equal(status, 200);
    assert.equal(data.source, 'fallback');
    assert.deepEqual(data.specialty, { id: 5, name: 'Dermatologist' });
});

test('POST /api/triage hides database errors behind a readable 500', async (t) => {
    t.mock.method(Specialties, 'findAll', async () => { throw new Error('SELECT secret'); });
    const { status, data } = await post({ symptoms: RASH });

    assert.equal(status, 500);
    assert.match(data.message, /try again later/);
});
