CREATE TABLE IF NOT EXISTS ip_team (
 id TEXT PRIMARY KEY,
 version INTEGER NOT NULL,
 access TEXT NOT NULL,
 data TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS ip_photo (
 id TEXT PRIMARY KEY,
 team TEXT NOT NULL,
 slot INTEGER NOT NULL,
 content TEXT NOT NULL
);
