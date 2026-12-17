# Pixel Coach

A personal training app with pixel-art workouts and a plan that adapts to what you actually did and how you slept.

It's a web app (React + TypeScript + Vite) that installs on an iPhone home screen like a native app. Everything is stored on the device for now.

## What it does today

- **Sign-in and onboarding.** Create an account (email and password, kept on this device for now, with the password stored only as a salted PBKDF2 hash), then a three-step setup: about you (height, weight, age, gender, in ft/lb or cm/kg), your goal (a race with type, distance preset such as Sprint, Olympic, 70.3, Ironman, half marathon or century, name, date and place, or a "get fitter" block), and your training. Each account has its own data; anything saved before sign-in existed moves to the first account created. Sign-in goes through `src/auth/auth.ts`, so a cloud provider can replace the on-device one later.
- **Goal and plan.** Pick an event (date and distance) or a "get fitter" block, your sports, days per week and current training hours. The planner builds a periodised plan: base, build, peak and taper weeks, with a lighter week every fourth week, one long session on your chosen day, quality sessions spaced apart and an optional strength day. Multi-sport goals (e.g. swim, bike, run) rotate sports and give the long day to the bike.
- **Uploads from anywhere.** `.fit`, `.gpx` and `.tcx` files from Garmin, Strava, Apple Watch exporters (HealthFit, RunGap), Wahoo, Coros, Zwift and others. Sport names from all of these are mapped to the app's sports. Re-uploading the same workout is ignored. You can also log a workout by hand with a perceived effort.
- **Adaptation.** Every time you upload or log sleep, the plan is re-evaluated from scratch (the base plan is never mutated):
  - planned sessions are matched to uploads on the same day and marked done or missed;
  - short sleep last night tones today down, and a few short nights swap upcoming hard sessions for easy ones;
  - a spike in training load (last 7 days vs your 4-week average) makes the next 3 days shorter and easy;
  - missing most sessions for two weeks eases the next week back in;
  - consistently doing more than planned while recovering well adds 10% to easy and long sessions;
  - easy sessions done at too high a heart rate trigger a "slow down" note (needs your max HR).
- **Readiness score** on the Today screen from sleep and load.
- **Pixel art** for run, bike, swim, strength, hike, walk, row, yoga, ski and other, plus rest, sleep and trophy sprites. They're 16x16 grids in `src/pixel/sprites.ts`, easy to edit or add to.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # engine, importer and sprite tests
npm run build    # production build in dist/
```

To use it on an iPhone, deploy `dist/` to any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages), open it in Safari, then Share → Add to Home Screen.

## Layout

```
src/
  domain/      types, sport mapping, date helpers
  importers/   FIT, GPX and TCX parsers
  engine/      planner, adaptation rules, training load
  pixel/       sprites and the <PixelIcon> component
  auth/        sign-in (on-device accounts behind a provider interface)
  state/       on-device storage, one store per account
  ui/          screens
```

## Next steps

- Cloud accounts and sync (e.g. Supabase) behind the existing auth interface
- Race search (e.g. RunSignup's public race API) to pick a race instead of typing it
- Strava and Garmin sync through their APIs (needs a small backend for OAuth)
- Apple Health (workouts and sleep) through a small iOS Shortcut or native wrapper
- Sleep import from Garmin, Whoop, Fitbit, Oura
- Pace and power targets from recent performances
