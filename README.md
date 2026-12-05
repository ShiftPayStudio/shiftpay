# ShiftPay v1.0 (PWA starter)

## Included
- Responsive salary and overtime calculator
- User-configurable hourly rate, regular hours and overtime multiplier
- Overnight shift support and unpaid break
- Local work history saved in the browser
- Monthly totals and CSV export
- English, Bahasa Melayu, Indonesian, Spanish, French, Portuguese and Hindi UI labels
- Currency formatting for major currencies
- PWA manifest and offline cache

## Important limitations
- This is a starter version, not payroll/legal advice.
- The current version calculates one daily shift per saved record.
- Records are stored locally in the browser on this device. Clearing browser data can erase them.
- Currency selection changes formatting only; it does not perform foreign-exchange conversion.
- No user accounts, cloud sync, payment processing, AdSense or AdMob integration yet.
- A PWA is not an Android APK. An APK/AAB wrapper and testing are a separate next phase.
- Service worker/PWA installation requires HTTPS hosting (for example GitHub Pages).

## Test locally
Open index.html in a browser for basic calculator testing. PWA install/offline features require HTTPS hosting or localhost.

## Publish free with GitHub Pages
1. Create a GitHub account and a new public repository named `shiftpay`.
2. Upload `index.html`, `app.js`, `manifest.webmanifest`, `sw.js`, and `icon.svg` to the repository root.
3. In repository Settings > Pages, choose Deploy from a branch, select `main` and `/ (root)`, then Save.
4. Wait for the published URL shown by GitHub Pages, then open it on Android Chrome.
5. Use Chrome menu > Install app or Add to Home screen.

Do not put passwords, API keys or payment secrets in these files.

## Next development phase
Before monetization: test calculations, add edit-record support, robust localization, privacy policy, support/contact page, accessibility, analytics consent where required, and account/cloud backup only if needed. AdSense approval is not guaranteed. Native AdMob requires a separately packaged Android app and compliance with Google policies.
