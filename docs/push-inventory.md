# GitHub Push Inventory

Repository: https://github.com/rushik-paladugu/laxman-firewood.git

- Push-ready files: **149** (3.58 MiB)
- UTF-8 text files: **102** (524.5 KiB)
- Binary files needing separate upload if using UTF-8-only connector push: **47** (3.07 MiB)

Excluded: `.env`, `node_modules/`, `dist/`, `qa-screenshots/`, `.playwright-browsers/`, `*.tsbuildinfo`, native build folders, Capacitor copied web assets/config, keystores and secret files.

## Binary files

- `android/app/src/main/res/drawable-land-hdpi/splash.png` — 34.1 KiB
- `android/app/src/main/res/drawable-land-mdpi/splash.png` — 18.7 KiB
- `android/app/src/main/res/drawable-land-xhdpi/splash.png` — 57.4 KiB
- `android/app/src/main/res/drawable-land-xxhdpi/splash.png` — 75.3 KiB
- `android/app/src/main/res/drawable-land-xxxhdpi/splash.png` — 93.5 KiB
- `android/app/src/main/res/drawable-port-hdpi/splash.png` — 33.9 KiB
- `android/app/src/main/res/drawable-port-mdpi/splash.png` — 18.8 KiB
- `android/app/src/main/res/drawable-port-xhdpi/splash.png` — 58.1 KiB
- `android/app/src/main/res/drawable-port-xxhdpi/splash.png` — 73.6 KiB
- `android/app/src/main/res/drawable-port-xxxhdpi/splash.png` — 92.5 KiB
- `android/app/src/main/res/drawable/splash.png` — 18.7 KiB
- `android/app/src/main/res/mipmap-hdpi/ic_launcher.png` — 3.2 KiB
- `android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png` — 7.2 KiB
- `android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png` — 3.2 KiB
- `android/app/src/main/res/mipmap-mdpi/ic_launcher.png` — 2.0 KiB
- `android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png` — 4.8 KiB
- `android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png` — 2.0 KiB
- `android/app/src/main/res/mipmap-xhdpi/ic_launcher.png` — 4.2 KiB
- `android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png` — 9.8 KiB
- `android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png` — 4.2 KiB
- `android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png` — 6.5 KiB
- `android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png` — 15.1 KiB
- `android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png` — 6.5 KiB
- `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png` — 8.9 KiB
- `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png` — 20.9 KiB
- `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png` — 8.9 KiB
- `android/gradle/wrapper/gradle-wrapper.jar` — 47.6 KiB
- `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` — 10.4 KiB
- `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-1.png` — 60.7 KiB
- `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-2.png` — 60.7 KiB
- `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png` — 60.7 KiB
- `public/assets/firewood-hero-1125.webp` — 111.5 KiB
- `public/assets/firewood-hero-1600.jpg` — 313.5 KiB
- `public/assets/firewood-hero-1600.webp` — 185.6 KiB
- `public/assets/firewood-hero-640.webp` — 47.4 KiB
- `public/assets/firewood-hero-900.webp` — 80.7 KiB
- `public/icons/icon-180.png` — 8.3 KiB
- `public/icons/icon-192.png` — 8.9 KiB
- `public/icons/icon-512.png` — 23.4 KiB
- `resources/firewood-hero-source.webp` — 407.0 KiB
- `resources/icon-background.png` — 5.2 KiB
- `resources/icon-foreground.png` — 55.0 KiB
- `resources/icon.png` — 12.3 KiB
- `resources/splash.png` — 60.7 KiB
- `store-assets/app-icon-1024.png` — 12.3 KiB
- `store-assets/google-play-feature-graphic-1024x500.png` — 839.5 KiB
- `store-assets/splash-preview.png` — 48.2 KiB

## Website build note

Vite build can complete from text files alone, but the deployed website will have broken hero/icon/splash images until binary assets are uploaded. Upload at least `public/assets/firewood-hero-*` and `public/icons/icon-*.png` before public Vercel deploy. Native/store assets are also binary and should be uploaded with the repo or ZIP.
