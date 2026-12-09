# Vetron POS — Standalone Marketing Website

This folder (`apps/website`) is a **completely standalone static website** for **Vetron POS** with zero build steps or backend dependencies.

## How to Host Separately
1. Open `script.js` and update `VETRON_APP_URL` to the URL where your Vetron POS app is hosted (for example `https://pos.yourdomain.com`).
2. Upload the contents of `apps/website/` (`index.html`, `styles.css`, `script.js`) to any static hosting provider:
   - **Netlify / Vercel / Cloudflare Pages**: point the publish directory to `apps/website`.
   - **cPanel / Apache / Nginx / S3**: upload the 3 files directly to `public_html` or your bucket.
