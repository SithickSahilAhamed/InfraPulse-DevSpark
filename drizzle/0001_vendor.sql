CREATE TABLE IF NOT EXISTS ip_accounts (
 username TEXT PRIMARY KEY,
 salt TEXT NOT NULL,
 verifier TEXT NOT NULL,
 starter INTEGER NOT NULL,
 profile TEXT NOT NULL DEFAULT '{}'
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS ip_members (
 team TEXT NOT NULL REFERENCES ip_team(id),
 vendor TEXT NOT NULL,
 username TEXT NOT NULL REFERENCES ip_accounts(username),
 PRIMARY KEY (team,vendor),
 UNIQUE(username,team)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS ip_sessions (
 digest TEXT PRIMARY KEY,
 username TEXT NOT NULL REFERENCES ip_accounts(username),
 expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS ip_attempts (
 bucket TEXT PRIMARY KEY,
 hits INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
