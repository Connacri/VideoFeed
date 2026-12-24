# NativeVideoCore bridge integration

The TypeScript Codegen spec is in `specs/NativeVideoCore.ts`. In the generated React Native Android app:

1. Configure `codegenConfig` in `package.json` with `name: "VideoFeedSpec"`, `type: "modules"`, `jsSrcsDir: "specs"` and Android Java package name.
2. Run `./gradlew generateCodegenArtifactsFromSchema`.
3. Implement the generated `NativeVideoCoreSpec` in Kotlin.
4. Load `libvideofeed_core.so` with `System.loadLibrary("videofeed_core")`.
5. Add a small Kotlin/JNI boundary. JNI should call Rust functions; do not put business logic in Kotlin.
6. Register the module through a `ReactPackage`/TurboModule package provider appropriate to the exact RN version.
7. Test Codegen and module lookup on an emulator and physical ARM64 device.

The Rust C ABI starter is in `crates/core`. The JNI adapter is intentionally not represented as production-ready: generated class names and package registration are version-sensitive. Complete it against the exact React Native template and verify end-to-end. Do not substitute a legacy NativeModule silently.
