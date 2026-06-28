-- ARCPUNK BLASTER — database schema (import once in phpMyAdmin / MySQL)
-- 1 wallet = 1 punk. Stores the player's profile + airdrop registration.

CREATE TABLE IF NOT EXISTS players (
  wallet    VARCHAR(64)  NOT NULL,
  name      VARCHAR(32)  NOT NULL DEFAULT 'PLAYER',
  profile   MEDIUMTEXT   NULL,            -- JSON: { cfg, coins, acc[], pets[], equipAcc, pet, scores }
  referral  VARCHAR(20)  NULL,            -- 1 referral code per wallet (DRAGO-XXXX-XXXX)
  airdrop   TINYINT(1)   NOT NULL DEFAULT 0,
  email     VARCHAR(120) NULL,
  ref_by    VARCHAR(20)  NULL,            -- referral code of whoever invited them
  created   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (wallet),
  UNIQUE KEY uniq_referral (referral)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ===== REAL-TIME MULTIPLAYER (PHP polling via api/mp.php) =====
-- live presence: one row per active browser session (cid). Stale rows (>8s) are pruned.
CREATE TABLE IF NOT EXISTS mp_players (
  cid   VARCHAR(32)  NOT NULL,
  name  VARCHAR(32)  NOT NULL DEFAULT 'SLAYER',
  zone  VARCHAR(24)  NOT NULL DEFAULT 'plaza',   -- 'plaza' or a room id; you only see players in your zone
  x     FLOAT        NOT NULL DEFAULT 0,
  z     FLOAT        NOT NULL DEFAULT 0,
  yaw   FLOAT        NOT NULL DEFAULT 0,
  look  VARCHAR(255) NULL,                        -- JSON avatar config so others render your slayer
  seen  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (cid),
  KEY k_seen (seen),
  KEY k_zone_seen (zone, seen)     -- speeds the "live players in my zone" query
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- shared global chat
CREATE TABLE IF NOT EXISTS mp_chat (
  id      BIGINT       NOT NULL AUTO_INCREMENT,
  cid     VARCHAR(32)  NULL,                       -- sender session (so the sender skips its own echo)
  name    VARCHAR(32)  NOT NULL DEFAULT 'SLAYER',
  color   VARCHAR(16)  NULL,
  text    VARCHAR(240) NOT NULL,
  created TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY k_cid_created (cid, created),   -- per-session chat rate-limit lookup
  KEY k_created (created)             -- cheap age-based trim
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
