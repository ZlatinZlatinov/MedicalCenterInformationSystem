require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const User = require('../src/models/User');
const { findUserById, findUserByEmail, createUser, updateUser, deleteUser } = require('../src/services/userServices');

const OWNER = { id: 'u-1', role: 'user' };
const OTHER = { id: 'u-2', role: 'doctor' };
const ADMIN = { id: 'u-3', role: 'admin' };
let stored;

beforeEach(() => {
    stored = { id: 'u-1' };
    mock.method(User, 'findByPk', async () => stored);
    mock.method(User, 'findOne', async () => stored);
    mock.method(User, 'create', async (values) => values);
    mock.method(User, 'update', async () => [1]);
    mock.method(User, 'destroy', async () => 1);
});

afterEach(() => mock.restoreAll());

for (const actor of [OWNER, ADMIN]) {
    test(`a profile is read, changed and deleted as ${actor.role}`, async () => {
        assert.equal(await findUserById(actor, 'u-1'), stored);
        assert.deepEqual(User.findByPk.mock.calls[0].arguments, ['u-1', { attributes: { exclude: ['password'] } }]);

        await updateUser(actor, 'u-1', { username: 'New name' });
        assert.deepEqual(User.update.mock.calls[0].arguments, [{ username: 'New name' }, { where: { id: 'u-1' } }]);

        await deleteUser(actor, 'u-1');
        assert.deepEqual(User.destroy.mock.calls[0].arguments, [{ where: { id: 'u-1' } }]);
    });
}

for (const [actor, statusCode] of [[OTHER, 403], [undefined, 401]]) {
    test(`another's profile is refused with ${statusCode} and nothing changes`, async () => {
        await assert.rejects(findUserById(actor, 'u-1'), { statusCode });
        await assert.rejects(updateUser(actor, 'u-1', { username: 'Hacked' }), { statusCode });
        await assert.rejects(deleteUser(actor, 'u-1'), { statusCode });

        for (const method of ['findByPk', 'update', 'destroy']) {
            assert.equal(User[method].mock.callCount(), 0);
        }
    });
}

test('a missing profile is 404', async () => {
    stored = null;
    await assert.rejects(findUserById(OWNER, 'u-1'), { statusCode: 404 });
});

test('role, verification, password and email cannot be changed in the profile', async () => {
    await updateUser(OWNER, 'u-1', { phoneNumber: '0888123456', role: 'admin', isVerified: true, password: 'x', email: 'x@y.bg', googleId: 'g' });
    assert.deepEqual(User.update.mock.calls[0].arguments[0], { phoneNumber: '0888123456' });
});

test('a user is created with the given values and searched by email', async () => {
    assert.deepEqual(await createUser({ email: 'a@b.bg' }), { email: 'a@b.bg' });
    await findUserByEmail('a@b.bg');
    assert.deepEqual(User.findOne.mock.calls[0].arguments, [{ where: { email: 'a@b.bg' } }]);
});
