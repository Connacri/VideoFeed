# Implementation roadmap

## P0 — Scaffold
- [x] Monorepo boundaries
- [x] Initial domain types and URL validation
- [x] SQLite schema/outbox starter
- [x] Supabase schema and RLS starter
- [x] CI workflow templates

## P1 — Make build reproducible
- [ ] Generate React Native Android project with pinned CLI version
- [ ] Commit package-lock.json and Gradle wrapper
- [ ] Wire Rust cdylib into Android jniLibs
- [ ] Implement Kotlin/JNI TurboModule and registration
- [ ] Verify Codegen and TurboModule lookup

## P2 — Auth and data
- [ ] Login/signup/password reset
- [ ] Session refresh and logout
- [ ] Admin-only source management
- [ ] Feed query and cursor pagination
- [ ] pgTAP tests with real authenticated roles

## P3 — Offline
- [ ] SQLite repositories
- [ ] Transactional outbox
- [ ] Retry scheduler and network awareness
- [ ] Conflict/idempotency integration tests
- [ ] Account switch isolation and logout cleanup

## P4 — Players
- [ ] YouTube IFrame adapter
- [ ] TikTok Embed Player adapter
- [ ] Provider event normalization
- [ ] Single-active-player lifecycle
- [ ] Real-device tests for autoplay/background/rotation

## P5 — Release
- [ ] Keystore secrets and signing config
- [ ] APK install/launch smoke test
- [ ] RLS security review
- [ ] Release notes and SHA256
