# UI checklist

<!-- Exercise 4 hands this in. Tick an item only when you have checked it, and replace
     the "how I checked" line with what you actually did. An unticked box is not a
     failure: it is a gap you then write into READINESS.md. A ticked box you cannot
     demonstrate at the defence is worse than an unticked one. -->

"Modern" is not a style. It is a short list of things a user notices when they are
missing: the screen tells you what is happening, you can get through it with a keyboard,
the text is readable, and nothing jumps around while it loads.

## Layout and typography

- [x] **One spacing scale and one type scale.** Sizes come from a small set of design tokens, not from numbers typed where they were needed.
  - how I checked: `client/test/tokens.test.js`: no raw sizes, colours, radii or shadows outside `client/src/styles/variables.css`.
- [x] **Responsive at 380, 768 and 1280 pixels wide.** No horizontal scrollbar, no text running under another element.
  - how I checked: `client/e2e/pages.spec.js` measures every page at 320, 380, 768 and 1280 px, also with wide text spacing (WCAG 1.4.12).
- [ ] **Nothing jumps while the page loads.** Images and cards reserve their space before their content arrives.
  - how I checked: not measured. Lists show a skeleton while loading, but layout shift was not recorded.

## The four states, on every screen

A screen that only handles "it worked" is a screen that lies to the user on the day it matters.

- [x] **Loading.** Something tells the user the app is working, within about 100 ms.
  - how I checked: `client/e2e/states.spec.js` for the lists: loading is not shown as empty. The 100 ms were not measured.
- [x] **Empty.** The screen says what this list is for and what to do next, instead of showing nothing.
  - how I checked: `client/e2e/states.spec.js`: each list says what to do when it is empty; `flows.spec.js`: a doctor without a schedule is told so.
- [x] **Error.** A sentence a person can read. Never a raw JSON body, never a stack trace, never just "Error".
  - how I checked: `client/e2e/states.spec.js`: a sentence and "Try again", no technical text, no `alert()` (`client/test/tokens.test.js`).
- [x] **Success.** The user can see that what they did took effect, without reloading the page to find out.
  - how I checked: `client/e2e/states.spec.js` and `booking.spec.js`: booking, cancelling, approving, uploading and saving a schedule are confirmed and the list is loaded again.

## Keyboard and accessibility

- [x] **The main flow works with the keyboard alone.** Sign in, do the core action, sign out, without touching the mouse.
  - how I checked: `client/e2e/booking.spec.js`, "AC-22 keyboard only: sign in, book, cancel, sign out" (API mocked). Not tried against a real server.
- [x] **The focused element is visible.** A `:focus-visible` outline that is not switched off.
  - how I checked: `client/e2e/shell.spec.js` checks the outline; `client/test/tokens.test.js` fails if a style sheet switches it off.
- [ ] **Text contrast is at least 4.5:1.** Name the tool you measured with.
  - how I checked: axe in `client/e2e/pages.spec.js` and the WCAG formula in `client/test/tokens.test.js`. Not met: blue 3.64, orange 2.85, green 2.06, grey text 3.99. The brand colours are kept on purpose until the theme switcher (todo 9.11).
- [x] **Every input has a label** a screen reader reads, not just placeholder text.
  - how I checked: axe on every page (`client/e2e/pages.spec.js`) and the jsx-a11y lint rules. Not tried with a screen reader.
- [x] **The page has a correct `<title>` and `lang`.**
  - how I checked: `client/e2e/pages.spec.js`: own title on every page. `lang="en"` is in `client/index.html`, the interface is in English.
- [x] **Touch targets are at least 44 pixels.**
  - how I checked: `client/e2e/pages.spec.js` measures links, buttons and fields at 380 px. Links inside a sentence and checkboxes are exempt.

## The model feature

- [x] **It shows that it is thinking.** A model call is slow and a free service may have been asleep; a frozen button is the worst possible answer.
  - how I checked: `SymptomAssistant.jsx`: spinner and "The assistant is thinking". Checked in headless Chromium in phase 4; there is no permanent test.
- [x] **It shows when it failed,** and the rest of the screen still works.
  - how I checked: `TriageResult.jsx` says that keyword matching answered; an error is a sentence and the text stays. Checked in headless Chromium in phase 4; there is no permanent test.
- [x] **The user can tell the model's suggestion from a fact.** It is labelled as a suggestion, not presented as data the app knows.
  - how I checked: The page says "This is an automatic suggestion, not a medical diagnosis", and the result names its source.

## Decisions

- [x] **Dark mode, or a written decision not to have one.**
  - what I decided and why: no dark mode for now. A switcher with the themes Modern, Light, Dark and High contrast is planned (todo 9.11), so one theme was kept.

## Evidence

<!-- Screenshots of at least the four states of one screen, and of the model feature
     thinking and failing. A link to them is enough; they do not have to be in the repo. -->

No screenshots yet. Not tried: a screen reader, Firefox, zoom at 200 % and 400 %.
