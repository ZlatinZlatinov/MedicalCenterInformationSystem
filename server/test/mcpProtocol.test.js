require('./setup');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { handleLine } = require('../../mcp-server/protocol');

const request = (method, params, id = 1) => handleLine(JSON.stringify({ jsonrpc: '2.0', id, method, params }));

test('initialize answers with the version of the client', async () => {
    const { id, result } = await request('initialize', { protocolVersion: '2025-06-18' });
    assert.equal(id, 1);
    assert.equal(result.protocolVersion, '2025-06-18');
    assert.equal(result.serverInfo.name, 'medicare');
    assert.ok(result.capabilities.tools);
});

for (const params of [undefined, { protocolVersion: '1999-01-01' }]) {
    test(`initialize with ${JSON.stringify(params)} offers the newest version`, async () => {
        assert.equal((await request('initialize', params)).result.protocolVersion, '2025-11-25');
    });
}

test('ping is answered, also with id 0', async () => {
    assert.deepEqual(await request('ping', undefined, 0), { jsonrpc: '2.0', id: 0, result: {} });
});

test('notifications get no reply, and a tool call without an id does not run', async () => {
    for (const method of ['notifications/initialized', 'notifications/cancelled', 'tools/call']) {
        assert.equal(await handleLine(JSON.stringify({ jsonrpc: '2.0', method, params: { name: 'list_doctors' } })), null);
    }
    assert.equal(await handleLine('  '), null);
});

test('tools/list offers five tools with real descriptions and closed schemas', async () => {
    const { tools } = (await request('tools/list')).result;
    assert.deepEqual(tools.map((t) => t.name), ['list_doctors', 'check_available_slots', 'list_my_appointments', 'book_appointment', 'cancel_appointment']);
    for (const tool of tools) {
        assert.ok(tool.description.length >= 20);
        assert.equal(tool.inputSchema.type, 'object');
        assert.equal(tool.inputSchema.additionalProperties, false);
        assert.deepEqual(Object.keys(tool), ['name', 'description', 'inputSchema', 'annotations']);
    }
});

test('an unknown tool is -32602 and an unknown method is -32601', async () => {
    assert.equal((await request('tools/call', { name: 'find_lecture' })).error.code, -32602);
    assert.equal((await request('tools/call')).error.code, -32602);
    assert.equal((await request('resources/list')).error.code, -32601);
});

test('AC-20 bad JSON is -32700 and a bad message is -32600', async () => {
    assert.equal((await handleLine('{oops')).error.code, -32700);
    for (const line of ['null', '5', '[]', '{}', '{"method":5,"id":1}', '{"method":"ping","id":null}']) {
        assert.equal((await handleLine(line)).error.code, -32600);
    }
});
