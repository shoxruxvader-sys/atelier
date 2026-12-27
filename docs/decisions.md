# Atelier Launch Readiness — Engineering Decisions

Concise one-line log of key architectural, security, UX, privacy, and monitoring decisions made on `feat/launch-readiness`.

## 1. Auth & Password Reset
- Added a `"forgot"` mode (also reachable via `?mode=forgot`) in `/[locale]/auth/sign-in` calling `resetPasswordForEmail` with a locale-validated same-origin redirect to `/[locale]/auth/reset-password` and showing a neutral confirmation message to avoid account enumeration.
- Built `/[locale]/auth/reset-password` to accept PKCE (`?code=`), token-hash (`?token_hash=&type=recovery`), implicit hash (`#access_token=&refresh_token=`), and `PASSWORD_RECOVERY` auth-state events, stripping callback params via `history.replaceState` and signing out the temporary recovery session after `updateUser({ password })` so users sign in cleanly with their new password.
- Enforced 8–128 char new-password validation and confirmation matching via pure helper `src/lib/security/password-reset.ts` (preserving intentional whitespace) and documented Resend Custom SMTP (`smtp.resend.com:465`) setup in Uzbek in `docs/smtp-resend-guide.md`.
