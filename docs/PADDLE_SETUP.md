# Paddle billing setup

Paddle Flow and Prime products and their recurring prices are already created in the live Paddle catalog. The web app supports Paddle.js overlay checkout, signed subscription webhooks, account binding, and end-of-period cancellation. Freemius remains available as a compatibility provider until `BILLING_PROVIDER=paddle` is set.

## Live catalog

| Palama plan | Cycle | Price | Paddle price ID |
| --- | --- | ---: | --- |
| Flow | Monthly | $19 | `pri_01maqh0pbbpknzm3byd02nz1d9` |
| Flow | Annual | $204 | `pri_01maqh27b00j7e06atmjpj3y2x` |
| Prime | Monthly | $49 | `pri_01maqh6h93mxya7az7w1fa0fqk` |
| Prime | Annual | $490 | `pri_01maqh9nbbpaqyxcg56m4fdctg` |

Product IDs:

- Flow: `pro_01maqgxye7ex8awq86vqbqsfnd`
- Prime: `pro_01maqh3rm59ffc46ptwb01q3d5`

## Dashboard actions needed

1. In Paddle, create a **live client-side token** for the Palama pricing page. It is designed to be public and is only used by Paddle.js checkout.
2. Create a **live API key** with only the permissions needed for subscription cancellation and customer lookup (`subscription.write`, `customer.read`). Keep it server-only.
3. Create a notification destination pointing to `https://www.palamalab.com/api/webhooks/paddle`. Subscribe to `subscription.created`, `subscription.updated`, and `subscription.canceled`, then copy the destination's endpoint secret key. Paddle sends signatures in `Paddle-Signature`; Palama verifies the raw body before processing events.
4. Apply `PALAMA_PADDLE_MIGRATION.sql` in the Supabase SQL Editor. It adds Paddle fields and updates the catalog sync function without removing Freemius data.
5. Add these variables to the server deployment and restart/redeploy:

```env
BILLING_PROVIDER=paddle
PADDLE_ENVIRONMENT=production
PADDLE_CLIENT_TOKEN=<live client-side token>
PADDLE_API_KEY=<restricted live API key>
PADDLE_WEBHOOK_SECRET=<notification destination endpoint secret>
PADDLE_PRICE_FLOW_MONTHLY=pri_01maqh0pbbpknzm3byd02nz1d9
PADDLE_PRICE_FLOW_ANNUAL=pri_01maqh27b00j7e06atmjpj3y2x
PADDLE_PRICE_PRIME_MONTHLY=pri_01maqh6h93mxya7az7w1fa0fqk
PADDLE_PRICE_PRIME_ANNUAL=pri_01maqh9nbbpaqyxcg56m4fdctg
```

Keep the existing Freemius variables while legacy subscriptions still need their webhook and cancellation paths. Do not put Paddle API or webhook secrets in `NEXT_PUBLIC_*` variables, the browser, or source control.

## Validation before public checkout

- Keep `BILLING_PROVIDER=freemius` until the migration and all Paddle credentials are present; Paddle checkout stays disabled until then.
- First set Paddle to sandbox with a sandbox token and sandbox price IDs, then complete a test checkout and verify the `subscription.created` webhook, plan activation, account binding, and cancellation scheduling.
- Only then switch to live token/IDs and `BILLING_PROVIDER=paddle`.
- Paddle checkout uses the recurring price IDs and a signed Palama claim token; Paddle's webhook—not the browser success message—is the source of truth for paid access.
