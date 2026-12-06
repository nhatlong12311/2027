CREATE TABLE auc_records (owner_id TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL, PRIMARY KEY (owner_id, id));
--> statement-breakpoint
CREATE TABLE auc_settings (owner_id TEXT PRIMARY KEY, payload TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE auc_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT NOT NULL, action TEXT NOT NULL, record_id TEXT, revision INTEGER, occurred_at TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX auc_audit_owner_date ON auc_audit (owner_id, occurred_at);
