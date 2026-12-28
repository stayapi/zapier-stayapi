# StayAPI for Zapier

A [Zapier Platform CLI](https://docs.zapier.com/platform/build-cli/overview) integration (`zapier-platform-core` 19) for [StayAPI](https://stayapi.com). It lives in `integrations/zapier/`, has its own `package.json` and lockfile, and is kept out of the API image by `.dockerignore`. Zapier hosts the code; nothing here runs on our servers.

## What it does

| Kind | Name | StayAPI endpoint |
| --- | --- | --- |
| Auth | API key, sent as `x-api-key` | test: `GET /v1/account/usage` (no credit); connection label `StayAPI <tier> plan` |
| Search | Find Hotel | Booking.com: `GET /v1/booking/destinations/lookup` (hotel suggestions only). Meta Search: `GET /v1/meta/search`, plus `GET /v1/booking/hotel/url-to-id` when the hotel has a Booking.com link |
| Search | Get Room Rates | `GET /v1/booking/hotel/prices` |
| Search | Get Hotel Reviews | `GET /v1/booking/hotel/reviews` |
| Trigger | New Review (polling) | `GET /v1/booking/hotel/reviews?sort=recent_desc&per_page=25`; Zapier deduplicates on the review `id` |

- Every search and the trigger return a Booking.com hotel ID or take one, so a Zap can chain Find Hotel → Get Room Rates / Get Hotel Reviews.
- A StayAPI 404 makes a search return nothing found, so the Zap's own "nothing found" setting applies. Other errors fail the step with StayAPI's problem title, detail and correlation ID; a 401 says the key was rejected. 429s are retried by Zapier.
- Every check of the New Review trigger uses one request from the customer's plan (Zapier polls every 1–15 minutes depending on their Zapier plan).

## Check a change

Needs Node 22 or newer (the CLI refuses older versions).

```sh
npm install -g zapier-platform-cli   # the command is `zapier-platform`; older docs say `zapier`
cd integrations/zapier
npm ci
npm test                    # unit tests with mocked HTTP + Zapier's schema check
zapier-platform validate    # must show 0 errors and 0 publishing tasks
```

`validate` currently shows 8 warnings that need no change: Booking.com hotel ID fields have no dynamic dropdown (any hotel can be used, so there is nothing to list), `reviewed_date` has no timezone (the API doesn't state one), and the `cleanInputData` suggestion.

## Publish (Denis)

Account steps are not done yet. Never commit an API key or deploy key.

1. **Zapier developer account.** Sign up at <https://developer.zapier.com> with a stayapi.com address.
2. **Log in from this checkout:** `zapier-platform login` (stores a deploy key in `~/.zapierrc`, outside the repo).
3. **Register the integration** (once):
   ```sh
   cd integrations/zapier
   zapier-platform register "StayAPI" \
     --desc "Hotel search, room rates and guest reviews from Booking.com and other booking sites, through the StayAPI hotel data API." \
     --url https://stayapi.com --audience global --role employee --category developer-tools
   ```
   This writes `.zapierapprc` (the integration ID, not a secret). Commit it so later pushes go to the same integration.
4. **Push:** `zapier-platform push` uploads version 1.0.0 (from `package.json`). Bump `version` for every later push that existing users should get, then `zapier-platform promote <version>`.
5. **Try it privately.** In the Zapier editor, connect StayAPI with a real key and test each search and the trigger. `zapier-platform logs` shows the HTTP calls.
6. **Test account for Zapier's review team.** Create a StayAPI account for `integration-testing@zapier.com` (or invite that address if you prefer a shared account) with credits that don't expire or run out during review. A polling Zap uses up to 1,440 requests a day (one a minute). Give its API key only in the submission form.
7. **Submit from the Platform UI:** developer.zapier.com → StayAPI → the publishing section. Fill in the app profile (256×256 PNG logo, homepage, description, category), the test account, and anything else the page lists as missing, then submit. Zapier reviews it and launches it in beta. Reply to their review notes in the same UI.
