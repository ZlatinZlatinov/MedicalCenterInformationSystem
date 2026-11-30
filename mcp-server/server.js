require('./env');

const readline = require('node:readline');
const { handleLine } = require('./protocol');

// Print one reply as one line of JSON on stdout.
function send(reply) {
  process.stdout.write(JSON.stringify(reply) + '\n');
}

const lines = readline.createInterface({ input: process.stdin });

// One message at a time, in the order they arrive. Messages are not logged: they hold user data.
let queue = Promise.resolve();

lines.on('line', (line) => {
  queue = queue.then(async () => {
    const reply = await handleLine(line);
    if (reply) send(reply);
  });
});

// The client closed stdin: finish what has arrived and stop. The open database pool would
// keep the process alive otherwise.
lines.on('close', () => {
  queue.finally(() => process.stdout.write('', () => process.exit(0)));
});
