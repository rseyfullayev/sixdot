# sixdots frontend

React, Vite, React Router, and shadcn/ui power the local Braille learning interface. The public routes are `/`, `/login`, and `/register`. The authenticated routes are `/dashboard`, `/lessons`, `/lessons/:id`, `/practice`, `/progress`, and `/settings`.

Run `npm run dev` from this directory after starting the root API and local PostgreSQL. Vite proxies `/api` to the Node server. Bloom design tokens live in `src/bloom.css`; shared route styles are in `src/pages.css`. The virtual Braille device boundary is in `src/lib/device.ts`.

Use `npm run build` and `npm run lint` to verify the frontend. The root `npm run test:ui` checks the complete browser workflow.
