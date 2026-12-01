const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const spec = fs.readFileSync(path.join(root, 'SPEC.md'), 'utf8');
const criteria = [...spec.matchAll(/^- \[(AC-\d+)\]/gm)].map((match) => match[1]);

const titles = ['server/test', 'server/test-db', 'client/test', 'client/e2e']
    .flatMap((dir) => fs.globSync(`${dir}/*.{test,spec}.js`, { cwd: root }))
    .flatMap((file) => [...fs.readFileSync(path.join(root, file), 'utf8').matchAll(/\btest(?:\.fail)?\(\s*['"`](.*)/g)])
    .map((match) => match[1]);
const proven = new Set(titles.flatMap((title) => title.match(/\bAC-\d+\b/g) ?? []));

test('SPEC.md has criteria and no id twice', () => {
    assert.ok(criteria.length > 0);
    assert.equal(new Set(criteria).size, criteria.length);
});

for (const id of criteria) {
    test(`the criterion ${id} is named in the title of a test`, () => assert.ok(proven.has(id)));
}

test('the titles name only criteria of SPEC.md', () => {
    assert.deepEqual([...proven].filter((id) => !criteria.includes(id)), []);
});
