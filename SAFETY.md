# Palama safety rollout

The platform checks chat, agent prompts and image requests before forwarding. It buffers and checks chat and image results before release. The model gateway accepts only platform requests bearing both its normal credential and a separate safety service key in enforce mode. This is a server-to-server boundary. Never distribute either key to clients.

## Activation

1. Apply PALAMA_SAFETY.sql in the platform Supabase project. Use the existing service role key on the platform only. Verify /report and /admin/safety with a test account and an authorized administrator.
2. Set OPENAI_MODERATION_API_KEY on the platform. Generate a separate random secret (at least 32 random bytes encoded in hex) and set the same PALAMA_SAFETY_SERVICE_KEY on the platform and gateway. Use separate values for preview and production. Keep PALAMA_GATEWAY_URL pointed at your trusted HTTPS Palama gateway.
3. Set PALAMA_SAFETY_MODE=enforce on the platform first and redeploy. Verify the moderation account has access to omni-moderation-latest. Confirm chat, inline screenshots, generated images, reports and appeals. Then enable PALAMA_SAFETY_MODE=enforce on the gateway and redeploy. Confirm direct client calls without the safety credential fail. Repeat in production only after validation.
4. Ship updated desktop and browser binaries for the report buttons. Reports can also be submitted at /report. Suspended users retain access to the appeal form.

Without a mode or with off, screening is inactive for compatibility during rollout. In enforce mode, unavailable checks prevent delivery. Video generation and upscaling are unavailable in enforce mode until video screening is implemented. Remote image URLs are unsupported. Only inline images are sent for review. Contact-page voice and locally performed operations outside the platform model routes are not covered.

## Review

Review categories and repeated events by account. Automated screening can miss misuse or flag legitimate requests. A flag alone does not establish abuse. Reports contain only the reporter's account ID, category, voluntary text and time. Never suspend a reporter for submitting a report. Investigate context before deciding. Only input events support placing a hold. Review appeals in Pending, open account history and use Restore on the suspended event. Review actions are audited. Account deletion cascades to safety records. Restrict staff access and apply your approved retention policy.

The OpenAI moderation endpoint processes text and images including screenshots. Review privacy disclosures before activation. Identity, rights and impersonation rules are best-effort language patterns, not identity verification or copyright matching.

Run node scripts/test-safety.cjs for offline checks.
