use rusqlite::{Connection, params};
use uuid::Uuid;

pub fn open_database(path: &str) -> rusqlite::Result<Connection> {
    let conn = Connection::open(path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS watch_events (
          event_id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          feed_item_id TEXT NOT NULL,
          occurred_at TEXT NOT NULL,
          progress_seconds INTEGER,
          duration_seconds INTEGER,
          completed INTEGER NOT NULL DEFAULT 0,
          sync_state TEXT NOT NULL DEFAULT 'pending'
        );
        CREATE INDEX IF NOT EXISTS idx_watch_user_time
          ON watch_events(user_id, occurred_at DESC);
        CREATE INDEX IF NOT EXISTS idx_watch_sync
          ON watch_events(sync_state, occurred_at);
        CREATE TABLE IF NOT EXISTS outbox (
          event_id TEXT PRIMARY KEY,
          table_name TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          next_attempt_at TEXT
        );
    "#,
    )?;
    Ok(conn)
}

pub fn insert_watch_event(
    conn: &Connection,
    event_id: Uuid,
    user_id: Uuid,
    feed_item_id: Uuid,
    occurred_at: &str,
    progress: Option<i32>,
    duration: Option<i32>,
    completed: bool,
    payload_json: &str,
) -> rusqlite::Result<()> {
    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "INSERT OR IGNORE INTO watch_events
         (event_id,user_id,feed_item_id,occurred_at,progress_seconds,duration_seconds,completed)
         VALUES (?1,?2,?3,?4,?5,?6,?7)",
        params![
            event_id.to_string(),
            user_id.to_string(),
            feed_item_id.to_string(),
            occurred_at,
            progress,
            duration,
            completed
        ],
    )?;
    tx.execute(
        "INSERT OR IGNORE INTO outbox(event_id,table_name,payload_json,created_at)
         VALUES (?1,'watch_history',?2,?3)",
        params![event_id.to_string(), payload_json, occurred_at],
    )?;
    tx.commit()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn creates_local_schema() {
        let conn = open_database(":memory:").unwrap();
        let count: i64 = conn
            .query_row(
                "SELECT count(*) FROM sqlite_master WHERE type='table' AND name='outbox'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(count, 1);
    }
}
