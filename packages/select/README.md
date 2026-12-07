# @palmui/vue-select

The existing generic Select component, default and alternative presentations, grouping, multiple selection, virtual rows and cascade views. Import @palmui/tokens/palm.css, @palmui/styles/index.css and @palmui/select/styles.css. The independent package owns loading/debounce/cancellation/pagination, selection algorithms, nested lookup, cascade paths and virtual window and selected-row popup geometry. Vue owns rendering, keyboard events, controlled model, selected record cache, DOM measurement and lifecycle. No duplicate data loader or geometry window algorithm. The native DOM renderer is independently available as mountSelect in @palmui/select.

CountrySelect and TimeZoneSelect preserve the Vue props, slots and form contract, using independent search and time-zone algorithms from `@palmui/select`. Country metadata comes from `@palmui/forms/phone`; the flag asset resolver `phoneFlag()` is shared with Vue Forms to avoid duplicate flag bundles. Import `@palmui/select/styles.css` for the shared location styles.

Country flag assets are emitted with module-relative URLs in the library build so downstream Vite consumers resolve and re-emit the packaged SVG resources rather than requesting paths relative to their application root.
