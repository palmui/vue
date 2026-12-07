# @palmui/vue-filters

Vue 3 DataFilters: conditions and field-facet modes, instant/apply draft editing, groups, views, remote Select, responsive anchored popup/mobile dialog, custom value slot and inline date/range calendar. The filter model, presentation helpers and calendar binding are owned by @palmui/filters. The adapter has no imports from the gallery.

Install compatible peer packages, including @shelamkoff/date-picker, and import the tokens, shared base, forms, select, popover and modal styles, @shelamkoff/date-picker/style.css and @palmui/filters/styles.css. The independent model can be used without Vue or the optional calendar peer. Development CI uses the exact patched calendar fixture in palmui/filters; the basic upstream release supports inline date/range selection but extended month/year jumps require the retained compatible fixture.

`DataFilters` accepts a controlled expression and schema, emits apply and select-view, and exposes the value slot. The application owns transport, saved views and server authorization.

The Vue editor delegates mode/step transitions, draft mutations and publication to the independent `reduceFilterEditor` transaction reducer. Value editor instances carry a revision token so replaced asynchronous controls cannot modify the current editor. Controlled parent rejections are reconciled on the next Vue tick.
