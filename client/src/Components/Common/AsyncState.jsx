import { LoaderCircle, TriangleAlert } from 'lucide-react';

/**
 * The four states of a list or page. `state` comes from useAsync; success renders children(data).
 * `empty` is the text (and next step) shown when isEmpty(data) is true.
 */
function AsyncState({ state, loadingText = 'Loading…', empty, isEmpty = (data) => data?.length === 0, children }) {
    const { status, data, error, reload } = state;

    return (
        <div className="async-state" aria-busy={status === 'loading'}>
            <div role="status">
                {status === 'loading' && (
                    <p className="state-message">
                        <LoaderCircle className="spinner" size={24} />
                        <span>{loadingText}</span>
                    </p>
                )}
                {status === 'success' && empty && isEmpty(data) && <div className="state-message">{empty}</div>}
            </div>

            {status === 'error' && (
                <div className="state-message state-error" role="alert">
                    <TriangleAlert size={24} />
                    <span>{error.message}</span>
                    <button type="button" className="btn blue-btn" onClick={reload}>Try again</button>
                </div>
            )}

            {status === 'success' && !(empty && isEmpty(data)) && children(data)}
        </div>
    );
}

export default AsyncState;
