require('./setup');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createToken } = require('../src/utils/jwt');

const root = path.join(__dirname, '..', '..');
const token = createToken({ id: 'patient-1', email: 'p@example.bg', role: 'user', username: 'p' });

// Starts the real process. The database of setup.js does not exist, so nothing real is reached.
function run(messages, env) {
    return new Promise((resolve) => {
        const child = spawn(process.execPath, ['mcp-server/server.js'], { cwd: root, env: { ...process.env, ...env } });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (chunk) => { stdout += chunk; });
        child.stderr.on('data', (chunk) => { stderr += chunk; });
        child.on('close', (code) => resolve({ code, stderr, lines: stdout.split('\n').filter(Boolean) }));
        child.stdin.end(messages.map((m) => (typeof m === 'string' ? m : JSON.stringify(m)) + '\n').join(''));
    });
}

test('AC-20 only JSON-RPC reaches stdout, in order, and the server survives bad input and a missing database', async () => {
    const { code, lines, stderr } = await run([
        { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } },
        { jsonrpc: '2.0', method: 'notifications/initialized' },
        '{oops',
        { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_doctors' } },
        { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'cancel_appointment', arguments: { appointmentId: 1, reason: 'private reason' } } },
        { jsonrpc: '2.0', id: 4, method: 'ping' }
    ], { NODE_ENV: 'development', MCP_TOKEN: token });

    const replies = lines.map((line) => JSON.parse(line));
    assert.deepEqual(replies.map((r) => r.id), [1, null, 2, 3, 4]);
    assert.equal(replies[2].result.isError, true);
    assert.equal(code, 0);
    assert.doesNotMatch(stderr, /private reason|patient-1|SELECT/);
    assert.ok(!stderr.includes(token));
});

test('AC-20 the arguments of a call are not logged and a refused call keeps the server running', async () => {
    const { lines, stderr } = await run([
        { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_doctors' } },
        { jsonrpc: '2.0', id: 2, method: 'ping' }
    ], { MCP_TOKEN: 'abc' });

    assert.match(JSON.parse(lines[0]).result.content[0].text, /invalid or expired/);
    assert.deepEqual(JSON.parse(lines[1]).result, {});
    assert.equal(stderr, '');
});
