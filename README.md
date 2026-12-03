# VANTA: Rift Runners

VANTA is a lightweight, landscape 2D neon arena shooter built with Expo React Native. It targets Android 7.0+ and packages both ARMv7 and ARM64.

## Game
- Top-down arena movement, pulse cannon auto-targeting, dash cooldown and hull/score tracking.
- Room-code multiplayer over Supabase Realtime broadcast and presence (up to 8 pilots per room).
- Persistent public leaderboard in Supabase Postgres.
- Designed for low-memory Android phones: no 3D engine, no heavy texture packs, lightweight vector-style rendering.

## Build
GitHub Actions builds a release APK on every push to main and on manual dispatch. Open Actions → VANTA Android APK and download the VANTA-Android-APK artifact.

## Backend
Supabase project: VANTA Arena (Mumbai / ap-south-1). The app contains only the publishable key. Never place a Supabase secret or service-role key in the Android client.

## Compatibility
Minimum Android API 24 (Android 7.0). APK must include armeabi-v7a and arm64-v8a. Real-device multiplayer/load testing remains required before claiming a bug-free production release or a guaranteed concurrent-player capacity.
