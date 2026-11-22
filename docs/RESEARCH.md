# Research events

> Owner: research lead. This lists what the app records today. Add the metrics and analysis plan here.

Every event row has `user_id` (null only for `account_deleted`), `type`, `props` (JSON), and `created_at`. No names, emails, or user-written text are ever stored in events. Exports use `analysis_events`, which replaces `user_id` with an MD5 hash.

| Event | When | Props |
|---|---|---|
| `signup` | Profile created after the first magic-link sign-in | `condition` (tiered or neutral), `invited` |
| `checkin` | Daily check-in claimed | `tier` |
| `dues_paid` | Dues paid | `amount`, `over_minimum`, `streak_after`, `tier` (before paying) |
| `streak_reset` | A dues deadline passed unpaid (applied on next load or by the daily job) | `lost_streak`, `lost_dues` |
| `tier_changed` | Tier went up or down | `from`, `to` |
| `unlock_purchased` | Paid to see a higher-tier profile | `gaps`, `cost`, `viewer_tier`, `target_tier` |
| `locked_profile_viewed` | Opened a higher-tier profile without an unlock | `gap` |
| `connection_requested` | Sent a connection request | `gap`, `upward`, `viewer_tier`, `target_tier` |
| `connection_accepted` / `connection_declined` | Answered a request | `my_tier`, `requester_tier` |
| `invite_rewarded` | An invitee completed signup (logged on the inviter) | `amount` |
| `concierge_shown` | A new concierge message was generated and shown | `kind` (greeting or nudge), `tier`, `condition`, `source` (ai or fallback) |
| `account_deleted` | A member deleted their account (anonymous) | none |

Notes for analysis:

- `locked_profile_viewed` is beyond the CLAUDE.md minimum. It measures desire to look upward even when the member doesn't pay.
- The daily greeting is cached, so `concierge_shown` is logged when a greeting is generated (once a day, or again after a tier change), not on every page load.
- `source: "fallback"` means the member saw a fixed line, not an AI one (no API key, API error, or the 10-a-day limit). Filter or compare these when testing the concierge effect.
- The credits ledger (`credits_ledger`) holds every credit movement with its reason, for spending-share metrics.
