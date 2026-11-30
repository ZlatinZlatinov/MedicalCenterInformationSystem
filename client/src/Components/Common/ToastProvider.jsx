import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircleCheck, TriangleAlert, X } from 'lucide-react';
import { ToastContext } from '../../Contexts/contexts';

const SUCCESS_MS = 8000;

function Toast({ toast, onClose }) {
    const [isPaused, setIsPaused] = useState(false);
    const isError = toast.type === 'error';

    // Success closes by itself, but not while it is being read. Errors stay until closed.
    useEffect(() => {
        if (isError || isPaused) {
            return;
        }

        const timer = setTimeout(() => onClose(toast.id), SUCCESS_MS);
        return () => clearTimeout(timer);
    }, [toast.id, isError, isPaused, onClose]);

    return (
        <div
            className={`toast toast-${toast.type}`}
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocus={() => setIsPaused(true)}
            onBlur={() => setIsPaused(false)}
        >
            {isError ? <TriangleAlert size={20} /> : <CircleCheck size={20} />}
            <p>{toast.message}</p>
            <button type="button" className="icon-btn" aria-label="Close message" onClick={() => onClose(toast.id)}>
                <X size={20} />
            </button>
        </div>
    );
}

function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const nextId = useRef(1);

    const close = useCallback((id) => setToasts((all) => all.filter((t) => t.id !== id)), []);

    const show = useCallback((type, message) => {
        const id = nextId.current++;
        // The same message twice is replaced, so it is announced again and does not pile up
        setToasts((all) => [...all.filter((t) => t.message !== message), { id, type, message }]);
    }, []);

    const contextValue = useMemo(() => ({
        showSuccess: (message) => show('success', message),
        showError: (message) => show('error', message)
    }), [show]);

    const render = (type) => toasts
        .filter((t) => t.type === type)
        .map((t) => <Toast key={t.id} toast={t} onClose={close} />);

    return (
        <ToastContext.Provider value={contextValue}>
            {children}
            {/* Both regions exist before the first message, otherwise it may not be announced */}
            <div className="toasts">
                <div role="status">{render('success')}</div>
                <div role="alert">{render('error')}</div>
            </div>
        </ToastContext.Provider>
    );
}

export default ToastProvider;
