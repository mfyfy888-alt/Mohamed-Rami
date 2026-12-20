# Mohamed Rami | Web Developer Portfolio (محمد رامي | مطوّر مواقع)

A fast, bilingual (Arabic RTL / English LTR), portfolio website built with **React + TypeScript + Vite + Tailwind CSS + Framer Motion**, backed by **Firebase Firestore**, **Firebase Authentication**, and **Firebase Storage**, ready for deployment on **Cloudflare Pages** as an installable **PWA**.

---

## 1. Run Locally

```bash
npm install
npm run dev
```

To create a production build and preview it locally:

```bash
npm run build
npm run preview
```

---

## 2. Dynamic Content & Private Admin Dashboard (`/admin`)

Projects and editable site settings (contact links, services, packages, and FAQ) are stored in **Cloudflare/Firebase-backed Firestore** and managed through a protected private dashboard at:

```
/admin
```

There is intentionally **no link** to `/admin` anywhere in the public navigation bar or footer, and `/admin` is marked `noindex, nofollow` and disallowed in `robots.txt`.

### Admin Dashboard Features
- Protected by **Firebase Authentication (Email & Password)** and **Firestore Security Rules**.
- Limited to a **single verified admin account** (the site owner's email). Any other authenticated user is denied access.
- **Projects**: Add, edit, delete (with confirmation dialog), reorder (up/down), toggle Published / Draft visibility, multi-select technologies with icons, live demo link, optional video URL, cover image, and screenshot gallery.
- **Automatic WebP Upload**: Selected images are automatically resized and compressed to **WebP** in the browser with a live preview and file-size comparison before uploading to Firebase Storage (you can also paste a direct HTTPS URL).
- **Site Settings**: Edit WhatsApp number, display phone, Facebook link, default WhatsApp greeting, Services, Packages (including hidden/visible prices), and FAQ.
- **One-Click Seed**: On first login when Firestore is empty, click **"Seed Al Atawla & Default Settings"** inside `/admin` to initialize the **Al Atawla (العتاولة)** project and default settings in Firestore.

---

## 3. Firebase Setup Steps

1. **Create / Open your Firebase Project**
   - Go to [Firebase Console](https://console.firebase.google.com/) and open your provisioned project (or create a new one if deploying independently).
   - If you switch to a new Firebase project, update `firebase-applet-config.json` with your web app config and exact `firestoreDatabaseId`.

2. **Enable Email & Password Authentication**
   - Open **Build → Authentication → Sign-in method**.
   - Click **Email/Password**, toggle **Enable**, and click **Save**.
   - Go to the **Users** tab → **Add user**, and create the single admin account using your owner email and a strong password.
   - Open the verification link sent to your email (or trigger it directly from `/admin` after signing in) because `firestore.rules` enforces `request.auth.token.email_verified == true`.

3. **Add Authorized Domains for Cloudflare Pages**
   - Open **Authentication → Settings → Authorized domains**.
   - Click **Add domain** and add:
     - Your Cloudflare Pages domain (e.g. `mohamed-rami.pages.dev`)
     - Any custom domain you attach later (e.g. `mohamedrami.com`)

4. **Enable Firestore Database & Deploy Security Rules**
   - Open **Build → Firestore Database** and confirm your database is active.
   - Review `firestore.rules` in this repo.
   - To change the authorized admin email, edit line 33 of `firestore.rules`:
     ```javascript
     request.auth.token.email == 'your-email@example.com'
     ```
     *(No admin email or password is hardcoded in the frontend client code — access control is enforced solely by Firestore Security Rules.)*
   - Deploy `firestore.rules` via Firebase CLI:
     ```bash
     npm install -g firebase-tools
     firebase login
     firebase deploy --only firestore:rules
     ```
   - *(Optional)* You can also manage admin UIDs via the server-managed `/admins/{uid}` collection in Firestore Console (read-only to clients; all client writes are blocked).

5. **Enable Firebase Storage (for WebP Image Uploads)**
   - Open **Build → Storage** → **Get started**.
   - Configure Storage Security Rules so public visitors can read uploaded project images and only the verified admin email can write:
     ```javascript
     rules_version = '2';
     service firebase.storage {
       match /b/{bucket}/o {
         match /projects/{allPaths=**} {
           allow read: if true;
           allow write: if request.auth != null
             && request.auth.token.email_verified == true
             && request.auth.token.email == 'your-email@example.com'
             && request.resource.size < 5 * 1024 * 1024
             && request.resource.contentType.matches('image/.*');
         }
       }
     }
     ```

6. **Seed Initial Project & Settings**
   - Visit `/admin`, sign in with your verified admin account, and click **"Seed Al Atawla & Default Settings"**.
   - Your **Al Atawla (العتاولة)** project (`https://al-atawla.pages.dev/`) will immediately appear as the first entry on the public site.

---

## 4. Editing Static Brand Copy & Placeholders

Static branding copy and defaults live in `src/data/portfolioData.ts`:

| Item | Where to update | Notes |
| --- | --- | --- |
| **Profile Photo** | `SITE_CONFIG.assets.profilePhoto` | Replace with your real portrait (set `isProfilePhotoPlaceholder: false`). |
| **Bio Text** | `UI_TEXT.about.bio` | Replace with your real bio and experience. |
| **Stats** | `SHOW_STATS` & `STATS` | Hidden by default. Add real numbers and set `SHOW_STATS = true`. |
| **Testimonials** | `TESTIMONIALS` | Hidden by default. Add real client quotes to display automatically. |
| **Production Domain** | `SITE_CONFIG.siteUrl`, `index.html`, `public/robots.txt`, `public/sitemap.xml` | Replace `https://mohamed-rami.pages.dev` with your final domain. |
| **Cloudflare Web Analytics** | `index.html` | Uncomment the `<script>` tag and replace `REPLACE_WITH_CLOUDFLARE_WEB_ANALYTICS_TOKEN`. |

---

## 5. Deploy on Cloudflare Pages

This site is 100% static (client-side SPA + Firebase) and includes ready-to-use Cloudflare Pages files:
- `public/_redirects` — SPA fallback (`/* /index.html 200`) so `/projects/...`, `/admin`, `/privacy`, and custom `404` routes work on page refresh.
- `public/_headers` — Security headers and immutable caching for static assets.
- `public/robots.txt` & `public/sitemap.xml` — Search engine crawling (`Disallow: /admin`) & bilingual hreflang sitemap.

### Cloudflare Pages Build Settings

| Setting | Value |
| --- | --- |
| **Framework preset** | `Vite` |
| **Build command** | `npm run build` |
| **Build output directory** | `dist` |
| **Node.js version** | `20` or later |

---

## 6. PWA (Installable App)

The project uses `vite-plugin-pwa` with gold (`#D4AF37`) and obsidian black (`#0A0A0A`) theme colors, standalone display mode, offline caching, and custom icons in `public/`. An in-app install button appears automatically in the mobile menu and footer for supported browsers, with guided steps for iOS Safari users.
