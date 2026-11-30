/**
 * A labelled field. Help and error text are linked to the input, so a screen reader reads them.
 * `as` is 'input', 'select' or 'textarea'; everything else is passed to it.
 */
function FormField({ id, label, help, error, as: Control = 'input', name = id, children, ...rest }) {
    const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

    return (
        <div className="input-field">
            <label htmlFor={id}>{label}</label>
            <Control id={id} name={name} aria-invalid={Boolean(error)} aria-describedby={describedBy} {...rest}>
                {children}
            </Control>
            {help && <p id={`${id}-help`} className="field-help">{help}</p>}
            {error && <p id={`${id}-error`} className="field-error">{error}</p>}
        </div>
    );
}

export default FormField;
