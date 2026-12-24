use serde_json::json;
use videofeed_application::validate_admin_source_url;

/// Stable C ABI entry point. Android JNI wrapper should call the Rust core.
/// The JNI adapter itself is intentionally kept in the Android integration layer.
#[unsafe(no_mangle)]
pub extern "C" fn videofeed_core_version() -> u32 {
    1
}

/// Returns a JSON result for the normalized source URL.
/// Caller owns returned memory; production bridge should use JNI strings directly
/// rather than exposing raw C string ownership to React Native.
pub fn normalize_url_json(input: &str) -> String {
    match validate_admin_source_url(input) {
        Ok(v) => serde_json::to_string(&json!({
            "ok": true,
            "platform": format!("{:?}", v.platform).to_lowercase(),
            "source_type": format!("{:?}", v.source_type).to_lowercase(),
            "canonical_url": v.canonical_url
        }))
        .unwrap_or_else(|_| r#"{"ok":false,"error":"serialization"}"#.into()),
        Err(e) => serde_json::to_string(&json!({"ok":false,"error":e.to_string()}))
            .unwrap_or_else(|_| r#"{"ok":false,"error":"serialization"}"#.into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn returns_normalized_json() {
        let result = normalize_url_json("https://youtu.be/abc");
        assert!(result.contains("\"platform\":\"youtube\""));
    }
}
