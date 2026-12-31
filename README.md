# 🎮 FragBeats — Game. Edit. Vibe.

> A short-form gaming clip platform for Indian gamers. Upload your best frags, add lo-fi beats, and share with a community that gets it.

🔗 **Live:** [fragbeats.vercel.app](https://fragbeats.vercel.app)

---

## 🚀 What is FragBeats?

FragBeats is a **TikTok-style gaming clip app** built specifically for Indian gamers. Upload 10–45 second clips from BGMI, Valorant, Free Fire, COD Mobile, GTA V and more — with lo-fi music built right in.

No noise. No dancing. Just frags and vibes.

---

## ✨ Features

- 🔐 **Accounts** — email login with a unique username, onboarding, account deletion
- 📤 **Upload** — trim the clip; videos are made smaller on the player's device (720p, `src/lib/compress.js`), automatic thumbnail, game, title and beat
- ▶ **Feed** — full-screen vertical feed with Latest and Following tabs, tap to pause, double tap to like
- 🎵 **Music** — 8 original loops (`public/audio`) that play with the clip and in the mini player
- 🎬 **Explore, Collections, Search** — filters, shelves by game, clips and creators
- ❤️ **Likes, comments with replies, saves, follows, reports**
- 🚫 **Block and report players**, agree to the rules, delete the account at `/delete-account`
- 🔔 **Notifications** — live badge, optional alerts on the device, also when the app is closed
- 📊 **Analytics and leaderboard**
- 🔗 **Link previews** — a shared clip shows its own title and picture (`api/clip.js`)
- ⚔️ **Challenge of the week** — join with a clip, most likes on Sunday night wins a badge
- 💰 **ClipCash** — fans pay a creator directly by UPI, the creator confirms it, the fan's name shows on the clip
- 🛡️ **Admin page** — reports, suspensions, challenges, ClipCash, messages and waitlist at `/admin`
- 🌙 **Dark and light theme**
- 📱 **PWA** — installable, opens offline

---

## 🛠️ Tech stack

React, Vite, Tailwind CSS, React Router, Lucide icons, the Saira font, Supabase (auth, database, storage), Vercel.

---

## 🗄️ Database

The migrations are in `supabase/migrations`. The rules that matter:

- Likes and views are counted by the database, never by the app.
- Notifications are written by database triggers, never by the app.
- Email addresses and the verified badge cannot be read or changed through the public API.
- Everyone can delete only their own clips, comments and files. File names start with the owner's user id.
- Waitlist entries and contact messages are in the tables `waitlist` and `contact_messages`. Admins see them at `/admin`.
- A challenge runs from Monday to Sunday, India time. The database picks the winner when someone opens the app after that. It counts only likes from other players, given before the week ended.
- ClipCash never touches money. UPI IDs are in `private.clipcash_accounts`; only a logged-in fan who opens Support on a clip can read one. Admins can switch it off for an account.
- Alerts on phones: a trigger on `notifications` calls the edge function `supabase/functions/send-push`. It made its own push keys, which are stored in `private.push_settings`. Deploy it with JWT checking off; it checks a secret of the database instead.
- Admins are listed in `private.admins`. The database checks every admin action. To add one, run in the SQL editor:
  `insert into private.admins select user_id from profiles where username = 'their_username';`

To give a creator the verified badge, set `verified` in the `profiles` table in the Supabase dashboard.

**Password emails** need two settings in the Supabase dashboard, under Authentication: a custom SMTP server
(the built-in one only sends to your own team), and `https://fragbeats.vercel.app/**` in the redirect URLs.

---

## ⚡ Run it

```bash
npm install
npm run dev     # local version
npm run lint
npm run build
```

The Supabase URL and publishable key are in `src/lib/supabase.js`. Both are public by design.

Pushing to `main` deploys to [fragbeats.vercel.app](https://fragbeats.vercel.app).

---

## 👨‍💻 Built By

**Aman Pathan** — BCA Graduate, Frontend Developer, Gamer  
📍 Latur, Maharashtra  
🔗 [Portfolio](https://amanulla-pathan.github.io) • [LinkedIn](https://linkedin.com/in/amanulla-pathan) • [GitHub](https://github.com/Amanulla4)

---

> *"Built at midnight. Fueled by lo-fi. Made for gamers."* 🎮🎵
