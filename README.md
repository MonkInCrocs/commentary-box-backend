# Commentary Box Backend

A Node.js background synchronization service that fetches live, upcoming, and historical cricket data from the [SportMonks Cricket API (v2.0)](https://cricket.sportmonks.com/) and persists it to a [Supabase](https://supabase.com/) (PostgreSQL) database.

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [How It Works](#how-it-works)
- [Sync Modules](#sync-modules)
- [Database Tables](#database-tables)
- [Getting Started](#getting-started)
- [Configuration Notes](#configuration-notes)

---

## Overview

This service runs as a long-lived polling worker (`index.js`) rather than an HTTP API server. On startup, it verifies connectivity to Supabase with exponential/linear retries and then runs a continuous sync cycle every **60 seconds** to keep match scores, player scorecards, schedules, standings, and ICC team rankings up to date.

Most active match and standings syncs are scoped to **League ID `1` (IPL)**, while team rankings cover **Men's TEST, ODI, and T20I** formats.

---

## Tech Stack

- **Runtime:** Node.js (ES Modules, `"type": "module"`)
- **Database:** Supabase (`@supabase/supabase-js`)
- **HTTP Client:** Axios (`axios`)
- **Environment:** `dotenv`
- **Dev Runner:** `nodemon`
- *(Listed in `package.json` dependencies: `express`, `node-cron`, `nodecron` — not currently used in `index.js`)*

---

## Project Structure

```text
commentary-box-backend/
├── config/
│   └── database.js                  # Supabase client initialization
├── functions/
│   ├── update_live.js               # Active live match scores (League 1)
│   ├── update_batting.js            # Live batting scorecards + player upsert
│   ├── update_bowling.js            # Live bowling figures + player upsert
│   ├── update_upcoming_matches.js   # Upcoming fixtures (next 30 days, League 1)
│   ├── update_previous_matches.js   # Finished matches & scorecards (past 3 months, League 1)
│   ├── update_team-rankings.js      # Top 10 Men's TEST/ODI/T20I rankings + teams
│   ├── update_standings.js          # Current season standings (League 1)
│   ├── updateleagues.js             # Reference sync: all leagues
│   ├── update_seasons.js            # Reference sync: all seasons
│   ├── update_venues.js             # Reference sync: venues with country names
│   ├── update_teams_ICC.js          # Reference sync: teams for Season 1770 / League 17
│   ├── update_teams_IPL.js          # Reference sync: teams for Season 1795 / League 1
│   ├── update_players_ICC.js        # Reference sync: Season 1770 squads & career stats
│   └── update_players.js            # Reference sync: League 1 current season squads & career stats
├── index.js                         # Main entry point & 60s sync loop
├── package.json
└── .env.example                     # Required environment variable template
```

---

## How It Works

1. **Startup & Connection Check (`checkConnection`)**:
   - Queries `live_matches` (`limit(1)`) up to **5 times** with a `5s * attempt` delay between retries.
   - Exits with code `1` if Supabase cannot be reached.
2. **Continuous Sync Loop (`start` -> `runSync`)**:
   - Executes the 7 active sync functions sequentially in each cycle.
   - Waits **60 seconds** after each successful cycle.
   - **Error Backoff**:
     - HTTP `429` (rate limit): waits **5 minutes** (`300,000 ms`) before retrying.
     - Other errors: waits **10 seconds** (`10,000 ms`) before retrying.

---

## Sync Modules

### Active Syncs (Executed every cycle in `runSync`)

| Module | Function | SportMonks Endpoint(s) | Target Table(s) | Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `update_live.js` | `syncLiveMatches(syncStartTime)` | `/livescores` | `live_matches` | Filters `league_id === 1`, upserts dual-inning team scores, and deletes rows with `last_updated < syncStartTime`. |
| `update_batting.js` | `syncBattingStats()` | `/livescores` (`batting.batsman`) | `players`, `live_batting` | Upserts batsmen into `players`, then clears and re-inserts `live_batting` per live `match_id`. |
| `update_bowling.js` | `syncBowlingStats()` | `/livescores` (`bowling.bowler`) | `players`, `live_bowling` | Upserts bowlers into `players`, then clears and re-inserts `live_bowling` per live `match_id`. |
| `update_upcoming_matches.js` | `syncUpcomingMatches()` | `/fixtures` (`status=NS`, `league_id=1`) | `upcoming_matches` | Clears `upcoming_matches` and paginates through fixtures for the next 30 days. |
| `update_previous_matches.js` | `syncPreviousMatches()` | `/fixtures`, `/fixtures/:id` | `players`, `previous_matches`, `previous_batting`, `previous_bowling` | Fetches `Finished`, `Aban.`, and `No Result` matches from the past 3 months (`league_id=1`) and upserts match & scorecard details (500ms delay between matches). |
| `update_team-rankings.js` | `syncMenRankings()` | `/team-rankings` | `teams`, `team_rankings` | Clears `team_rankings`, ensures Top 10 teams exist in `teams`, and inserts Top 10 Men's rankings for `TEST`, `ODI`, and `T20I`. |
| `update_standings.js` | `syncLeagueStandings()` | `/leagues/1`, `/standings/season/:seasonId` | `league_standings` | Clears and reloads standings for League `1`'s current `season_id`. |

### Reference / Manual Syncs (Imported in `index.js`, not called in `runSync`)

These functions are available in `functions/` for one-off or periodic metadata/roster seeding:

- `fetchAndSyncLeagues` (`updateleagues.js`) -> `leagues`
- `fetchAndSyncSeasons` (`update_seasons.js`) -> `seasons`
- `fetchAndSyncVenues` (`update_venues.js`) -> `venues` (resolves `country_id` via `/countries`)
- `fetchAndSyncICCTeams` (`update_teams_ICC.js`) -> `teams` (filters `season_id === 1770` & `league_id === 17`)
- `fetchAndSyncIPLTeams` (`update_teams_IPL.js`) -> `teams` (filters `season_id === 1795` & `league_id === 1`)
- `fetchAndSyncICCPlayers` (`update_players_ICC.js`) -> `players` (Season `1770` squads with T20, T20I, and ODI career stats)
- `fetchAndSyncIPLPlayers` (`update_players.js`) -> `players` (League `1` current season squads with T20, T20I, and ODI career stats)

---

## Database Tables

Based on the queries across `functions/`, the Supabase database is expected to have the following tables:

- `live_matches`
- `live_batting`
- `live_bowling`
- `upcoming_matches`
- `previous_matches`
- `previous_batting`
- `previous_bowling`
- `team_rankings`
- `league_standings`
- `players`
- `teams`
- `leagues`
- `seasons`
- `venues`

---

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended for ESM and modern `fetch`/dependencies)
- A **Supabase** project with the tables listed above
- A **SportMonks Cricket API** token

### Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   ```

3. Fill in your credentials in `.env`:
   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-anon-key-here
   SPORTMONKS_API_KEY=your-sportmonks-api-key-here
   ```

### Running the Service

- **Production:**
  ```bash
  npm start
  ```
- **Development (auto-reload with `nodemon`):**
  ```bash
  npm run dev
  ```

---

## Configuration Notes

- **Supabase Key in `config/database.js`:** `config/database.js` currently reads `process.env.SUPABASE_URL`, but `supabaseKey` is hardcoded in the file instead of reading from an environment variable (such as `process.env.SUPABASE_ANON_KEY` or a service role key env var). Before deploying or sharing, consider updating `config/database.js` to load the key from `process.env` and rotating any exposed keys.
- **League & Season Filters:** Several modules target `league_id: 1` (IPL) or hardcoded season IDs (`1770`, `1795`). Adjust these IDs in the respective `functions/*.js` files if you want to track different leagues or seasons.
