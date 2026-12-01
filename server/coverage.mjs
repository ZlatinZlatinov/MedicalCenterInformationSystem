// Runs the tests and measures coverage of the server, the MCP server and the client.
// Fails if a test fails, a service is under 100 %, or the whole is under 80 %.
// --server: only the server tests and the gate of the services, without a browser.
import { spawnSync } from 'node:child_process';
import { globSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { CoverageReport } from 'monocart-coverage-reports';

const SERVICES = { min: 100, of: /^server\/src\/services\// };
const OVERALL = { min: 80 };
const METRICS = ['lines', 'branches', 'functions'];

// Scripts that change a database; migrations and the seed run in test:db
const NOT_COUNTED = /^server\/src\/(migrations\/|utils\/(seedDatabase|dbSync)\.js)/;

const root = path.join(import.meta.dirname, '..');
const raw = path.join(root, 'coverage', 'raw');
const serverOnly = process.argv.includes('--server');

process.chdir(root);
rmSync('coverage', { recursive: true, force: true });

function run(command, args, cwd, env) {
    const { status, error } = spawnSync(command, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });

    if (error || status !== 0) {
        console.error(`\nNo coverage: "${command} ${args.join(' ')}" failed.`, error?.message ?? '');
        process.exit(1);
    }
}

run(process.execPath, ['--test', '--test-reporter=dot', 'test/**/*.test.js'], 'server', { NODE_V8_COVERAGE: path.join(raw, 'server') });

if (!serverOnly) {
    // The contrast tests fail on purpose (todo 9.11). They still run in test:e2e
    run('npx', ['playwright', 'test', '--grep-invert', 'axe contrast'], 'client', { CLIENT_COVERAGE: path.join(raw, 'client') });
}

// The browser gives a URL, the source map a folder named after the host: localhost-5199/src/…
const CLIENT_URL = /^(?:http:\/\/)?localhost[:-]\d+\/(src\/[^?]+\.jsx?)/;
const fromRoot = (file) => path.relative(root, file.replace(/^file:\/\//, '')).split(path.sep).join('/');

// Where a measured file is, from the root; null if it is not part of the code
function toSource(url) {
    const source = CLIENT_URL.test(url) ? `client/${url.match(CLIENT_URL)[1]}` : fromRoot(url);

    return /^(server\/(src\/|index\.js)|mcp-server\/|client\/src\/).*/.test(source) && !NOT_COUNTED.test(source) ? source : null;
}

const report = new CoverageReport({
    name: 'MediCare',
    outputDir: path.join(root, 'coverage', 'report'),
    baseDir: root,
    reports: ['v8', 'json-summary'],
    logging: 'error',
    entryFilter: ({ url }) => toSource(url) !== null,
    // A module of the client has only its file name in the source map
    sourcePath: (file, { distFile }) => (CLIENT_URL.test(distFile ?? '') ? toSource(distFile) : file)
});

await report.addFromDir(path.join(raw, 'server'));

if (!serverOnly) {
    for (const file of readdirSync(path.join(raw, 'client'))) {
        await report.add(JSON.parse(readFileSync(path.join(raw, 'client', file), 'utf8')));
    }
}

// Without this, a file that no test loads would be left out instead of counted as 0 %
const expected = globSync(['server/index.js', 'server/src/**/*.js', 'mcp-server/*.js', ...(serverOnly ? [] : ['client/src/**/*.{js,jsx}'])])
    .filter((file) => toSource(path.join(root, file)));

await report.add(expected.filter((file) => !file.startsWith('client/')).map((file) => ({
    url: `file://${path.join(root, file)}`, source: readFileSync(file, 'utf8'), empty: true
})));

const { summary, files } = await report.generate();
const problems = [];

const unseen = expected.filter((file) => !files.some(({ sourcePath }) => sourcePath === file));
for (const file of unseen) {
    problems.push(`${file} is not in the report`);
}

const check = (name, values, min) => {
    for (const metric of METRICS) {
        const { pct, covered, total } = values[metric];

        if (total > 0 && pct < min) {
            problems.push(`${name}: ${metric} ${pct} % (${covered} of ${total}), must be ${min} %`);
        }
    }
};

const services = files.filter(({ sourcePath }) => SERVICES.of.test(sourcePath));
const line = (name, values) => console.log(`${name.padEnd(34)} ${METRICS.map((m) => `${m} ${String(values[m].pct).padStart(6)}`).join('   ')}`);

console.log('');
for (const file of files.toSorted((a, b) => a.sourcePath.localeCompare(b.sourcePath))) {
    if (SERVICES.of.test(file.sourcePath)) {
        line(file.sourcePath.replace('server/src/', ''), file.summary);
        check(file.sourcePath, file.summary, SERVICES.min);
    }
}

if (services.length === 0) {
    problems.push('no service was measured');
}

line(serverOnly ? 'server and MCP' : 'everything', summary);

if (!serverOnly) {
    check('everything', summary, OVERALL.min);
}

console.log('\nDetails: coverage/report/index.html');

if (problems.length > 0) {
    console.error(`\nCoverage is not enough:\n  ${problems.join('\n  ')}`);
    process.exitCode = 1;
}
