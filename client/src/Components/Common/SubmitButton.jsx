/** aria-disabled instead of disabled keeps the keyboard focus on the button while the form is sent. */
function SubmitButton({ isBusy, busyLabel = 'Please wait…', children }) {
    return (
        <button
            type="submit"
            className="auth-btn"
            aria-disabled={isBusy}
            onClick={(e) => { if (isBusy) { e.preventDefault(); } }}
        >
            {isBusy ? busyLabel : children}
        </button>
    );
}

export default SubmitButton;
