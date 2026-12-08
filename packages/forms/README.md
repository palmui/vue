# @palmui/vue-forms

Vue 3 adapters for Field, Input, InputGroup, NumberInput and CurrencyInput. Import @palmui/tokens/palm.css, @palmui/styles/index.css and @palmui/forms/styles.css. Numeric arithmetic, text length limits and currency parsing use the independent @palmui/forms package. Form reset uses @palmui/vue-core. Input masking delegates to IMask. Editing, composition and slot rendering remain Vue responsibilities in this extraction. 

The existing prop, model, event and slot contracts are retained. The headless numeric controller and native binding are independently available from @palmui/forms; the existing advanced Vue numeric editor currently uses its shared arithmetic rather than replacing its entire editing lifecycle. Packages are not published to npm yet.

EmailInput, PhoneInput, OtpInput and PasswordInput are now included. The independent forms package owns OTP normalization/editing, email completions, password assessment lifecycle, worker messaging and local password scoring. Vue retains editable buffers, IME handling, native form reconciliation, slots and the worker factory. Flags and worker assets are bundled by Vite. Password scoring is local and advisory; no password is sent to a service.

The default password evaluator uses a lazy, self-contained Web Worker constructor, rather than a relative asset URL that can break when the library is prebundled by a consumer. The dictionary payload is loaded only on first evaluation. Consumers with a restrictive CSP must allow blob workers (`worker-src blob:`) or supply a custom local estimator.

TagInput consumes the shared `createTagInputRules()` and `tagSeparator()` from `@palmui/forms`. Vue owns chip rendering, editing, keyboard focus, form reset, slots and popup lifecycle. Import the shared form and dropdown styles (`@palmui/forms/styles.css`, `@palmui/popover/dropdown-menu.css`).

## MentionJS

`useMentionInput(element, create, options)` mounts the independent MentionJS adapter after Vue mounts the editable element. Pass a template ref and a typed engine factory. It returns a shallow readonly ref containing the original engine instance (or null); teardown is automatic. Options are read on mount; change the element key to reconfigure structural options. Import the engine CSS followed by `@palmui/forms/mention-input.css`.
