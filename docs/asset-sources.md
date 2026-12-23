# Asset Sources

## Homepage hero photo

Primary hero image is the owner/user-supplied brighter chopped-firewood photo:

- Original supplied file:
  `~/workspace/user/media_library/image/natural-wooden-background-closeup-chopped-pine-firewood-stacked-pile-prepared-winter.jpg`
  (4095×2731)
- Prepared copy used as source:
  `~/workspace/goals/firewood-supplier-app/files/firewood-hero-light.webp`
  (1920×1280)
- Production source copy: `resources/firewood-hero-source.webp`
- Optimized outputs:
  - `public/assets/firewood-hero-640.webp`
  - `public/assets/firewood-hero-900.webp`
  - `public/assets/firewood-hero-1125.webp`
  - `public/assets/firewood-hero-1600.webp`
  - `public/assets/firewood-hero-1600.jpg` fallback

The photo is kept light/natural with a warm-brown gradient stronger behind
left-side text and lighter toward the right/bottom. Headline/body text remains
bright white/cream with subtle shadow.

Rights note: because this is user-supplied, the owner should confirm they have
rights to use it commercially on the website, Android/iOS apps and store
listings if Google/Apple or a third party asks.

An earlier Pexels option was not kept as the primary hero.

## Generated assets

Generated locally by `scripts/generate-assets.py`:

- App icon and adaptive icon layers
- Splash screen
- PWA icons
- Google Play feature graphic using the user-supplied hero photo
- Responsive hero WebP/JPEG sizes
- Native Android/iOS icon and splash installation when projects exist
