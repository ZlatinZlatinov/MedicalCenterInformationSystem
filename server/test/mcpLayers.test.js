const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', '..', 'mcp-server');

// One set of rules, two front doors: nothing here may reach past the services
const ALLOWED = [/^node:/, /^\.\/[\w]+$/, /^\.\.\/server\/src\/services\/\w+$/, /^\.\.\/server\/src\/utils\/(jwt|errors)$/];

for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.js'))) {
    test(`mcp-server/${file} requires only services, the token parser and its own files`, () => {
        const text = fs.readFileSync(path.join(dir, file), 'utf8');
        const required = [...text.matchAll(/(?:require|import)\s*\(\s*['"`]([^'"`]+)/g)].map((match) => match[1]);

        assert.ok(required.every((name) => ALLOWED.some((rule) => rule.test(name))), required.join(', '));
        assert.doesNotMatch(text, /sequelize\.|\.query\(|createRequire\([^)]*\)\)\('(?!dotenv')/);
    });
}
