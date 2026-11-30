const { parseToken } = require('../server/src/utils/jwt');
const { unauthorized, forbidden } = require('../server/src/utils/errors');

// The user this server acts for: an ordinary session token, the same one the HTTP API accepts.
// Read on every call, because a token expires after 4 hours.
function getActor(token = process.env.MCP_TOKEN) {
    if (!token) {
        throw unauthorized('MCP_TOKEN is not set. Sign in to MediCare and put the access token in MCP_TOKEN.');
    }

    let actor;

    try {
        actor = parseToken(token);
    } catch {
        throw unauthorized('MCP_TOKEN is invalid or expired. Sign in again and replace it.');
    }

    if (actor.role === 'admin') {
        throw forbidden('The MCP server does not act as an administrator. Use the token of an ordinary user.');
    }

    return actor;
}

module.exports = {
    getActor
}
