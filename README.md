# Palm UI for Vue

Vue 3.5+ components and composables for Palm UI, with typed props and shared design tokens. Use the aggregate entry point or individual component families.

[Interactive gallery](https://palmui.github.io/) · [Component API guides](https://github.com/palmui/palmui.github.io/tree/main/docs/components) · [Native libraries](https://github.com/palmui)

## Installation

The README targets the 0.1.0 source packages. Registry availability is not assumed. To use these packages in an application, obtain matching npm archives built from trusted, pinned source checkouts and install them alongside Vue 3.5+. The [gallery bootstrap](https://github.com/palmui/palmui.github.io/blob/main/scripts/bootstrap.mjs) records the compatible source revisions, dependency build order and retained engine archives.

The source workspace uses Node.js `^20.19.0 || >=22.12.0` to match Vite and its Vue plugin. Node 21 and Node 22 before 22.12 are outside this range. CI builds Core and Modal at both lower bounds with `npm run test:source-build`. The runtime requirements of the packaged adapters are listed in their own manifests.

Build and pack the required independent packages in dependency order and install the matching archives into the Vue workspace. Run `npm run build` at the workspace root, then `npm pack --workspace @palmui/vue-primitives` for example, or pack the other adapters and the aggregate as required. Install the selected archives and all matching transitive Palm UI packages in the consuming project. The gallery bootstrap installs into its own application and does not retain its temporary archives.

Import the shared CSS once in the application entry point:

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
```

```vue
<script setup lang="ts">
import { Button } from '@palmui/vue-primitives';
</script>

<template>
  <Button variant="primary">Save</Button>
</template>
```

## Packages

| Package | Components and API | Additional CSS family |
| --- | --- | --- |
| [@palmui/vue-core](packages/core/README.md) | Store and native form bindings | — |
| [@palmui/vue-primitives](packages/primitives/README.md) | Button, IconButton, Checkbox, Radio, Switch, Avatar, AvatarGroup, Badge, Progress, Spinner, Breadcrumb, ProfileCard | shared styles |
| [@palmui/vue-modal](packages/modal/README.md) | Dialog, Drawer, ModalProvider | modal |
| [@palmui/vue-forms](packages/forms/README.md) | Input, Field, InputGroup, NumberInput, CurrencyInput, SearchInput, EmailInput, PhoneInput, OtpInput, PasswordInput, TagInput, MentionJS | forms |
| [@palmui/vue-select](packages/select/README.md) | Select, CountrySelect, TimeZoneSelect | select |
| [@palmui/vue-popover](packages/popover/README.md) | Popover, DropdownMenu, Tooltip, Link | popover |
| [@palmui/vue-navigation](packages/navigation/README.md) | NavMenu, Tabs, Pagination, TreeView | navigation |
| [@palmui/vue-disclosure](packages/disclosure/README.md) | Accordion, Collapsible, SwapPanel | disclosure |
| [@palmui/vue-choice](packages/choice/README.md) | ChoiceChips, RatingPicker, TonePicker, CategoryPicker | choice |
| [@palmui/vue-slider](packages/slider/README.md) | Slider | slider |
| [@palmui/vue-upload](packages/upload/README.md) | FileUpload, FileDropzone, ImageUpload | upload |
| [@palmui/vue-table](packages/table/README.md) | Table | table |
| [@palmui/vue-filters](packages/filters/README.md) | DataFilters | filters |
| [@palmui/vue-feedback](packages/feedback/README.md) | Timeline, Tour, CookieConsent, SetupChecklist, Poll, RouteProgress, NotificationBell, CommentSubscriptionButton, Notifys | feedback |
| [@palmui/vue-cards](packages/cards/README.md) | ProfileCard | shared styles |
| [@palmui/vue-date-picker](packages/date-picker/README.md) | DatePicker, CalendarDatePicker, TimePicker, PeriodPicker | date-picker |
| [@palmui/vue-booking](packages/booking/README.md) | TimeSlotPicker, AppointmentBooking | booking |
| [@palmui/vue-color-picker](packages/color-picker/README.md) | ColorPicker | color-picker |
| [@palmui/vue-carousel](packages/carousel/README.md) | Carousel | carousel |
| [@palmui/vue-media](packages/media/README.md) | VideoEmbed, VideoPlaylist, VideoCard, ImageColorReveal, ExpandingGallery, Audio | media |
| [@palmui/vue](packages/vue/README.md) | Aggregate entry point | per family |

For each additional CSS family, import its independent `@palmui/<family>/styles.css` after tokens and shared styles. See the individual package guide for cross-family styles, optional engines, events, slots and API details. No Vue component CSS is bundled by the aggregate entry point. Store subscriptions and widget engines start on the client; provide matching initial values for hydration where relevant.

## Functional browser coverage

`npm run test:browser` runs the full browser suite. The separate Chromium coverage run uses the functional spec list in [playwright.coverage.config.mjs](playwright.coverage.config.mjs). It includes the Slider and TreeView contracts for input, commit ownership, selection, layout, and resource cleanup. The TreeView focus paint matrix, production heap tests and separate performance workloads stay in the regular test lanes.

`npm run test:browser:coverage` lists the selection once and runs it in three sequential Playwright shards to limit temporary trace storage. It reconciles the selected test IDs with both the combined results and the captures. The CI artifact includes `coverage/browser/inventory.json` with each captured test's ID, file, line and title, the skipped tests and a list of spec files excluded from coverage. Coverage of the compiled modules alone cannot establish that every browser scenario ran.

License: the Vue package manifests declare UNLICENSED. Individual native packages may have different licenses; see their repositories.
