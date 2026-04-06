# Rap Battle Archives

Rap Battle Archives is a Next.js + Supabase application for managing and browsing rap battle ecosystem data, including emcees, crews, leagues, events, tournaments, judges, divisions, and battles.

## Highlights

- Public browsing flow for archive data.
- Authenticated admin area with dedicated management sections.
- Supabase auth integration for sign-up, login, and password recovery flows.
- UI built with Tailwind CSS and shadcn/ui components.
- TypeScript-first project structure using the Next.js App Router.

## Tech Stack

- Next.js (App Router)
- React 19
- TypeScript
- Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- Tailwind CSS
- shadcn/ui + Radix UI

## Routes Overview

- `/emcees`: primary public landing area (root `/` redirects here)
- `/auth/*`: authentication and account recovery screens
- `/admin/*`: protected admin experience
- `/admin/overview`: admin home ( `/admin` redirects here )
- `/admin/emcees`, `/admin/crews`, `/admin/judges`, `/admin/battles`, `/admin/divisions`, `/admin/leagues`, `/admin/events`, `/admin/tournaments`, `/admin/users`, `/admin/storage/*`

## Getting Started

1. Install dependencies.

```bash
npm install
```

2. Create a `.env.local` file in the project root.

3. Add required environment variables.

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

4. Start the development server.

```bash
npm run dev
```

5. Open http://localhost:3000.

## Scripts

- `npm run dev`: start local development server
- `npm run build`: create production build
- `npm run start`: run production server
- `npm run lint`: run ESLint

## Project Structure

- `app/`: App Router pages, route groups, and layouts
- `components/`: reusable UI and feature components
- `lib/`: utilities and Supabase client/server helpers
- `hooks/`: custom React hooks
- `types/`: shared TypeScript types

## Authentication Notes

- Supabase auth is configured for client, server, and proxy usage.
- Admin pages live under `/app/admin` and are intended for privileged users.

## Deployment

The app can be deployed to Vercel or any Node-compatible host that supports Next.js.

Set the same environment variables in your deployment platform:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

## License

Add your preferred license information here.
