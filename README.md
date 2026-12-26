# 🎄 Aurel Quest ✧

A Christmas task game for scouts. English and Arabic.

- `web/`: the website (GitHub Pages)
- `supabase/`: database, security rules and the account-creation function
- `scripts/` + `.github/workflows/`: deployment and the daily notification

## Setup (in this order)

### 1. Supabase (database)
1. Create a free project at supabase.com.
2. **SQL Editor**: paste all of `supabase/schema.sql` and press Run.
3. **Authentication > Sign In / Providers**: turn OFF "Allow new users to sign up".
4. **Edge Functions**: make sure the function is named exactly `create-user`, contains the updated `supabase/functions/create-user/index.ts`, and is deployed.
5. **Authentication > Users > Add user**: email `creator@aurel.invalid`, a strong password, tick auto-confirm.
6. Back in **SQL Editor**, run:
   ```sql
   insert into profiles(id,username,name,role,bal)
   select id,'creator','Creator','creator',0 from auth.users where email='creator@aurel.invalid';
   ```

### 2. Notification keys
Open `keys.html` in your browser and copy the two keys.

### 3. Settings
In `web/config.js` put your Project URL, anon (or publishable) key (Supabase: Project Settings > API keys) and the VAPID **public** key.

### 4. GitHub
1. Create a repository and upload everything in this folder, keeping the folder structure. Check that `.github/workflows/` was uploaded (it is a hidden folder).
   With git:
   ```bash
   git init -b main && git add . && git commit -m "Aurel Quest"
   git remote add origin https://github.com/YOUR-NAME/aurel-quest.git
   git push -u origin main
   ```
2. **Settings > Pages > Source**: GitHub Actions.
3. **Settings > Secrets and variables > Actions**, add these secrets:

| Secret | Value |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role (or secret) key. **Secret** |
| `VAPID_PUBLIC_KEY` | public key from step 2 |
| `VAPID_PRIVATE_KEY` | private key from step 2. **Secret** |
| `VAPID_SUBJECT` | `mailto:your@email.com` |

4. **Actions > Deploy website > Run workflow**. Your link appears when it finishes.

### 5. First test
1. Log in as your `creator` account → open **People** → add scouts (`user`) or leaders (`admin`). (Add at least one admin and 3 scouts.)
2. On a scout's phone, log in and press **Turn on notifications**. On iPhone (iOS 16.4+), first use Share > Add to Home Screen and open the app from there.
3. **Actions > Daily task > Run workflow** to test the notification.

## Features
- Roles: **creator**, **admin** (leader), **user** (scout) with one-time persistent login.
- Daily random task push notification (via GitHub Actions + Web Push) with **Accept / Decline** and live countdown timer.
- **Aurel (`✧`, `AUR`)** Christmas currency mapped to ornaments (🎄 Tree = 10 ✧, 🦌 Reindeer = 20 ✧, 🎅 Santa = 35 ✧, 🌟 Star = 50 ✧).
- **Secret Santa** with courier delivery (only the creator can see who sent a gift).
- **FYP / Showcase Feed** where all scouts see completed tasks, react with emojis (`🎄 ❤️ 🔥 👏 ⭐ 😂`), and comment.
- Full **Arabic (RTL)** and **English (LTR)** support.

## Why Supabase?
Because GitHub Pages only hosts static files, storing data in a public GitHub repo would expose passwords and Secret Santa senders. **Supabase** gives you free server-enforced privacy (RLS + SQL functions), real logins, photo/video storage, and scheduled daily push notifications without running your own server.

## Good to know
- If you already ran an older `supabase/schema.sql`, re-run the new `reactions` / `comments` tables and `toggle_reaction`, `add_comment`, `delete_comment` + updated `get_state()` function in **SQL Editor**.
- The daily task goes out about 09:00 Cairo time. GitHub can run it late. Edit the `cron` line in `daily.yml` to change it (UTC).
- Forgot a password: change it in Supabase > Authentication > Users.
- Free plans have limits (storage especially). Keep videos short and check the current limits on Supabase.
- A free Supabase project can be paused after a period of inactivity.
- Scouts may be children: get parents' permission, use first names only, and delete the project when the season ends.
