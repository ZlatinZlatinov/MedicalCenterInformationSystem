// Must be required first: it prepares the process before any service is loaded.
const path = require('node:path');
const { createRequire } = require('node:module');

const serverDir = path.join(__dirname, '..', 'server');

// stdout belongs to the protocol. The services, Sequelize and dotenv print with console.log, and
// SQL contains user data, so this output is dropped. console.error (stderr) still works.
console.log = console.info = console.debug = () => {};
process.env.DOTENV_CONFIG_QUIET = 'true';

// A client may pass an unset variable as '' or as its own placeholder; then server/.env decides
if (['', '$MCP_TOKEN', '${MCP_TOKEN}'].includes(process.env.MCP_TOKEN)) {
    Reflect.deleteProperty(process.env, 'MCP_TOKEN');
}

// The server starts from the root folder, so server/.env is named by its full path
createRequire(path.join(serverDir, 'package.json'))('dotenv').config({ path: path.join(serverDir, '.env') });
