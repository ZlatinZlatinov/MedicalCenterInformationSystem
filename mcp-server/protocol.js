const { tools } = require('./tools');
const { getActor } = require('./actor');
const { findArgumentError } = require('./validateArgs');

// The newest version comes first: it is offered to a client that asks for an unknown one.
const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2024-11-05'];

function result(id, value) {
    return { jsonrpc: '2.0', id: id, result: value };
}

function protocolError(id, code, message) {
    return { jsonrpc: '2.0', id: id, error: { code: code, message: message } };
}

// A tool result: one text part, and whether the tool failed.
function textResult(id, text, isError) {
    return result(id, { content: [{ type: 'text', text: text }], isError: isError });
}

async function callTool(id, tool, args) {
    try {
        const actor = getActor();
        const argumentError = findArgumentError(args, tool.inputSchema);

        if (argumentError) {
            return textResult(id, argumentError, true);
        }

        return textResult(id, JSON.stringify(await tool.run(actor, args)), false);
    } catch (error) {
        // The service refused: a normal result the model can read, marked isError.
        if (error.statusCode < 500) {
            return textResult(id, error.message, true);
        }

        // Only the names: the message of a database error can contain user data.
        console.error('Tool ' + tool.name + ' failed: ' + error.name);
        return textResult(id, 'Something went wrong. Please try again later.', true);
    }
}

// Decide what to answer. Return the reply, or null to answer nothing.
async function handle(msg) {
    if (!msg || typeof msg.method !== 'string' || msg.id === null) {
        return protocolError(null, -32600, 'Invalid request');
    }

    if (msg.id === undefined) {
        return null; // a notification: it has no id and gets no reply
    }

    if (msg.method === 'initialize') {
        const requested = msg.params?.protocolVersion;

        return result(msg.id, {
            protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0],
            capabilities: { tools: {} },
            serverInfo: { name: 'medicare', version: '1.0.0' },
        });
    }

    if (msg.method === 'ping') {
        return result(msg.id, {});
    }

    if (msg.method === 'tools/list') {
        return result(msg.id, {
            tools: tools.map(({ name, description, inputSchema, annotations }) => ({ name, description, inputSchema, annotations })),
        });
    }

    if (msg.method === 'tools/call') {
        const tool = tools.find((t) => t.name === msg.params?.name);

        if (!tool) {
            // A tool we never offered: the message itself is wrong, so it is a protocol error.
            return protocolError(msg.id, -32602, 'Unknown tool: ' + msg.params?.name);
        }

        return callTool(msg.id, tool, msg.params.arguments ?? {});
    }

    // Any other request we do not know.
    return protocolError(msg.id, -32601, 'Unknown method: ' + msg.method);
}

// One line from the client: the reply, or null to answer nothing.
async function handleLine(line) {
    if (!line.trim()) {
        return null;
    }

    let msg;

    try {
        msg = JSON.parse(line);
    } catch {
        return protocolError(null, -32700, 'Parse error');
    }

    return handle(msg);
}

module.exports = {
    handleLine
}
