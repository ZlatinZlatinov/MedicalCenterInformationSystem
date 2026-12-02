const MATCHES_TYPE = {
    string: (value) => typeof value === 'string',
    integer: (value) => Number.isSafeInteger(value),
    boolean: (value) => typeof value === 'boolean'
};

// A real date: 2026-02-30 matches the pattern, but does not survive the round trip
function isRealDate(value) {
    const date = new Date(`${value}T00:00:00Z`);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(date) && date.toISOString().startsWith(value);
}

function isValid(value, rule) {
    return MATCHES_TYPE[rule.type](value)
        && (!rule.enum || rule.enum.includes(value))
        && (rule.minimum === undefined || value >= rule.minimum)
        && (rule.maxLength === undefined || value.length <= rule.maxLength)
        && (!rule.pattern || new RegExp(rule.pattern).test(value))
        && (rule.format !== 'date' || isRealDate(value));
}

// Checks the arguments against the part of JSON Schema that the tools use.
// Returns a sentence about the first problem, or null.
function findArgumentError(args, schema) {
    if (!args || typeof args !== 'object' || Array.isArray(args)) {
        return 'The arguments must be an object.';
    }

    for (const name of schema.required ?? []) {
        if (args[name] === undefined) {
            return `The argument "${name}" is required.`;
        }
    }

    for (const [name, value] of Object.entries(args)) {
        if (!Object.hasOwn(schema.properties, name)) {
            return `There is no argument "${name}".`;
        }

        if (!isValid(value, schema.properties[name])) {
            return `The argument "${name}" is not valid. Expected: ${schema.properties[name].description}`;
        }
    }

    return null;
}

module.exports = {
    findArgumentError
}
