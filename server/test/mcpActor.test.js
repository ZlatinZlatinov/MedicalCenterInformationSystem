require('./setup');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { createToken } = require('../src/utils/jwt');
const { getActor } = require('../../mcp-server/actor');

const USER = { id: 'patient-1', email: 'p@example.bg', role: 'user', username: 'p' };

for (const role of ['user', 'doctor', 'nurse']) {
    test(`a session token of a ${role} gives the same user as over HTTP`, () => {
        const actor = getActor(createToken({ ...USER, role }));
        assert.equal(actor.id, 'patient-1');
        assert.equal(actor.role, role);
    });
}

const BAD_TOKENS = {
    missing: ['', 401],
    malformed: ['abc', 401],
    'signed with another key': [jwt.sign(USER, 'other'), 401],
    expired: [jwt.sign({ ...USER, exp: 1 }, 'test-secret'), 401],
    admin: [createToken({ ...USER, role: 'admin' }), 403]
};

for (const [name, [token, statusCode]] of Object.entries(BAD_TOKENS)) {
    test(`AC-18 a token that is ${name} is refused and not repeated in the message`, () => {
        assert.throws(() => getActor(token), (error) => {
            assert.equal(error.statusCode, statusCode);
            assert.ok(!token || !error.message.includes(token));
            return true;
        });
    });
}
