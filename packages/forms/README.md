# @palmui/vue-forms

Text, numeric, currency, search, email, phone, OTP, password and tag inputs, field wrappers and MentionJS integration.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/forms/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Input } from '@palmui/vue-forms';
const name = ref('');
</script>

<template>
  <Input v-model="name" name="name" aria-label="Name" required />
</template>
```

## API overview

| Export | Purpose |
| --- | --- |
| Field, Input, InputGroup | Field presentation, native text input and grouped controls. |
| NumberInput, CurrencyInput | Numeric and locale-aware monetary input. |
| SearchInput, EmailInput, PhoneInput | Search and structured text entry. |
| OtpInput, PasswordInput, TagInput | Verification codes, password entry and tag editing. |
| phoneFlag, useControlDivider, tagInputLabels | Reusable form presentation helpers. |
| useMentionInput(element, create, options) | Mounts a caller-supplied MentionJS engine and disposes it when the element changes or scope ends. Returns a shallow readonly ref, null before mount. Options are read when mounting. |

Input uses a string model (default empty). Its props include type, size, placeholder, name, form, mask, unmask, maxlength, disabled, readonly and required. Mask syntax: 0 for digit, a for letter, * for character, [] for optional sections. With unmask, the model and named form value are raw. maxlength counts UTF-16 code units. Events: input, change, focus, blur. Leading/trailing slots receive value, disabled, readonly, invalid and focus. Exposed: input, focus(), blur(), select().

After selecting a SearchInput result, call the slot's `close()` callback. If focus was inside the panel, it returns to the input without reopening the panel. An explicit focus change by the application takes precedence.

Load popover styles for tag suggestions. Password strength estimation uses a local lazy worker; CSP must allow blob workers or the caller must provide an estimator. The default estimator does not send passwords remotely.

**Reference:** [input-mask](https://github.com/palmui/palmui.github.io/blob/main/docs/components/input-mask.md) · [input-slots](https://github.com/palmui/palmui.github.io/blob/main/docs/components/input-slots.md) · [input-group](https://github.com/palmui/palmui.github.io/blob/main/docs/components/input-group.md) · [number-input](https://github.com/palmui/palmui.github.io/blob/main/docs/components/number-input.md) · [currency-input](https://github.com/palmui/palmui.github.io/blob/main/docs/components/currency-input.md) · [search-input](https://github.com/palmui/palmui.github.io/blob/main/docs/components/search-input.md) · [email-input](https://github.com/palmui/palmui.github.io/blob/main/docs/components/email-input.md) · [phone-input](https://github.com/palmui/palmui.github.io/blob/main/docs/components/phone-input.md) · [otp-input](https://github.com/palmui/palmui.github.io/blob/main/docs/components/otp-input.md) · [password-input](https://github.com/palmui/palmui.github.io/blob/main/docs/components/password-input.md) · [tag-input](https://github.com/palmui/palmui.github.io/blob/main/docs/components/tag-input.md) · [mention-input](https://github.com/palmui/palmui.github.io/blob/main/docs/components/mention-input.md) · [Native API](https://github.com/palmui/forms)

License: UNLICENSED.
