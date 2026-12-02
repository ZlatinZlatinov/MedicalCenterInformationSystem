require('./setup');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Doctor = require('../src/models/Doctor');
const { requireUser, requireRole, isAdmin, getDoctorForUser } = require('../src/services/authorization');

const ACTOR = { id: 'u', role: 'doctor' };

for (const actor of [undefined, null, {}, { role: 'admin' }]) {
    test(`an actor ${JSON.stringify(actor)} is refused with 401`, () => {
        assert.throws(() => requireUser(actor), { statusCode: 401 });
        assert.throws(() => requireRole(actor, 'admin'), { statusCode: 401 });
    });
}

test('a signed-in actor is returned', () => assert.equal(requireUser(ACTOR), ACTOR));

test('one of several roles is enough', () => assert.equal(requireRole(ACTOR, 'admin', 'doctor'), ACTOR));

test('another role is refused with 403', () => {
    assert.throws(() => requireRole(ACTOR, 'admin', 'nurse'), { statusCode: 403 });
});

test('only the role admin is an administrator', () => {
    assert.equal(isAdmin({ id: 'u', role: 'admin' }), true);
    assert.equal(isAdmin(ACTOR), false);
    assert.equal(isAdmin(undefined), false);
});

test('the doctor profile is searched by the user', async (t) => {
    const findOne = t.mock.method(Doctor, 'findOne', async () => ({ id: 3 }));
    assert.deepEqual(await getDoctorForUser('u'), { id: 3 });
    assert.deepEqual(findOne.mock.calls[0].arguments[0].where, { userId: 'u' });
});
