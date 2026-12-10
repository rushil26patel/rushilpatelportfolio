# Rushil Patel Portfolio

This is the civil engineering portfolio for Rushil Patel, hosted on the Netlify project at [rushilpatelportfolio.netlify.app](https://rushilpatelportfolio.netlify.app/). It includes grouped construction experience, projects, education, skills, and direct email and LinkedIn links. The site uses static HTML, CSS, and JavaScript, with Netlify Identity for owner access, Netlify Database (Postgres and Drizzle) for published edits, and Netlify Blobs for photographs and PDFs uploaded from the dashboard. No paid custom domain or external CMS account is required.

## Owner access

1. In this project's Netlify dashboard, open **Identity → Invite users** and invite your owner email. The project is invite-only with email confirmation required. This is a site Identity user, separate from your Netlify team login.
2. Open the invitation from your inbox after the site deploys and set a password. In the Identity user list, the project owner must give that account the exact role `portfolio-owner`. Do not grant this role to other accounts. No Git service or repository credential is needed for sign-in.
3. Open `/admin/` on the live site and sign in. If the role was just added, sign out and sign in again. Use **Reset password** if needed.

## Editing and publishing

- Use **Homepage and contact** to change your profile, cover, contact information, LinkedIn, or résumé PDF. Use **About** to edit the biography, and **Colors and branding** to update the color palette. Use **Certifications** to add credentials and upload evidence. The public site hides certifications and résumé navigation until content exists.
- Under **Experience** or **Projects**, add or remove items and use **Move up** and **Move down** to reorder them. In a gallery, upload each real photograph, enter its caption, and place the intended cover first. Upload the same Akshardham cover in **Homepage and contact** to use it across the opening section. Dashboard images are resized and converted to WebP before upload; PDFs are limited to 4 MB.
- Select **Preview draft** to review edits, then **Publish updates** to make them visible to visitors. An unpublished editing session is not autosaved; keep the tab open until publishing. Published dashboard edits persist across Git deploys and take precedence over the defaults. Uploads are not public until referenced by a published update.
- For source edits, change `public/content.js`, `public/index.html`, or `public/styles.css` in the project repository. The Git content is the initial portfolio and the static fallback. If dashboard content has already been published, use the dashboard to update the live visitor-facing copy. Edit `public/index.html` for social-share metadata. Original source photographs can go in `public/assets/` with the filenames listed in `public/content.js`; missing photographs are omitted without placeholders.

## Development and deployment

- With Node.js 22.12+ and the Netlify CLI installed, run `npm ci` and `netlify dev --port 8889` for local development. Check Identity against a deployed HTTPS version, not a local server.
- Netlify deploys from the production branch configured in **Deploys** and applies the migration in `netlify/database/migrations/`. View the deploy log for build or migration errors. Restoring a prior code deploy does not roll back separately stored dashboard edits or files.
- To attach a custom domain later, add it under **Domain management** and follow Netlify's DNS and HTTPS steps. Update `siteUrl` in `scripts/site.mjs` and redeploy so the canonical URL, sitemap, and social metadata point to the primary domain.
- After the first production deploy, check desktop and mobile navigation, theme switching, and the email and LinkedIn links. Upload genuine photos before checking lightbox buttons, arrows, and swipe. Verify `/admin/` with the invited owner account and check that a signed-out session cannot publish.
