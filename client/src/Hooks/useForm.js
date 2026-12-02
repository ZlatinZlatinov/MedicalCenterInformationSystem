import { useState } from 'react';

/**
 * Values, errors and the result of a form.
 * `validate(values)` returns { field: 'sentence' } for the wrong fields.
 * `send(values)` returns the success sentence, or nothing if the page changes; what it throws is shown.
 */
export function useForm(initialValues, validate, send) {
    const [values, setValues] = useState(initialValues);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState(null);
    const [isBusy, setIsBusy] = useState(false);

    function setValue(name, value) {
        setValues((old) => ({ ...old, [name]: value }));
        setErrors((old) => ({ ...old, [name]: undefined }));
    }

    function handleChange({ target }) {
        const { name, type } = target;
        setValue(name, type === 'checkbox' ? target.checked : type === 'file' ? target.files[0] ?? null : target.value);
    }

    async function handleSubmit(e) {
        e.preventDefault();

        if (isBusy) {
            return;
        }

        const form = e.currentTarget;
        const found = validate(values);
        const first = [...form.elements].find((element) => found[element.name]);

        setErrors(found);
        setMessage(null);

        if (first) {
            first.focus();
            return;
        }

        setIsBusy(true);

        try {
            const text = await send(values, form);

            if (text) {
                setMessage({ type: 'success', text });
            }
        } catch (error) {
            setMessage({ type: 'error', text: error.message });
        } finally {
            setIsBusy(false);
        }
    }

    /** Everything a FormField needs to belong to this form */
    const field = (name) => ({ id: name, value: values[name], error: errors[name], onChange: handleChange });

    const reset = () => setValues(initialValues);

    return { values, errors, message, setMessage, isBusy, field, handleChange, handleSubmit, reset };
}
