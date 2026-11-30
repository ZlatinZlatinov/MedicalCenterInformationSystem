import { useCallback, useEffect, useMemo, useState } from 'react';
import { UserContext } from './contexts';
import { useToast } from '../Hooks/useToast';
import { onSessionExpired, SESSION_MESSAGE } from '../services/http';
import { GUEST, loadSession, saveSession } from '../utils/session';

function AuthProvider({ children }) {
    const { showError } = useToast();
    const [authUserData, setState] = useState(loadSession);

    // Anything without a signed-in user means "guest"
    const setAuthUserData = useCallback((newState) => {
        setState(newState?.isLoggedIn ? newState : GUEST);
    }, []);

    useEffect(() => saveSession(authUserData), [authUserData]);

    useEffect(() => onSessionExpired(() => {
        setAuthUserData(null);
        showError(SESSION_MESSAGE);
    }), [setAuthUserData, showError]);

    const contextValue = useMemo(() => ({
        authUserData,
        setAuthUserData
    }), [authUserData, setAuthUserData]);

    return (
        <UserContext.Provider value={contextValue}>{children}</UserContext.Provider>
    );
}

export default AuthProvider;
