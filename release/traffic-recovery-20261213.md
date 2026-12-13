# Traffic recovery — branch-only, not released

Base: `8ab33848fed08bf76fc60631b5b8fa0563f0e8bb`.
Branch: `draft/txv-traffic-recovery-20261213`.

## Changes

- One same-origin, dependency-free Analytics loader on 14 public pages. Removes the five unguarded intake tags and avoids duplicate injection.
- `COLLECTION_APPROVED = false` is deliberate: no Analytics intake is loaded and no events are sent by this loader until a separate billing/release decision changes it.
- When approved, only the two explicitly listed public hostnames can collect. Preview hosts, authentication/account routes, callback parameters and fragments are excluded. Only pageviews are accepted; query strings and fragments are removed from event URLs. Hostnames remain distinct for domain comparisons. No form listeners or user/session data are added.
- Restores `index,follow` on substantive public guides, fee/availability and policy/support pages. Sitemap contains exactly ten matching canonical URLs. Adds resource navigation so the guides are discoverable. Navigational links between public guides stay on the current origin; canonical/structured-data URLs remain absolute production URLs.
- Placeholder public feature pages remain noindex. Account, recovery, administrative and isolated-test pages are neither indexed nor instrumented.
- Adds only same-origin script/connect CSP permissions where required. Existing external allowlists and frame protections are preserved.
- Automatic Vercel Git deployment is disabled **only for this exact branch**. No cloud build or preview is requested. This guard does not block manual deployments; do not manually deploy without authorization.

## Important: the intake 404 is NOT fixed live

An Analytics ID in project metadata is not proof that the feature is enabled. Check `features.webAnalytics`, not just `webAnalytics.id`.
Vercel provisions Analytics intake routes on a new deployment after Web Analytics is enabled. HTML changes alone cannot provision these platform routes. Do not replace the missing script with a local fake collector, catch-all HTML rewrite, or a cross-project endpoint.

The default integration uses the documented legacy same-origin `/_vercel/insights/script.js` intake. On an approved deployment verify its actual provisioned route; if Resilient Intake supplies a different path, update the loader to the documented deployment path before enabling collection. Script HTTP 200 and a real successful pageview request must both be observed. No such deployed validation has been performed on this branch.

Pro Web Analytics events are usage-priced and have no standalone included event allowance. A zero-cost requirement is not satisfied merely because a small event count is expected or because spend alerts exist. This change does not enable the service, change billing, buy an add-on, or promise RM0 collection after approval.

References:
- https://vercel.com/docs/analytics/limits-and-pricing
- https://vercel.com/docs/analytics/quickstart
- https://vercel.com/docs/analytics/troubleshooting
- https://vercel.com/docs/analytics/package
- https://vercel.com/docs/project-configuration/git-configuration

## Tests and limitations

Run from repository root:

```sh
node --check txv-analytics.js
node scripts/test-traffic-recovery-offline.mjs
```

The focused regression suite checks integration count, canonical/sitemap alignment, public local-link targets, private exclusions, required CSP permissions, exact-branch deployment isolation, the default cost gate, enabled behavior on both public hosts, callback/preview/private rejection, duplicate injection prevention and URL redaction. Enabled-mode tests use only a Node VM with a fake DOM: they make no requests and do not prove platform intake availability.

Existing tests were also run against this branch and a pristine base checkout:
- `test-card-catalog-offline.mjs`: fails on both with `en-US !== ms` in its language assertion. The catalog/certificate checks before that assertion pass.
- `test-member-release-offline.mjs`: fails on both because the fake window lacks `addEventListener`.
- `test-community-home-offline.mjs`: base fails because the legacy `statsScript(root)` marker no longer exists. SEO expectations are updated for this change; the same pre-existing marker failure remains. No assertion was removed to hide it.

These unrelated runtime/test-fixture issues are not repaired here. Login scripts, legacy wallets, backend/database source, existing custom visit counter and production domains are untouched. No live database tests or browser visits were made. No deployed browser verification or search-engine indexing guarantee is claimed.

## Approval required before release

1. Resolve the RM0 versus usage-priced Analytics decision. If RM0 is mandatory, keep collection disabled.
2. If paid collection is explicitly authorized, enable the project feature, provision an approved deployment, and verify the documented intake path. Adjust the loader path if needed.
3. Change the code gate only after that authorization; inspect the final diff and rerun focused tests (updating the default-gate expectation to reflect the authorized release deliberately).
4. Separately authorize a deployment and test scripts/events, CSP, canonical/robots/sitemap responses and the public-page UI. Do not merge or promote merely because the branch exists.
5. Keep old-domain redirects as separate work: none are configured here. No authentication redirect or login behavior is changed.
