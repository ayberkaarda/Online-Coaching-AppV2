# Sign-in captcha

Stops automated password guessing (threat S5 in [THREAT-MODEL.md](../security/THREAT-MODEL.md)). The limit in `/api/auth/sign-in` covers only the web form: anyone who knows the public `anon` key can call the auth server directly. A captcha is checked by the auth server itself, so there is no way around it.

It is **off** until the steps below are done. The code uses Cloudflare Turnstile.

## What it covers

Measured on 2026-12-28 with auth server v2.195.0 and the captcha on:

| Request                                                       | Needs a token |
| ------------------------------------------------------------- | ------------- |
| Sign in with a password                                       | yes           |
| Ask for a password reset                                      | yes           |
| Refresh a session, open a link from an e-mail                 | no            |
| Any request with the service role key (coach sends the reset) | no            |

People who are already signed in notice nothing.

## Turning it on

The order matters. Once step 4 is done, an app without captcha support cannot sign in.

1. In the Cloudflare dashboard, open _Turnstile_ and add a widget in _Managed_ mode with the domain of the web app. You get a site key (public) and a secret key.
2. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` for the web app and deploy it again. The value is built into the bundle. Do the same for **every** web deployment that uses this Supabase project, previews included, and add their domains to the widget: without the key they cannot sign in after step 4. The widget now shows on `/login`, `/forgot-password` and `/captcha`, but is not required yet.
3. Release a mobile build that has captcha support, with `EXPO_PUBLIC_WEB_URL` pointing to that web app, and wait until people have updated. The app needs no key: it opens `/captcha` of the web app when the auth server asks for a token.
4. In the Supabase dashboard, under _Authentication → Attack Protection_, turn on the captcha, choose Turnstile and enter the **secret** key. The secret belongs only there, not in the repository or in an environment variable of the app.
5. Check: sign in on the web and on a phone, ask for a password reset, and send one from the coach's client page.

If Cloudflare cannot be reached, nobody can sign in or ask for a reset until it is back or the captcha is turned off. These attempts do not count as wrong passwords.

To turn it off, disable it in Supabase first, then remove the site key.

## Trying it locally

Cloudflare publishes keys for tests: site key `1x00000000000000000000AA` and secret `1x0000000000000000000000000000000AA` always pass. Give the secret to the local auth server:

```toml
[auth.captcha]
enabled = true
provider = "turnstile"
secret = "1x0000000000000000000000000000000AA"
```

Do not commit this. The end-to-end tests sign in without a captcha.
