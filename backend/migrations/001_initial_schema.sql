-- HITMAN 360 canonical PostgreSQL schema.
-- This migration is idempotent and safe to run against an existing installation.
-- Cricsheet source attribution and licensing are recorded in data_sources.

CREATE TABLE IF NOT EXISTS data_sources (
    source_id BIGSERIAL PRIMARY KEY,
    source_name TEXT NOT NULL UNIQUE,
    source_type TEXT,
    source_url TEXT,
    license_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teams (
    team_id BIGSERIAL PRIMARY KEY,
    team_name TEXT NOT NULL UNIQUE,
    team_category TEXT
);

CREATE TABLE IF NOT EXISTS competitions (
    competition_id BIGSERIAL PRIMARY KEY,
    competition_name TEXT NOT NULL,
    competition_type TEXT NOT NULL DEFAULT 'club',
    CONSTRAINT uq_competition_name_type UNIQUE (competition_name, competition_type)
);

CREATE TABLE IF NOT EXISTS venues (
    venue_id BIGSERIAL PRIMARY KEY,
    venue_name TEXT NOT NULL,
    city TEXT,
    country TEXT
);

CREATE TABLE IF NOT EXISTS players (
    player_id BIGSERIAL PRIMARY KEY,
    full_name TEXT NOT NULL,
    display_name TEXT,
    date_of_birth DATE,
    country TEXT,
    batting_style TEXT,
    bowling_style TEXT,
    playing_role TEXT,
    cricsheet_id TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_players_cricsheet_id
    ON players (cricsheet_id)
    WHERE cricsheet_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS matches (
    match_id BIGSERIAL PRIMARY KEY,
    source_id BIGINT NOT NULL REFERENCES data_sources(source_id),
    source_match_id TEXT NOT NULL,
    competition_id BIGINT REFERENCES competitions(competition_id),
    season TEXT,
    match_format TEXT NOT NULL,
    match_date DATE NOT NULL,
    venue_id BIGINT REFERENCES venues(venue_id),
    team_a_id BIGINT REFERENCES teams(team_id),
    team_b_id BIGINT REFERENCES teams(team_id),
    toss_winner_id BIGINT REFERENCES teams(team_id),
    toss_decision TEXT,
    winner_id BIGINT REFERENCES teams(team_id),
    player_of_match_id BIGINT REFERENCES players(player_id),
    result_description TEXT,
    match_status TEXT NOT NULL DEFAULT 'completed',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_matches_source_identity UNIQUE (source_id, source_match_id)
);

CREATE TABLE IF NOT EXISTS innings (
    innings_id BIGSERIAL PRIMARY KEY,
    match_id BIGINT NOT NULL REFERENCES matches(match_id) ON DELETE CASCADE,
    innings_number INTEGER NOT NULL,
    batting_team_id BIGINT REFERENCES teams(team_id),
    bowling_team_id BIGINT REFERENCES teams(team_id),
    target_runs INTEGER,
    total_runs INTEGER NOT NULL DEFAULT 0,
    wickets_lost INTEGER NOT NULL DEFAULT 0,
    legal_balls INTEGER NOT NULL DEFAULT 0,
    extras INTEGER NOT NULL DEFAULT 0,
    is_declared BOOLEAN NOT NULL DEFAULT FALSE,
    is_super_over BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_innings_match_number UNIQUE (match_id, innings_number)
);

CREATE TABLE IF NOT EXISTS deliveries (
    delivery_id BIGSERIAL PRIMARY KEY,
    innings_id BIGINT NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    delivery_sequence INTEGER NOT NULL,
    over_number INTEGER NOT NULL,
    delivery_number_in_over INTEGER NOT NULL,
    batter_id BIGINT NOT NULL REFERENCES players(player_id),
    non_striker_id BIGINT REFERENCES players(player_id),
    bowler_id BIGINT NOT NULL REFERENCES players(player_id),
    batter_runs INTEGER NOT NULL DEFAULT 0,
    extra_runs INTEGER NOT NULL DEFAULT 0,
    total_runs INTEGER NOT NULL DEFAULT 0,
    is_legal_delivery BOOLEAN NOT NULL DEFAULT TRUE,
    extras_type TEXT,
    is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
    wicket_kind TEXT,
    dismissed_player_id BIGINT REFERENCES players(player_id),
    commentary TEXT,
    CONSTRAINT uq_delivery_innings_sequence UNIQUE (innings_id, delivery_sequence)
);

CREATE TABLE IF NOT EXISTS player_innings_stats (
    player_innings_stat_id BIGSERIAL PRIMARY KEY,
    innings_id BIGINT NOT NULL REFERENCES innings(innings_id) ON DELETE CASCADE,
    player_id BIGINT NOT NULL REFERENCES players(player_id),
    batting_position INTEGER,
    runs INTEGER NOT NULL DEFAULT 0,
    balls_faced INTEGER NOT NULL DEFAULT 0,
    fours INTEGER NOT NULL DEFAULT 0,
    sixes INTEGER NOT NULL DEFAULT 0,
    is_not_out BOOLEAN NOT NULL DEFAULT FALSE,
    dismissal_kind TEXT,
    balls_bowled INTEGER NOT NULL DEFAULT 0,
    maidens INTEGER NOT NULL DEFAULT 0,
    runs_conceded INTEGER NOT NULL DEFAULT 0,
    wickets INTEGER NOT NULL DEFAULT 0,
    wides INTEGER NOT NULL DEFAULT 0,
    no_balls INTEGER NOT NULL DEFAULT 0,
    catches INTEGER NOT NULL DEFAULT 0,
    stumpings INTEGER NOT NULL DEFAULT 0,
    run_outs INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT uq_player_stats_innings_player UNIQUE (innings_id, player_id)
);

CREATE TABLE IF NOT EXISTS ingestion_runs (
    ingestion_id BIGSERIAL PRIMARY KEY,
    source_id BIGINT NOT NULL REFERENCES data_sources(source_id),
    data_domain TEXT NOT NULL,
    run_status TEXT NOT NULL DEFAULT 'running',
    records_read BIGINT NOT NULL DEFAULT 0,
    records_inserted BIGINT NOT NULL DEFAULT 0,
    records_updated BIGINT NOT NULL DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    error_message TEXT
);

CREATE INDEX IF NOT EXISTS ix_matches_source_date
    ON matches (source_id, match_date DESC);

CREATE INDEX IF NOT EXISTS ix_matches_format_season
    ON matches (match_format, season);

CREATE INDEX IF NOT EXISTS ix_innings_match
    ON innings (match_id);

CREATE INDEX IF NOT EXISTS ix_deliveries_innings_over
    ON deliveries (innings_id, over_number);

CREATE INDEX IF NOT EXISTS ix_deliveries_batter
    ON deliveries (batter_id);

CREATE INDEX IF NOT EXISTS ix_deliveries_bowler
    ON deliveries (bowler_id);

CREATE INDEX IF NOT EXISTS ix_player_stats_player
    ON player_innings_stats (player_id, innings_id);

CREATE INDEX IF NOT EXISTS ix_ingestion_runs_source_started
    ON ingestion_runs (source_id, started_at DESC);
