const END_POINT = "/api/auth";

export async function loginUser(userData) {
    const response = await fetch(import.meta.env.VITE_SERVER_URL + END_POINT + '/login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(userData)
    });

    if (response.status !== 200) {
        throw new Error("Login failed!\nWrong email or password!");
    }

    const data = await response.json();

    sessionStorage.setItem('accessToken', data.accessToken);

    return data;
}

export async function loginWithGoogle(idToken) {
    const response = await fetch(import.meta.env.VITE_SERVER_URL + END_POINT + '/google', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ idToken })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Google sign-in failed!");
    }

    sessionStorage.setItem('accessToken', data.accessToken);

    return data;
}

export async function registerUser(userData) {
    const response = await fetch(import.meta.env.VITE_SERVER_URL + END_POINT + '/register', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(userData)
    });

    const data = await response.json();

    if (response.status !== 201) {
        throw new Error(data.message);
    }
}

export async function logOutUser(accessToken) {
    const response = await fetch(import.meta.env.VITE_SERVER_URL + END_POINT + '/logout', {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
        }
    });

    if (response.status !== 204) {
        throw new Error("Logout failed!");
    }
}

export async function verifyEmail(verificationToken) {
    const response = await fetch(import.meta.env.VITE_SERVER_URL + END_POINT + '/verify-email', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ verificationToken })
    });

    if (response.status !== 202) {
        throw new Error("Email verification failed!");
    }
}