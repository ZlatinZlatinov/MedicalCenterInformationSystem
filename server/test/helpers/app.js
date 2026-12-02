// The real router of the server, without a database: a test replaces the models it needs
const { before, after } = require('node:test');
const express = require('express');
const session = require('../../src/middlewares/session');
const { routes } = require('../../src/config/routes');
const { createToken } = require('../../src/utils/jwt');

const USERS = {
    user: { id: '11111111-1111-4111-8111-111111111111', email: 'patient@example.bg', role: 'user', username: 'patient' },
    doctor: { id: '22222222-2222-4222-8222-222222222222', email: 'doctor@example.bg', role: 'doctor', username: 'doctor' },
    nurse: { id: '33333333-3333-4333-8333-333333333333', email: 'nurse@example.bg', role: 'nurse', username: 'nurse' },
    admin: { id: '44444444-4444-4444-8444-444444444444', email: 'admin@example.bg', role: 'admin', username: 'admin' }
};

// Starts the app for a test file. request('GET', '/doctor', { as: 'user', body }) → { status, data, headers }
function startApp() {
    let server;

    before(async () => {
        const app = express();
        app.use(express.json());
        app.use(session());
        app.use('/api', routes);
        server = app.listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
    });

    after(() => {
        server.closeAllConnections();
        server.close();
    });

    return async function request(method, path, { as, token, body, headers } = {}) {
        const bearer = token ?? (as && createToken(USERS[as]));
        const isForm = body instanceof FormData;
        const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
            method,
            headers: {
                ...(body && !isForm && { 'Content-Type': 'application/json' }),
                ...(bearer && { Authorization: `Bearer ${bearer}` }),
                ...headers
            },
            body: isForm ? body : body && JSON.stringify(body)
        });
        const text = await response.text();
        const isJson = response.headers.get('content-type')?.includes('json');

        return { status: response.status, headers: response.headers, data: isJson ? JSON.parse(text) : text };
    };
}

module.exports = { startApp, USERS };
