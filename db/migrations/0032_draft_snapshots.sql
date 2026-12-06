-- 0032：交卷后的草稿快照（服务端存储，供结果页回看）。
--
-- 只增表，不改历史结构：
-- - kind 只能是 quiz / exam（应用层校验，避免 SQLite 侧 CHECK 与 PG 生成器口径不一致）；
-- - (kind, attempt_id, question_id) 唯一：同一题重复提交覆盖（幂等 upsert）；
-- - payload 是每题快照的 JSON 文本（strokes + 可选 board / math），size_bytes 记录 UTF-8 字节数；
-- - created_at 用 TEXT 存 UTC 文本：与全库时间列口径一致，PG 侧由服务层写 nowText()，
--   这里保留 datetime('now') 作为 SQLite 默认值兜底（gen-schema 会映射成 to_char(...)）。
CREATE TABLE IF NOT EXISTS draft_snapshots (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT NOT NULL,
  attempt_id  INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  payload     TEXT NOT NULL,
  size_bytes  INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_draft_snapshots_unique
  ON draft_snapshots (kind, attempt_id, question_id);

CREATE INDEX IF NOT EXISTS idx_draft_snapshots_attempt
  ON draft_snapshots (kind, attempt_id);
