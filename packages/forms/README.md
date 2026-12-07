# @palmui/vue-forms

Vue 3 adapters for Field, Input, InputGroup, NumberInput and CurrencyInput. Import @palmui/tokens/palm.css, @palmui/styles/index.css and @palmui/forms/styles.css. Numeric arithmetic, text length limits and currency parsing use the independent @palmui/forms package. Form reset uses @palmui/vue-core. Input masking delegates to IMask. Editing, composition and slot rendering remain Vue responsibilities in this extraction. Other compound form adapters are not yet part of this package.

The existing prop, model, event and slot contracts are retained. The headless numeric controller and native binding are independently available from @palmui/forms; the existing advanced Vue numeric editor currently uses its shared arithmetic rather than replacing its entire editing lifecycle. Packages are not published to npm yet.
