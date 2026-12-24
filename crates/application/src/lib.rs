use uuid::Uuid;
use videofeed_domain::{DomainError, Platform, SourceType, normalize_source_url};

#[derive(Debug, Clone)]
pub struct NormalizedSource {
    pub platform: Platform,
    pub source_type: SourceType,
    pub canonical_url: String,
}

pub fn validate_admin_source_url(input: &str) -> Result<NormalizedSource, DomainError> {
    let (platform, source_type, canonical_url) = normalize_source_url(input)?;
    Ok(NormalizedSource {
        platform,
        source_type,
        canonical_url,
    })
}

#[derive(Debug, Clone)]
pub struct RecordWatchCommand {
    pub event_id: Uuid,
    pub feed_item_id: Uuid,
    pub progress_seconds: Option<i32>,
    pub duration_seconds: Option<i32>,
    pub completed: bool,
}

pub fn validate_watch_progress(cmd: &RecordWatchCommand) -> Result<(), &'static str> {
    if cmd.progress_seconds.unwrap_or(0) < 0 || cmd.duration_seconds.unwrap_or(0) < 0 {
        return Err("progress and duration must be non-negative");
    }
    if cmd
        .progress_seconds
        .zip(cmd.duration_seconds)
        .is_some_and(|(p, d)| d > 0 && p > d)
    {
        return Err("progress cannot exceed duration");
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_progress_greater_than_duration() {
        let cmd = RecordWatchCommand {
            event_id: Uuid::new_v4(),
            feed_item_id: Uuid::new_v4(),
            progress_seconds: Some(100),
            duration_seconds: Some(90),
            completed: false,
        };
        assert!(validate_watch_progress(&cmd).is_err());
    }
}
