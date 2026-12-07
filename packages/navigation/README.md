# @palmui/vue-navigation

Vue 3 navigation adapters. Import @palmui/navigation/styles.css after tokens and primitive styles, and load the forms/modal/popover styles required by TreeView and NavMenu. Shared navigation algorithms are supplied by @palmui/navigation.

TreeView window calculation and prefix sums use the same `@palmui/navigation` functions as the native tree binding. Vue owns reactive measurements, slot rendering and focus restoration.

TreeView also shares `createTreeLoader` with the native tree. The `loadChildren(node, { signal })` callback receives an AbortSignal; replacing `items` or the loader function cancels outstanding loads and resets the cache. Replace the items array when changing topology. One-argument loader functions remain supported. Duplicate node IDs are rejected, including IDs returned by lazy loaders. Filtering searches loaded nodes only.

Tabs and NavMenu now use the same local-coordinate indicator measurement as the native bindings. Vue retains reactive measurement scheduling and rendering.
