import { CircleCheck, TriangleAlert } from 'lucide-react';

/** The result of a form. The region is always on the page, so a new message is announced. */
function FormMessage({ type, children }) {
    return (
        <div role={type === 'error' ? 'alert' : 'status'} className="form-message-region">
            {children && (
                <p className={`form-message form-message-${type}`}>
                    {type === 'error' && <TriangleAlert size={20} />}
                    {type === 'success' && <CircleCheck size={20} />}
                    <span>{children}</span>
                </p>
            )}
        </div>
    );
}

export default FormMessage;
