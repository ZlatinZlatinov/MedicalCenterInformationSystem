require('./setup');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createModelClient } = require('../src/integrations/modelClient');

const request = { system: 'SYS', prompt: 'PROMPT', schema: { type: 'object' } };
const gemini = (env = {}) => createModelClient({ GEMINI_API_KEY: 'k', ...env });
const answer = (text, finishReason = 'STOP') => ({ candidates: [{ finishReason, content: { parts: [{ text: 'hidden', thought: true }, { text }, {}] } }] });

function fakeFetch(t, body, status = 200) {
    return t.mock.method(globalThis, 'fetch', async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));
}

test('AC-12 no client without a key, a local model name, or a known provider', () => {
    assert.equal(createModelClient({}), null);
    assert.equal(createModelClient({ MODEL_PROVIDER: 'ollama' }), null);
    assert.equal(createModelClient({ MODEL_PROVIDER: 'constructor' }), null);
    assert.equal(createModelClient(), null);
});

test('AC-12 timeout comes from the environment or the default', () => {
    assert.equal(gemini().timeoutMs, 5000);
    assert.equal(gemini({ MODEL_TIMEOUT_MS: 'abc' }).timeoutMs, 5000);
    assert.equal(gemini({ MODEL_TIMEOUT_MS: '-1' }).timeoutMs, 5000);
    assert.equal(gemini({ MODEL_TIMEOUT_MS: '30000' }).timeoutMs, 30000);
});

test('AC-8 gemini request keeps the key out of the URL and reads the answer', async (t) => {
    const fetchMock = fakeFetch(t, answer('{"specialty":"Dentist"}'));
    const client = gemini();

    assert.equal(client.name, 'gemini-3.5-flash-lite');
    assert.deepEqual(await client.generateJson(request), { specialty: 'Dentist' });

    const [url, options] = fetchMock.mock.calls[0].arguments;
    assert.ok(url.endsWith('/models/gemini-3.5-flash-lite:generateContent') && !url.includes('key='));
    assert.equal(options.headers['x-goog-api-key'], 'k');
    const body = JSON.parse(options.body);
    assert.equal(body.contents[0].parts[0].text, 'PROMPT');
    assert.equal(body.systemInstruction.parts[0].text, 'SYS');
    assert.deepEqual(body.generationConfig.responseJsonSchema, request.schema);
});

test('AC-8 ollama request goes to the local server', async (t) => {
    const fetchMock = fakeFetch(t, { message: { content: '{"specialty":"NONE"}' } });
    const client = createModelClient({ MODEL_PROVIDER: 'ollama', MODEL_NAME: 'medgemma' });

    assert.deepEqual(await client.generateJson(request), { specialty: 'NONE' });
    assert.equal(fetchMock.mock.calls[0].arguments[0], 'http://localhost:11434/api/chat');

    await createModelClient({ MODEL_PROVIDER: 'ollama', MODEL_NAME: 'm', MODEL_BASE_URL: 'http://host:1/' }).generateJson(request).catch(() => {});
    assert.equal(fetchMock.mock.calls[1].arguments[0], 'http://host:1/api/chat');
});

for (const [name, body, status, code] of [
    ['429', {}, 429, 'rate_limited'], ['500', {}, 500, 'provider_error'], ['wrong key', {}, 400, 'provider_error'],
    ['body that is not JSON', 'oops', 200, 'provider_error'], ['blocked prompt', { promptFeedback: {} }, 200, 'invalid_output'],
    ['cut off answer', answer('{"spec', 'MAX_TOKENS'), 200, 'invalid_output'], ['answer that is not JSON', answer('Dentist'), 200, 'invalid_output'],
    ['no content', { candidates: [{ finishReason: 'STOP' }] }, 200, 'invalid_output'],
]) {
    test(`AC-12 gemini ${name} -> ${code}`, async (t) => {
        fakeFetch(t, body, status);
        await assert.rejects(gemini().generateJson(request), { name: 'ModelError', code });
    });
}

test('AC-12 a network error does not leak the prompt', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => { throw new Error('PROMPT'); });
    await assert.rejects(gemini().generateJson(request), (error) => error.code === 'provider_error' && !error.stack.includes('PROMPT'));
});
