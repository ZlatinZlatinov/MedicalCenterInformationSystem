// The only file that knows the model providers. Everything else depends on this contract:
//
//   client = { name, timeoutMs, generateJson({ system, prompt, schema, signal }) => Promise<object> }
//
// generateJson throws ModelError with a code and never puts the prompt or the provider's
// response in the error. To add a provider, add one entry to PROVIDERS.

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_OLLAMA_URL = 'http://localhost:11434';

class ModelError extends Error {
    constructor(code) {
        super(`Model call failed: ${code}`);
        this.name = 'ModelError';
        this.code = code;
    }
}

async function postJson(url, headers, body, signal) {
    let response;

    try {
        response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify(body),
            signal
        });
    } catch {
        throw new ModelError('provider_error');
    }

    if (response.status === 429) {
        throw new ModelError('rate_limited');
    }

    if (!response.ok) {
        throw new ModelError('provider_error');
    }

    try {
        return await response.json();
    } catch {
        throw new ModelError('provider_error');
    }
}

function parseModelText(text) {
    try {
        return JSON.parse(text);
    } catch {
        throw new ModelError('invalid_output');
    }
}

// Hosted: text leaves the machine
function createGeminiClient(env) {
    if (!env.GEMINI_API_KEY) {
        return null;
    }

    const model = env.MODEL_NAME || DEFAULT_GEMINI_MODEL;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    return {
        name: model,
        async generateJson({ system, prompt, schema, signal }) {
            const data = await postJson(url, { 'x-goog-api-key': env.GEMINI_API_KEY }, {
                systemInstruction: { parts: [{ text: system }] },
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: {
                    responseMimeType: 'application/json',
                    responseJsonSchema: schema,
                    maxOutputTokens: 1024,
                    thinkingConfig: { thinkingLevel: 'LOW' }
                }
            }, signal);

            // No candidate when the prompt was blocked; anything but STOP is an incomplete answer
            const candidate = data?.candidates?.[0];
            if (candidate?.finishReason !== 'STOP') {
                throw new ModelError('invalid_output');
            }

            const text = (candidate.content?.parts ?? [])
                .filter((part) => !part.thought)
                .map((part) => part.text ?? '')
                .join('');

            return parseModelText(text);
        }
    };
}

// Local (for example MedGemma): text stays on the machine Ollama runs on
function createOllamaClient(env) {
    if (!env.MODEL_NAME) {
        return null;
    }

    const url = `${(env.MODEL_BASE_URL || DEFAULT_OLLAMA_URL).replace(/\/+$/, '')}/api/chat`;

    return {
        name: env.MODEL_NAME,
        async generateJson({ system, prompt, schema, signal }) {
            const data = await postJson(url, {}, {
                model: env.MODEL_NAME,
                messages: [
                    { role: 'system', content: system },
                    { role: 'user', content: prompt }
                ],
                format: schema,
                stream: false,
                options: { temperature: 0 }
            }, signal);

            return parseModelText(data?.message?.content);
        }
    };
}

const PROVIDERS = {
    gemini: createGeminiClient,
    ollama: createOllamaClient
};

// Returns null when no model is configured; the caller then uses its fallback
function createModelClient(env = process.env) {
    const provider = env.MODEL_PROVIDER || 'gemini';
    const client = Object.hasOwn(PROVIDERS, provider) ? PROVIDERS[provider](env) : null;

    if (!client) {
        return null;
    }

    const timeoutMs = Number(env.MODEL_TIMEOUT_MS);
    return { ...client, timeoutMs: timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS };
}

module.exports = {
    ModelError,
    createModelClient
}
