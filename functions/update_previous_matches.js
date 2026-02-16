import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function syncPreviousMatches() {
    console.log("--- 🏏 syncPreviousMatches: League 17 Deep Sync with Player Auto-Fill ---");

    try {
        const now = new Date();
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(now.getMonth() - 3);
        const formatDate = (date) => date.toISOString().split('T')[0];
        const DATE_RANGE = `${formatDate(threeMonthsAgo)},${formatDate(now)}`;

        // 1. Fetch Fixtures for League 17
        const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/fixtures', {
            params: {
                api_token: process.env.SPORTMONKS_API_KEY,
                'filter[starts_between]': DATE_RANGE,
                'filter[league_id]': 17, 
                include: 'scoreboards' 
            }
        });

        const fixtures = response.data.data?.filter(f => ['Finished', 'Aban.', 'No Result'].includes(f.status)) || [];
        console.log(`📊 Found ${fixtures.length} finished matches.`);

        for (const match of fixtures) {
            console.log(`🔍 Processing Match ID: ${match.id}...`);

            // 2. Fetch Deep Details including batting.batsman and bowling.bowler
            const detailRes = await axios.get(`https://cricket.sportmonks.com/api/v2.0/fixtures/${match.id}`, {
                params: {
                    api_token: process.env.SPORTMONKS_API_KEY,
                    include: 'batting.batsman,bowling.bowler,scoreboards'
                }
            });

            const fullMatch = detailRes.data.data;

            // --- STEP A: EXTRACT AND UPSERT MISSING PLAYERS ---
            const playersToUpsert = new Map();

            // Extract batsmen - Using the team_id from the batting record
            fullMatch.batting?.forEach(b => {
                if (b.batsman) {
                    playersToUpsert.set(b.batsman.id, {
                        id: b.batsman.id,
                        name: b.batsman.fullname,
                        photo: b.batsman.image_path,
                        batting_style: b.batsman.battingstyle,
                        bowling_style: b.batsman.bowlingstyle,
                        // UPDATED: Now using b.team_id (the team they played for in this match)
                        national_team_id: b.team_id 
                    });
                }
            });

            // Extract bowlers - Using the team_id from the bowling record
            fullMatch.bowling?.forEach(bow => {
                if (bow.bowler) {
                    playersToUpsert.set(bow.bowler.id, {
                        id: bow.bowler.id,
                        name: bow.bowler.fullname,
                        photo: bow.bowler.image_path,
                        batting_style: bow.bowler.battingstyle,
                        bowling_style: bow.bowler.bowlingstyle,
                        // UPDATED: Now using bow.team_id
                        national_team_id: bow.team_id 
                    });
                }
            });

            if (playersToUpsert.size > 0) {
                const playerList = Array.from(playersToUpsert.values());
                const { error: playerErr } = await supabase.from('players').upsert(playerList, { onConflict: 'id' });
                if (playerErr) console.error(`   ⚠️ Player Upsert Error: ${playerErr.message}`);
                else console.log(`   ✅ Ensured ${playerList.length} players exist in DB.`);
            }

            // --- STEP B: UPSERT PARENT MATCH ---
            const team1Runs = fullMatch.scoreboards?.find(s => s.team_id === fullMatch.localteam_id && s.type === 'total')?.total || 0;
            const team2Runs = fullMatch.scoreboards?.find(s => s.team_id === fullMatch.visitorteam_id && s.type === 'total')?.total || 0;
            const team1Wickets = fullMatch.scoreboards?.find(s => s.team_id === fullMatch.localteam_id && s.type === 'total')?.wickets || 0;
            const team2Wickets = fullMatch.scoreboards?.find(s => s.team_id === fullMatch.visitorteam_id && s.type === 'total')?.wickets || 0;
            const team1Overs = fullMatch.scoreboards?.find(s => s.team_id === fullMatch.localteam_id && s.type === 'total')?.overs || 0;
            const team2Overs = fullMatch.scoreboards?.find(s => s.team_id === fullMatch.visitorteam_id && s.type === 'total')?.overs || 0;

            const { error: matchError } = await supabase.from('previous_matches').upsert({
                match_id: fullMatch.id,
                match_type: fullMatch.type,
                start_time: fullMatch.starting_at,
                venue: fullMatch.venue_id || null,
                status: fullMatch.status,
                team1_id: fullMatch.localteam_id,
                team2_id: fullMatch.visitorteam_id,
                winner: fullMatch.winner_team_id,
                team1_runs: team1Runs,
                team2_runs: team2Runs,
                team1_wickets: team1Wickets,
                team2_wickets: team2Wickets,
                team1_overs: team1Overs,
                team2_overs: team2Overs,
                tosswon_id: fullMatch.toss_won_team_id,
                archived_at: new Date().toISOString()
            }, { onConflict: 'match_id' });

            if (matchError) {
                console.error(`   ❌ Match DB Error: ${matchError.message}`);
                continue; 
            }

            // --- STEP C: UPSERT BATTING ---
            if (fullMatch.batting?.length > 0) {
                const battingData = fullMatch.batting.map(b => ({
                    id: b.id,
                    match_id: b.fixture_id,
                    team_id: b.team_id,
                    player_id: b.player_id,
                    status: b.wicket_id ? "Out" : "Not Out",
                    runs: b.score || 0,
                    balls: b.ball || 0,
                    fours: b.four_x || 0,
                    sixes: b.six_x || 0,
                    strike_rate: b.rate || 0
                }));
                const { error: batError } = await supabase.from('previous_batting').upsert(battingData, { onConflict: 'id' });
                if (batError) console.error(`   ❌ Batting DB Error: ${batError.message}`);
                else console.log(`   ✅ Saved ${battingData.length} batting rows.`);
            }

            // --- STEP D: UPSERT BOWLING ---
            if (fullMatch.bowling?.length > 0) {
                const bowlingData = fullMatch.bowling.map(bow => ({
                    id: bow.id,
                    match_id: bow.fixture_id,
                    team_id: bow.team_id,
                    player_id: bow.player_id,
                    overs: bow.overs || 0,
                    maidens: bow.medians || 0,
                    runs: bow.runs || 0,
                    wickets: bow.wickets || 0,
                    nb: bow.noball || 0,
                    wd: bow.wide || 0,
                    eco: bow.rate || 0
                }));
                const { error: bowlError } = await supabase.from('previous_bowling').upsert(bowlingData, { onConflict: 'id' });
                if (bowlError) console.error(`   ❌ Bowling DB Error: ${bowlError.message}`);
                else console.log(`   ✅ Saved ${bowlingData.length} bowling rows.`);
            }

            await new Promise(r => setTimeout(r, 500)); 
        }
        console.log("--- 🏁 syncPreviousMatches Completed ---");
    } catch (error) {
        console.error("🔥 Global Error:", error.message);
    }
}

export default syncPreviousMatches;