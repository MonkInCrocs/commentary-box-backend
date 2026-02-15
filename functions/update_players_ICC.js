import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function fetchAndSyncICCPlayers() {
    console.log(`--- 🏏 Player & Career Sync Started for Season 1715 at ${new Date().toLocaleTimeString()} ---`);
    
    const TARGET_SEASON_ID = 1715;

    try {
        // 1. Fetch all teams currently in your database
        const { data: teams, error: tError } = await supabase
            .from('teams')
            .select('id, name');

        if (tError) throw tError;

        console.log(`📡 Found ${teams.length} teams in database. Fetching squads...`);

        // We use a Map to naturally deduplicate players who might appear in multiple lists
        const uniquePlayerIds = new Map();

        // 2. Fetch Squads for each team one by one
        for (const team of teams) {
            try {
                const response = await axios.get(`https://cricket.sportmonks.com/api/v2.0/teams/${team.id}`, {
                    params: { 
                        api_token: process.env.SPORTMONKS_API_KEY, 
                        include: 'squad' 
                    }
                });

                const squadData = response.data.data.squad;
                if (!squadData) continue;

                // 3. Filter strictly for Season 1715
                squadData.forEach(member => {
                    if (member.squad && member.squad.season_id === TARGET_SEASON_ID) {
                        uniquePlayerIds.set(member.id, team.id);
                    }
                });

            } catch (err) {
                // Ignore 404s for teams that might have been removed by the API provider
                if (err.response?.status !== 404) {
                    console.error(`⚠️ API Error for Team ${team.name}:`, err.message);
                }
            }
        }

        console.log(`\n🎯 Found ${uniquePlayerIds.size} active players for Season ${TARGET_SEASON_ID}.`);
        console.log(`Fetching full profiles & career stats (this may take a moment)...\n`);

        const finalPlayersToSync = [];

        // 4. FETCH FULL DATA (INCLUDING CAREER) PER PLAYER
        for (const [playerId, teamId] of uniquePlayerIds) {
            try {
                const playerDetailRes = await axios.get(`https://cricket.sportmonks.com/api/v2.0/players/${playerId}`, {
                    params: { 
                        api_token: process.env.SPORTMONKS_API_KEY,
                        include: 'career' 
                    }
                });

                const p = playerDetailRes.data.data;
                
                // Extract career stats. We look for 'T20' or 'T20I' depending on the tournament type.
                // Fallback to the first career entry if neither exists.
                const t20Career = p.career?.find(c => c.type === 'T20' || c.type === 'T20I') || p.career?.[0];

                finalPlayersToSync.push({
                    id: p.id,
                    name: p.fullname,
                    photo: p.image_path,
                    national_team_id: teamId, 
                    batting_style: p.battingstyle,
                    bowling_style: p.bowlingstyle,
                    // Pulling stats directly from the nested batting object in your career JSON
                    average: t20Career?.batting?.average || null,
                    strike_rate: t20Career?.batting?.strike_rate || null,
                    created_at: new Date().toISOString()
                });
                
                process.stdout.write('.'); // Visual progress indicator in the terminal
            } catch (err) {
                console.error(`\n❌ Failed to fetch player ${playerId}:`, err.message);
            }
        }

        if (finalPlayersToSync.length === 0) {
            return console.log("\n🤷 No players found to update.");
        }

        // 5. Upsert to Supabase
        const { error } = await supabase
            .from('players')
            .upsert(finalPlayersToSync, { onConflict: 'id' });

        if (error) {
            console.error(`\n❌ Supabase Database Error:`, error.message);
        } else {
            console.log(`\n\n✅ Successfully synced ${finalPlayersToSync.length} detailed player profiles with career stats!`);
        }

    } catch (error) {
        console.error('\n🔥 Critical Sync process failed:', error.message);
    }
}

export default fetchAndSyncICCPlayers;