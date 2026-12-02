import { useId, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * A modal window. The browser's <dialog> keeps the focus inside, closes on Esc
 * and returns the focus to the button that opened it.
 */
function Dialog({ title, onClose, children, className = '' }) {
    const ref = useRef(null);
    const titleId = useId();

    // A layout effect is cleaned up before the element is removed, so the focus can still be returned
    useLayoutEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog
            ref={ref}
            className={`dialog ${className}`}
            aria-labelledby={titleId}
            onCancel={(e) => { e.preventDefault(); onClose(); }}
        >
            <div className="dialog-header">
                <h2 id={titleId}>{title}</h2>
                <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={24} /></button>
            </div>
            {children}
        </dialog>
    );
}

export default Dialog;
