import Dialog from './Dialog';

function ConfirmDialog({ title, text, confirmLabel, cancelLabel = 'No', isBusy = false, onConfirm, onCancel }) {
    return (
        <Dialog title={title} onClose={onCancel}>
            <p>{text}</p>
            <div className="dialog-actions">
                <button type="button" className="btn blue-btn" onClick={onCancel}>{cancelLabel}</button>
                <button type="button" className="btn danger-btn" aria-disabled={isBusy} onClick={isBusy ? undefined : onConfirm}>
                    {confirmLabel}
                </button>
            </div>
        </Dialog>
    );
}

export default ConfirmDialog;
