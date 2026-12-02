// The same rules as the server. The server decides; these only save a round trip.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function required(values, labels) {
    const errors = {};

    for (const [name, label] of Object.entries(labels)) {
        if (!String(values[name] ?? '').trim()) {
            errors[name] = `${label} is required.`;
        }
    }

    return errors;
}

export function email(values) {
    return EMAIL.test(values.email.trim()) ? {} : { email: 'Enter an email address like name@example.com.' };
}

export function password(values) {
    return values.password.length >= 6 ? {} : { password: 'The password must have at least 6 characters.' };
}
