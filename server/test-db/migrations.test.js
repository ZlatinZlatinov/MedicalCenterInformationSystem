const { sequelize, migrate, seed, resetDatabase } = require('./setup');
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { getDoctorsByFilters } = require('../src/services/doctorService');

const files = fs.readdirSync(path.join(__dirname, '../src/migrations')).sort();

const ran = async () => (await sequelize.query('SELECT name FROM SequelizeMeta ORDER BY name'))[0].map(({ name }) => name);

before(resetDatabase);

test('the migrations are numbered without gaps and all of them run on an empty database', async () => {
    assert.deepEqual(files.map((file) => Number(file.slice(0, 3))), files.map((file, i) => i + 1));
    assert.deepEqual(await ran(), files);
});

test('each column of each model exists in the migrated tables', async () => {
    const missing = [];

    for (const model of Object.values(sequelize.models)) {
        const columns = await sequelize.getQueryInterface().describeTable(model.getTableName());

        for (const { field } of Object.values(model.getAttributes())) {
            if (!columns[field]) {
                missing.push(`${model.name}.${field}`);
            }
        }
    }

    assert.ok(Object.keys(sequelize.models).length >= 11);
    assert.deepEqual(missing, []);
});

test('all migrations can be undone and run again', async () => {
    migrate('db:migrate:undo:all');
    assert.deepEqual(await ran(), []);
    migrate();
    assert.deepEqual(await ran(), files);
});

test('AC-10 AC-11 the seeded doctors are listed with their fields, and a deleted doctor is not', async () => {
    seed();
    const doctors = await getDoctorsByFilters();

    assert.ok(doctors.length >= 2);
    for (const { username, specialty, department, profilePicture } of doctors) {
        assert.ok(username && specialty && department && profilePicture);
    }

    const [{ doctorId }] = doctors;
    await sequelize.query('DELETE FROM doctors WHERE id = ?', { replacements: [doctorId] });
    assert.deepEqual((await getDoctorsByFilters()).map((doctor) => doctor.doctorId).sort(), doctors.slice(1).map((doctor) => doctor.doctorId).sort());
});
