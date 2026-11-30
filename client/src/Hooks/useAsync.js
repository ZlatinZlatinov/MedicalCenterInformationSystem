import { useCallback, useEffect, useState } from 'react';

/**
 * Loads data for a screen. Pass a function wrapped in useCallback: a new function means a new load.
 * A late answer to an older load is ignored, so changing a filter quickly cannot show the wrong list.
 */
export function useAsync(load) {
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState({ status: 'loading', data: null, error: null });

    const reload = useCallback(() => setAttempt((n) => n + 1), []);

    useEffect(() => {
        let isCurrent = true;

        setState({ status: 'loading', data: null, error: null });

        load().then(
            (data) => isCurrent && setState({ status: 'success', data, error: null }),
            (error) => isCurrent && setState({ status: 'error', data: null, error })
        );

        return () => { isCurrent = false; };
    }, [load, attempt]);

    return { ...state, reload };
}
