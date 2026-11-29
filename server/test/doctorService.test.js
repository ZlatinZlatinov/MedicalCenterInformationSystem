require('./setup');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Doctor = require('../src/models/Doctor');
const { getDoctorsByFilters } = require('../src/services/doctorService');

for (const filters of [undefined, { specialty: 'Dentist' }, { department: 'Dentistry' }]) {
    test(`AC-7 only active doctors are listed for ${JSON.stringify(filters)}`, async (t) => {
        const findAll = t.mock.method(Doctor, 'findAll', async () => []);
        await getDoctorsByFilters(filters);
        assert.deepEqual(findAll.mock.calls[0].arguments[0].where, { isActive: true });
    });
}
