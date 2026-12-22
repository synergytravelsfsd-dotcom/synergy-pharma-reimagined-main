# Synergy Pharma website technical audit

Date: 22 December 2026  
Live site: https://www.synergypharma.com.pk

## Stack

- Vite 5 + React 18 + TypeScript
- React Router 6 single-page application
- Tailwind CSS + shadcn/ui
- Hosting: static files on Hostnext/cPanel
- Contact form: `public/contact.php`
- SPA fallback: `public/.htaccess`

## Existing public routes

`/`, `/about`, `/services`, `/products`, `/partners`, `/contact`

## Brand

- Navy, teal/green and blue accent
- DM Serif Display + Plus Jakarta Sans
- Existing poultry photography reused; dairy and Farm Club hero images added for this programme

## What the public site does not have

- No public CMS
- No customer authentication
- No public product database
- No payment gateway
- No WhatsApp Business API
- No OTP provider

A separate Next.js CRM exists locally and is **not** connected to this website. Farm Club does not invent or reuse that CRM’s endpoints, credentials or schema.

## Issues found and later fixed

- Existing pages shared one homepage title and canonical URL.
- Contact form ignored `contact.php` failures and always reported success.
- Repo lint failed on Contact, shadcn empty interfaces and Tailwind `require()`.
- Farm Club PHP routing depended on `REQUEST_URI` after Apache rewrite.
- Membership numbers were generated from row counts.
- Server registration did not require poultry or dairy fields.
- Mobile navigation did not expose the Farm Club submenu.
- Production `robots.txt` had no sitemap or private-route rules.

## Farm Club architecture decision

Keep the existing Vite site. Add Farm Club routes and UI. Persist Phase 1 data in SQLite:

- Local development: Vite middleware using `node:sqlite`
- Production: PHP + SQLite under `public/api/farm-club/`

This matches Hostnext PHP hosting without introducing a new frontend framework.
