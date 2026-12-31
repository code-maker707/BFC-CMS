This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Supabase Environment

Copy `.env.example` to `.env.local` and replace the placeholders with your Supabase project URL and publishable key. Keep `.env.local` private; it is ignored by Git.

The app uses Supabase Auth for sign-in and self-service account registration, and accesses `profiles`, `complaints`, `complaint_comments`, and `worker_reports` with the signed-in user's session. Sign-in is shared by all roles; the dashboard role comes from the trusted `profiles.role`, never from client-submitted sign-up data. Sign-up allows people to request Worker access, but every new account is created as a User. Missing profiles are created for authenticated users with the least-privileged User role; any Worker access request remains pending until an Admin approves it. Admins can review pending `profiles.requested_role` values, grant User, Worker, or Admin access to existing profiles, and activate or deactivate accounts. The separate `/dashboard/accounts` page lets Admins invite accounts by email, change account types, deactivate accounts, and permanently remove accounts that have no linked complaint or work-report history. Permanent removal requires typing the account email and cannot remove the current Admin or the last active Admin. The Account Settings section displays account details for every role. Every active signed-in account can view all complaints, including complaints submitted before the account was created; submission and management actions remain role-restricted. Complaint comments are shared with the submitter, assigned Worker, and active Admin; internal comments are hidden from Users. Admins can assign complaints to active Workers, manage complaint statuses, and manage account access. Optional image/PDF evidence is uploaded to the `complaint-attachments` Storage bucket.

Inviting and permanently removing accounts require `SUPABASE_SERVICE_ROLE_KEY` to be configured as a server-only environment variable (for example, in `.env.local` locally and the deployment platform's secret settings in production). Never prefix it with `NEXT_PUBLIC_` or expose it in browser code. Ordinary sign-in, sign-up, role changes, and account activation continue to use the signed-in user's Supabase session.

Configure Row Level Security before deployment. Apply the migrations in `supabase/migrations/` in order, including the complaint-comments migration and the complaint-read migration. All authenticated users need permission to select all complaint rows; complaint inserts must still require `user_id = auth.uid()`. Keep complaint updates, assignments, profile role/requested-role/active-status changes, and account management restricted to trusted roles. Users must not change their own `profiles.role` or `profiles.is_active`; public sign-up intentionally creates User accounts only. The app prevents an Admin from removing their own active Admin access and requires at least one active Admin to remain. The `complaint-attachments` bucket needs policies that let users upload, read, and remove only objects under a first-level folder matching their auth user ID. These policies are the database security boundary; the app also checks roles in each Server Action. The service-role key is used only in server-side admin account actions and must remain secret.

In the Supabase Dashboard, open **SQL Editor**, run `20261201000000_complaint_comments.sql`, and then run `20261202000000_complaint_read_all_authenticated.sql`. The first migration reloads PostgREST's schema cache. If the app shows `PGRST205`, verify that the migration ran successfully in the same Supabase project referenced by `NEXT_PUBLIC_SUPABASE_URL`.

Complaint submissions use the `complaints` columns `user_id`, `title`, `category`, `priority`, `description`, and `attachment_url`, with database defaults for the ticket number and status. Evidence accepts JPEG, PNG, WebP, GIF, or PDF files up to 10 MB. Existing `attachment_url` and `resolution_image_url` values are shown as links only when they contain absolute HTTP(S) URLs.

Run the app with:

```bash
npm run dev
```

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
