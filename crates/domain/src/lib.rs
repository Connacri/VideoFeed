use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Platform {
    Youtube,
    Tiktok,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SourceType {
    Video,
    Playlist,
    Profile,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeedItem {
    pub id: Uuid,
    pub source_id: Uuid,
    pub platform: Platform,
    pub external_id: String,
    pub canonical_url: String,
    pub title: Option<String>,
    pub thumbnail_url: Option<String>,
    pub position: i64,
    pub is_active: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WatchEvent {
    pub event_id: Uuid,
    pub user_id: Uuid,
    pub feed_item_id: Uuid,
    pub occurred_at: DateTime<Utc>,
    pub progress_seconds: Option<i32>,
    pub duration_seconds: Option<i32>,
    pub completed: bool,
}

#[derive(Debug, thiserror::Error)]
pub enum DomainError {
    #[error("invalid URL")]
    InvalidUrl,
    #[error("unsupported provider URL")]
    UnsupportedProvider,
    #[error("invalid progress/duration")]
    InvalidProgress,
}

pub fn normalize_source_url(input: &str) -> Result<(Platform, SourceType, String), DomainError> {
    let parsed = url::Url::parse(input.trim()).map_err(|_| DomainError::InvalidUrl)?;
    if parsed.scheme() != "https" {
        return Err(DomainError::InvalidUrl);
    }
    let host = parsed.host_str().unwrap_or("").to_ascii_lowercase();
    if host == "youtu.be" || host == "youtube.com" || host.ends_with(".youtube.com") {
        let path = parsed.path();
        let is_profile =
            path.starts_with("/@") || path.starts_with("/channel/") || path.starts_with("/c/");
        let kind = if path.starts_with("/playlist") {
            SourceType::Playlist
        } else if is_profile {
            SourceType::Profile
        } else {
            SourceType::Video
        };
        return Ok((Platform::Youtube, kind, parsed.to_string()));
    }
    if host == "tiktok.com" || host.ends_with(".tiktok.com") {
        let path = parsed.path();
        let kind = if path.contains("/playlist/") {
            SourceType::Playlist
        } else if path.starts_with("/@") && !path.contains("/video/") {
            SourceType::Profile
        } else {
            SourceType::Video
        };
        return Ok((Platform::Tiktok, kind, parsed.to_string()));
    }
    Err(DomainError::UnsupportedProvider)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn recognizes_youtube_video() {
        let (p, t, _) = normalize_source_url("https://www.youtube.com/watch?v=abc123").unwrap();
        assert_eq!(p, Platform::Youtube);
        assert_eq!(t, SourceType::Video);
    }
    #[test]
    fn recognizes_tiktok_profile() {
        let (p, t, _) = normalize_source_url("https://www.tiktok.com/@creator").unwrap();
        assert_eq!(p, Platform::Tiktok);
        assert_eq!(t, SourceType::Profile);
    }
    #[test]
    fn rejects_untrusted_host() {
        assert!(normalize_source_url("https://example.org/video").is_err());
    }
    #[test]
    fn rejects_lookalike_youtube_host() {
        assert!(normalize_source_url("https://evil-youtube.com/watch?v=abc").is_err());
        assert!(normalize_source_url("https://youtube.com.evil.test/").is_err());
    }
    #[test]
    fn rejects_non_https_scheme() {
        assert!(normalize_source_url("http://www.youtube.com/watch?v=abc").is_err());
    }
}
