# FixTile: game + photo admin
`index.html` is the updated game, `admin/` the admin site, `assets/` shared code, `supabase/setup.sql` the backend. Nothing is deployed yet.

## 1. Supabase (once)
1. Create a project at supabase.com.
2. SQL Editor: paste all of `supabase/setup.sql` and Run. This creates the tables, security rules and the `fixtile` storage bucket (public read, 10 MB, JPG/PNG/WebP). Check it under Storage.
3. Authentication: turn OFF new user sign-ups. Under Users, add your user (email, long password, auto-confirm).
4. SQL Editor, with your email:
   `insert into public.admins select id from auth.users where email='you@example.com';`
5. Copy the Project URL and the publishable (or anon) key into `assets/config.js`.
   Never use the secret / service_role key.

## 2. Deploy
Upload the whole `fixtile` folder, keeping its structure, to a static host such as Netlify, Cloudflare Pages or GitHub Pages (HTTPS).
The game is at `/index.html`, the admin at `/admin/login.html`.

Progress is stored per web address. Players keep it only if the game stays at the same address; a local file's progress does not move to a website.

## 3. Upload and publish from your phone
1. Open `/admin/login.html` in Chrome and log in.
2. Bulk upload: tap Choose files and select photos.
3. Pick a category, tick Publish now (or publish later), tap Upload. Keep the page open until it finishes.
4. In Gallery use Publish / Unpublish, Edit or Delete.
5. Reopen the game to see changes.

Tips: use photos you have the right to use. Set the camera to JPG (HEIC is not supported). About 2000 px on the long side is plenty. Shapes between 2:3 and 3:2 play best.

## How the game picks photos
Mixed uses every published photo. Each level keeps its photo, unused and least recently shown ones are chosen first, and repeats happen only when levels outnumber photos. Built-in artwork appears when there is no photo or it cannot load.

## Security notes
Only users listed in `admins` can write (enforced by Row Level Security). The bucket is public, so an unpublished file is reachable by someone who already has its exact URL.
