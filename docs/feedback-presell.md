# Clip feedback pre-sell (`/feedback`)

Paid self-tape feedback demand test. Actors submit a clip link; ActorRating returns a scored breakdown on the five craft criteria plus written notes within 48 hours for **€12**. Refunded if we cannot deliver.

Checkout is **processor-agnostic**: the app redirects to `FEEDBACK_CHECKOUT_URL` (typically a Stripe Payment Link). No Lemon Squeezy. Do not create Stripe/processor accounts from the app — the Payment Link lives on an adult-owned Stripe account.

## Stripe Payment Link (manual setup)

Create this in the Stripe Dashboard (Products → Payment Links):

| Field | Value |
| --- | --- |
| **Product name** | ActorRating Clip Feedback |
| **Description** | Scored breakdown on ActorRating’s five craft criteria (Emotional Impact, Character Depth, Technical Skill, Screen Presence, Originality) plus written notes on your self-tape. Delivered within 48 hours. €12 refunded if we cannot deliver. |
| **Price** | **€12.00 EUR**, one-time (not recurring) |
| **Collect email** | Enabled (required) |
| **Allow promotion codes** | Optional (off is fine for the test) |
| **After payment → redirect** | `https://actorrating.com/feedback/thanks?session_id={CHECKOUT_SESSION_ID}` |
| **Confirmation page** | Prefer “Don’t show confirmation page” / redirect to the URL above so conversion lands on our thanks page |

Copy the Payment Link URL (host `buy.stripe.com`). Set it as `FEEDBACK_CHECKOUT_URL`.

The app appends Stripe-supported query params when the host is `buy.stripe.com`:

- `client_reference_id=<FeedbackOrder.id>`
- `prefilled_email=<customer email>`

For any other checkout host, the app appends `ref=<FeedbackOrder.id>` only.

## Webhook (optional but recommended)

Endpoint (production):

```text
https://actorrating.com/api/feedback/stripe-webhook
```

Subscribe to:

- `checkout.session.completed` (required — marks `FeedbackOrder` paid via `client_reference_id`)

Optional later: `charge.refunded` / dispute events (not handled yet; status can be updated manually in admin).

Signing secret → `STRIPE_WEBHOOK_SECRET`. Verification is HMAC (`Stripe-Signature`) implemented without the `stripe` npm package. **No Stripe secret API key is required** for this flow.

If `STRIPE_WEBHOOK_SECRET` is unset, the webhook route returns 503; orders still save as `PENDING` and conversion can be reconciled manually.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `FEEDBACK_CHECKOUT_URL` | For live checkout | Full Payment Link (or other hosted checkout) URL. Feature flag: if missing/invalid, `/feedback` still renders; form saves a `PENDING` order and shows “Checkout opening soon”. |
| `STRIPE_WEBHOOK_SECRET` | For auto paid status | Stripe webhook signing secret for `/api/feedback/stripe-webhook`. |
| `NEXT_PUBLIC_BASE_URL` | Existing | Canonical site origin (redirects / metadata). |
| `ADMIN_EMAIL` | Existing | Gates `/admin/feedback-orders` like other admin pages. |
| `DATABASE_URL` | Existing | Prisma / `FeedbackOrder` storage. |

No email sending is wired for this feature.

## App surfaces

| Path | Role |
| --- | --- |
| `/feedback` | Pre-sell page + form (`robots: noindex,follow`; not in sitemap/llms) |
| `/feedback/thanks` | Post-checkout thank-you |
| `POST /api/feedback-orders` | Creates `PENDING` `FeedbackOrder`, returns checkout URL or graceful fallback |
| `POST /api/feedback/stripe-webhook` | Signature-verified paid mark |
| `/admin/feedback-orders` | Admin list (created vs paid counts) |

## Analytics

Client (Umami + GA + first-party ProductEvent): `feedback_view`, `feedback_submit`, `feedback_checkout_click`.

Server conversion: count `FeedbackOrder` rows by `status` (`PENDING` vs `PAID`).

## Migration

`prisma/migrations/20261209120000_add_feedback_order`

## Criteria (exact live UI labels)

Emotional Impact, Character Depth, Technical Skill, Screen Presence, Originality.
