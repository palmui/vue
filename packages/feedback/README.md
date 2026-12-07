# @palmui/vue-feedback

Vue adapters for Timeline, Tour, CookieConsent, SetupChecklist, RouteProgress, NotificationBell and CommentSubscriptionButton. Uses @palmui/feedback for grouping, consent normalization, checklist state, placement, progress timing and notification counts. Vue owns rendering, focus, optional storage and transitions. Import @palmui/feedback/styles.css alongside tokens, primitive and modal styles. Storage is optional; the application remains responsible for consent policy and enforcement.

`Poll` uses the independent exact vote-count model from `@palmui/feedback`. Import `@palmui/feedback/poll.css`. Controlled and uncontrolled votes, slots and focus transfer remain supported.

Tour uses the same browser placement observer as the native renderer; missing, removed, and invisible targets fall back to a normal modal shade. Controlled dismissal emits finish/skip only after the parent accepts the close request.
