# Nib & Co. setup

1. **Supabase** (accounts): create a free project at supabase.com. In SQL Editor, run `schema.sql`, then `upgrade.sql` (both are required, or guest requests are not saved).
2. Copy the Project URL and publishable key into `config.js`.
3. Authentication > URL Configuration: set Site URL to `https://YOURDOMAIN` and add `https://YOURDOMAIN/account.html` to Redirect URLs.
4. Authentication > Emails > SMTP Settings: add a custom SMTP provider (Brevo, Resend, etc.). Without it, confirmation and reset emails only reach your own team's addresses.
5. **Repair request email delivery (FormSubmit):** the form is wired to `se303.op.2013@gmail.com` through FormSubmit, with no access key needed. Submit one test repair request after publishing. The inbox owner must open the FormSubmit verification email and click its activation link once. After activation, repair requests are emailed to the studio inbox. Check Spam if the verification email is not visible.
6. Upload everything (including `.nojekyll`) to the repository root, and enable GitHub Pages.

To update a customer's repair status, edit the `status` column in Supabase's Table Editor.

## Studio orders and email replies
1. Sign up on your site, copy your user ID from Authentication > Users, then run:
   `insert into public.admins values ('YOUR-USER-ID');`
3. At resend.com, verify your domain and create an API key.
4. In Supabase > Edge Functions, create a function named `reply`, paste `supabase/functions/reply/index.ts`, and turn off "Verify JWT" (the function checks the login itself).
5. Add the secrets `RESEND_API_KEY`, `MAIL_FROM` (an address on your domain) and `MAIL_REPLY_TO` (your inbox).
6. Open `/admin.html` to see and answer orders.

## Your own photos
Put photos in `images/` and change the matching `src` in `index.html`.

## Publish on GitHub Pages
Unzip, upload the files to the repository root, then Settings > Pages > Deploy from a branch > main, / (root).

## Troubleshooting
- No email: check Spam, click the FormSubmit activation link, then send a new test.
- Old design still showing: hard refresh the page.
- Log in is hidden until Supabase details are in `config.js`.
- Never put a Supabase service-role key in `config.js`.
