# Palm UI Vue workspace

Use Vue 3.5+, Composition API, strict TypeScript and typed props/emits/slots. Do not implement core behavior in Vue; consume the independent component contracts. Keep SSR safe, preserve snapshot identity, clean up effect scopes, and never let Vue and Vanilla manipulate the same DOM subtree. Maintain independent npm workspace packages and a small aggregate entry point. Test both direct and aggregate exports, SSR and package installation.

Use semantic component names and observable names for visual effects and variants. Public values and CSS selectors must agree with the independent packages. Run the naming gate before building all adapters; only actual provider integrations may use provider names.
