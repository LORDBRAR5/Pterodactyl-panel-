# VANTA: Rift Runners

VANTA is a lightweight, landscape 2D neon arena shooter built with Expo React Native. It targets Android 7.0+ and packages both ARMv7 and ARM64.

## Game
- Top-down arena movement, pulse cannon auto-targeting, dash cooldown and hull/score tracking.
- Room-code multiplayer over Supabase Realtime broadcast and presence (up to 8 pilots per room).
- Persistent leaderboard in Supabase Postgres.
- Lightweight vector-style rendering designed for low-memory Android devices.

## Build
GitHub Actions builds a release APK on pushes to main and on manual dispatch. Open Actions → VANTA Android APK and download the VANTA-Android-APK artifact.

## Backend
Uses the existing Supabase project in Mumbai (project ref lqpcfifmgajgosrlcdsi) with a publishable key only. Never put a Supabase secret or service-role key in the Android client.

## Compatibility and release checks
Minimum Android API 24 (Android 7.0). The CI job checks the APK signature and both armeabi-v7a and arm64-v8a native libraries. A successful CI build does not replace physical-device testing or a multiplayer load test.
