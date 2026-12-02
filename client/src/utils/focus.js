import { flushSync } from 'react-dom';

/**
 * For when the control that opened a dialog is about to disappear, for example "Cancel" of a
 * cancelled appointment. The dialog closes first: until then the browser keeps the focus inside it.
 */
export function closeAndFocusTitle(close) {
    flushSync(close);
    document.querySelector('h1')?.focus({ preventScroll: true });
}
