# Reports and account restrictions

Automatic content screening is paused. The platform no longer sends prompts, screenshots, media or model outputs to a separate moderation endpoint. The former mode setting and moderation API key have no effect. Changing the environment alone cannot restore this feature. The previous implementation is available in Git at `ab91fdd`.

## Service authentication

Keep the gateway URL on HTTPS and retain the gateway API key and the shared server credential. The existing `PALAMA_SAFETY_SERVICE_KEY` still authenticates the platform. Both services also accept `PALAMA_PLATFORM_SERVICE_KEY` for the same secret. To rename it, set the new name on both deployments before removing the old name. Keep these credentials out of clients.

## Reports and appeals

Keep the Supabase tables and permissions from `PALAMA_SAFETY.sql`. The platform checks existing account restrictions before serving model requests. An unavailable account store prevents access until verification succeeds.

Users can submit reports at `/report`. Authorized staff can review them at `/admin/safety`. Review the context before deciding on an appeal. A historical flag alone does not establish abuse. To restore an account, open the suspended event in its history and select Restore. Review actions remain audited.
