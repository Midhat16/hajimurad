# Haji Murad Eye Hospital Trust — Website

Public website and admin/doctor portals for Haji Murad Eye Hospital Trust,
Gujranwala: appointment booking, doctors, services, technologies, patient
education articles, gallery, newsletters, internships and more — all content
is managed from the admin panel and stored in Firebase.

## Stack

- **Next.js 16** (App Router, static export) + **React 19**
- **Firebase** — Firestore (data), Authentication (admin + doctor accounts),
  Storage (uploaded media)
- **Tailwind CSS 4**, Framer Motion, TipTap (article editor)
- **Nodemailer** (booking/status emails via API routes, server deployments)
- Image uploads: Cloudinary (primary), ImgBB (fallback), Firebase Storage

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in your Firebase + provider values
npm run dev                  # http://localhost:3000
```

A build requires the six `NEXT_PUBLIC_FIREBASE_*` variables — see
`.env.example` for the full list (SMTP, admin email, WhatsApp and upload
providers are optional/feature-specific).

## Scripts

| Command         | Purpose                          |
| --------------- | -------------------------------- |
| `npm run dev`   | Local development server         |
| `npm run build` | Production build (static export into `out/`) |
| `npm run lint`  | ESLint                           |
| `node scripts/seed.js` | Seed base content into Firestore |

## Deployment notes

- `npm run build` produces a **static export** in `out/`, suitable for static
  hosting. Bookings are written directly to Firestore, so they work on
  static hosting too.
- The **email API routes** (`/api/send-email`, `/api/internship-email`) only
  run on a Node/Vercel-style deployment and need the `SMTP_*` variables
  there; on static hosting no booking emails are sent.
- **Security rules are version-controlled** and must be deployed after
  changes:
  ```bash
  firebase deploy --only firestore:rules,storage.rules
  ```
  Doctor passwords live only in Firebase Auth; see `firestore.rules` and
  `storage.rules` for the access model (single admin, defined in
  `adminConfig/settings`).

## Project layout

- `src/app/` — routes (public site, `/admin`, `/doctor`, `/api`)
- `src/components/` — UI components (incl. the appointment booking modal)
- `src/lib/` — Firebase setup, upload/email/WhatsApp helpers, shared utils
- `scripts/` — one-off Firestore seed/update scripts (use the same
  `NEXT_PUBLIC_FIREBASE_*` env vars as the app)
