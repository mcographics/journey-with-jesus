# Kerygma Path contact form

The Contact Us link stays in the shared footer and points to `/contact/`.
The static form posts to FormSubmit over HTTPS. It retains the name, reply
email, subject, message, consent, and hidden spam field. FormSubmit handles
delivery, spam checks, and its own submission confirmation. The studio replies
from Gmail. FormSubmit documents a 30-day submission archive.

## Activate and deploy

1. Use an authorized test with FormSubmit and have the studio inbox owner
   confirm the activation email. Keep the provider's CAPTCHA enabled.
2. Obtain the opaque form ID from FormSubmit's confirmation. Set the GitHub
   Actions repository variable `NEXT_PUBLIC_CONTACT_FORMSUBMIT_ID` to just
   that ID, not the inbox address, an activation URL, or an archive API key.
   The routing ID is public by design; it is used in the exported form action.
3. Use the normal Pages workflow after code review and successful checks.
   Without the ID the page can be viewed but sending stays disabled.
4. On the deployed page, make an authorized end-to-end submission. Confirm
   it reaches the studio inbox (check Spam if needed) and that Reply-To is the
   visitor's address. Confirm the form still works on a phone. Do not close
   the delivery issue or claim live mail is working before those checks.

No Resend key or change to Supabase is required. The previous contact Edge
Function can remain disabled. The comments and newsletter still use their
existing integrations and must not be changed as part of this switch.
