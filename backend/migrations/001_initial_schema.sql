-- HITMAN 360 canonical PostgreSQL schema.
-- Aligned to the production data model; safe on existing installations.
-- Cricsheet attribution and license information live in data_sources.

CREATE TABLE IF NOT EXISTS data_sources (
    source_id BIGSERIAL PRIMARY KEY,
    source_name VARCHAR NOT NULL UNIQUE,
    source_type VARCHAR,
    source_url TEXT,
    license_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teams (
    team_id BIGSERIAL PRIMARY KEY,
    team_name VARCHAR NOT NULL UNIQUE,
    short_name VARCHAR,
    team_category VARCHAR DEFAULT 'other',
    country VARCHAR
);

CREATE TABLE IF NOT EXISTS competitions (
    competition_id BIGSERIAL PRIMARY KEY,
    competition_name VARCHAR NOT NULL,
    competition_type VARCHAR,
    country VARCHAR,
    CONSTRAINT competitions_competition_name_competition_type_key
        UNIQUE (competition_name, competition_type)
);

CREATE TABLE IF NOT EXISTS venues (
    venue_id BIGSERIAL PRIMARY KEY,
    venue_name VARCHAR NOT NULL,
    city VARCHAR,
    country VARCHAR,
    CONSTRAINT venues_venue_name_city_country_key
        UNIQUE (venue_name, city, country)
);

CREATE TABLE IF NOT EXISTS players (
    player_id BIGSERIAL PRIMARY KEY,
    full_name VARCHAR NOT NULL,
    display_name VARCHAR,
    date_of_birth DATE,
    country VARCHAR,
    batting_style VARCHAR,
    bowling_style VARCHAR,
    playing_role VARCHAR,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    cricsheet_id VARCHAR
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_players_cricsheet_id
    ON players (cricsheet_id)
    WHERE cricsheet_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS matches (
    match_id BIGSERIAL PRIMARY KEY,
    source_id BIGINT REFERENCES data_sources(source_id),
    source_match_id VARCHAR,
    competition_id BIGINT REFERENCES competitions(competition_id),
    season VARCHAR,
    match_format VARCHAR NOT NULL,
    match_date DATE NOT NULL,
    venue_id BIGINT REFERENCES venues(venue_id),
    team_a_id BIGINT REFERENCES teams(team_id),
    team_b_id BIGINT REFERENCES teams(team_id),
    toss_winner_id BIGINT REFERENCES teams(team_id),
    toss_decision VARCHAR,
    winner_id BIGINT REFERENCES teams(team_id),
    player_of_match_id BIGINT REFERENCES players(player_id),
    result_description TEXT,
    match_status VARCHAR DEFAULT 'completed',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT matches_source_id_source_match_id_key
        UNIQUE (source_id, source_match_id)
);

CREATE TABLE IF NOT EXISTS innings (
    innings_id BIGSERIAL PRIMARY KEY,
    match_id BIGINT NOT NULL REFERENCES matches(match_id),
    innings_number SMALLINT NOT NULL,
    batting_team_id BIGINT REFERENCES teams(team_id),
    bowling_team_id BIGINT REFERENCES teams(team_id),
    target_runs INTEGER,
    total_runs INTEGER DEFAULT 0,
    wickets_lost SMALLINT DEFAULT 0,
    legal_balls INTEGER DEFAULT 0,
    extras INTEGER DEFAULT 0,
    is_declared BOOLEAN DEFAULT FALSE,
    is_super_over BOOLEAN DEFAULT FALSE,
    CONSTRAINT innings_match_id_innings_number_key
        UNIQUE (match_id, innings_number)
);

CREATE TABLE IF NOT EXISTS deliveries (
    delivery_id BIGSERIAL PRIMARY KEY,
    innings_id BIGINT NOT NULL REFERENCES innings(innings_id),
    delivery_sequence INTEGER NOT NULL,
    over_number SMALLINT NOT NULL,
    delivery_number_in_over SMALLINT NOT NULL,
    batter_id BIGINT REFERENCES players(player_id),
    non_striker_id BIGINT REFERENCES players(player_id),
    bowler_id BIGINT REFERENCES players(player_id),
    batter_runs SMALLINT DEFAULT 0,
    extra_runs SMALLINT DEFAULT 0,
    total_runs SMALLINT DEFAULT 0,
    is_legal_delivery BOOLEAN DEFAULT TRUE,
    extras_type VARCHAR,
    is_wicket BOOLEAN DEFAULT FALSE,
    wicket_kind VARCHAR,
    dismissed_player_id BIGINT REFERENCES players(player_id),
    commentary TEXT,
    CONSTRAINT deliveries_innings_id_delivery_sequence_key
        UNIQUE (innings_id, delivery_sequence)
);

CREATE TABLE IF NOT EXISTS player_innings_stats (
    player_innings_id BIGSERIAL PRIMARY KEY,
    innings_id BIGINT NOT NULL REFERENCES innings(innings_id),
    player_id BIGINT NOT NULL REFERENCES players(player_id),
    batting_position SMALLINT,
    runs INTEGER DEFAULT 0,
    balls_faced INTEGER DEFAULT 0,
    fours INTEGER DEFAULT 0,
    sixes INTEGER DEFAULT 0,
    is_not_out BOOLEAN DEFAULT FALSE,
    dismissal_kind VARCHAR,
    balls_bowled INTEGER DEFAULT 0,
    maidens INTEGER DEFAULT 0,
    runs_conceded INTEGER DEFAULT 0,
    wickets INTEGER DEFAULT 0,
    wides INTEGER DEFAULT 0,
    no_balls INTEGER DEFAULT 0,
    catches INTEGER DEFAULT 0,
    stumpings INTEGER DEFAULT 0,
    run_outs INTEGER DEFAULT 0,
    CONSTRAINT player_innings_stats_innings_id_player_id_key
        UNIQUE (innings_id, player_id)
);

CREATE TABLE IF NOT EXISTS career_stat_snapshots (
    snapshot_id BIGSERIAL PRIMARY KEY,
    player_id BIGINT NOT NULL REFERENCES players(player_id),
    match_format VARCHAR NOT NULL,
    as_of_date DATE NOT NULL,
    matches_played INTEGER DEFAULT 0,
    innings_batted INTEGER DEFAULT 0,
    not_outs INTEGER DEFAULT 0,
    runs INTEGER DEFAULT 0,
    highest_score INTEGER DEFAULT 0,
    highest_score_not_out BOOLEAN DEFAULT FALSE,
    batting_average NUMERIC,
    strike_rate NUMERIC,
    hundreds INTEGER DEFAULT 0,
    fifties INTEGER DEFAULT 0,
    ducks INTEGER DEFAULT 0,
    balls_faced INTEGER DEFAULT 0,
    fours INTEGER DEFAULT 0,
    sixes INTEGER DEFAULT 0,
    innings_bowled INTEGER DEFAULT 0,
    balls_bowled INTEGER DEFAULT 0,
    runs_conceded INTEGER DEFAULT 0,
    wickets INTEGER DEFAULT 0,
    bowling_average NUMERIC,
    economy_rate NUMERIC,
    five_wicket_hauls INTEGER DEFAULT 0,
    source_id BIGINT REFERENCES data_sources(source_id),
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT career_stat_snapshots_player_id_match_format_as_of_date_key
        UNIQUE (player_id, match_format, as_of_date)
);

CREATE TABLE IF NOT EXISTS milestones (
    milestone_id BIGSERIAL PRIMARY KEY,
    player_id BIGINT NOT NULL REFERENCES players(player_id),
    match_id BIGINT REFERENCES matches(match_id),
    milestone_date DATE,
    milestone_type VARCHAR,
    description TEXT,
    milestone_value NUMERIC,
    source_id BIGINT REFERENCES data_sources(source_id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ingestion_runs (
    ingestion_id BIGSERIAL PRIMARY KEY,
    source_id BIGINT REFERENCES data_sources(source_id),
    data_domain VARCHAR,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    run_status VARCHAR DEFAULT 'running',
    records_read INTEGER DEFAULT 0,
    records_inserted INTEGER DEFAULT 0,
    records_updated INTEGER DEFAULT 0,
    error_message TEXT
);

CREATE INDEX IF NOT EXISTS ix_matches_source_date
    ON matches (source_id, match_date DESC);

CREATE INDEX IF NOT EXISTS ix_matches_format_season
    ON matches (match_format, season);

CREATE INDEX IF NOT EXISTS ix_matches_competition
    ON matches (competition_id);

CREATE INDEX IF NOT EXISTS ix_innings_match
    ON innings (match_id);

CREATE INDEX IF NOT EXISTS ix_deliveries_innings_over
    ON deliveries (innings_id, over_number);

CREATE INDEX IF NOT EXISTS ix_deliveries_batter
    ON deliveries (batter_id);

CREATE INDEX IF NOT EXISTS ix_deliveries_bowler
    ON deliveries (bowler_id);

CREATE INDEX IF NOT EXISTS ix_player_innings_stats_player
    ON player_innings_stats (player_id);

CREATE INDEX IF NOT EXISTS ix_ingestion_runs_source_started
    ON ingestion_runs (source_id, started_at DESC);
