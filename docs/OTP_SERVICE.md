# Downloadable Java OTP sample

`src/assets/OtpService.java.txt` is source text displayed and downloadable from the React Local Database page. It is not compiled by the React app, called by its authentication flow, or part of the Android Gradle project. The app's phone authentication continues to use Firebase.

The sample reads these values at runtime and never includes credentials in the source:

- Email: `SMTP_HOST`, optional `SMTP_PORT` (defaults to `587`), `SMTP_USER`, `SMTP_PASSWORD`
- SMS: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_SENDER_NUMBER`

Set these only in the trusted Java service's server environment. Do not put them in React `VITE_` variables, client storage, or the repository. This repository does not currently define a standalone Java build or deployment for this sample; if it is adopted as a real service, create and secure its own Java project and backend API before connecting it to application authentication.
