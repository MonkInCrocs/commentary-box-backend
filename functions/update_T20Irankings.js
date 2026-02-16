import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function syncMenT20IRankings() {
    console.log(`--- 🏆 Team Rankings Sync: Men's T20I (Safety Sync) ---`);

    try {
        // 1. Fetch Fresh Rankings from SportMonks
        const response = await axios.get('https://cricket.sportmonks.com/api/v2.0/team-rankings', {
            params: { api_token: process.env.SPORTMONKS_API_KEY }
        });

        const rankingsData = response.data.data || [];
        const t20iMenGroup = rankingsData.find(group => 
            group.type === 'T20I' && group.gender === 'men'
        );

        if (!t20iMenGroup || !t20iMenGroup.team) {
            return console.log("ℹ️ No Men's T20I rankings found.");
        }

        // 2. Filter for the Top 10
        const top10Teams = t20iMenGroup.team.slice(0, 10);

        // --- STEP A: UPSERT TEAMS TO PREVENT FOREIGN KEY ERRORS ---
        // Mapping API data to your specific 'teams' table columns (image_98b3c5.png)
        const teamsToVerify = top10Teams.map(t => ({
            id: t.id,
            name: t.name,
            team_code: t.code,        // Maps to 'team_code'
            logo: t.image_path,       // Maps to 'logo'
            national_team: t.national_team,
            league_id: null,          // Allowing null as per your schema
            country: null             // Placeholder since top-level response lacks country name
        }));

        console.log("🛡️ Verifying teams in database...");
        const { error: teamUpsertError } = await supabase
            .from('teams')
            .upsert(teamsToVerify, { onConflict: 'id' });

        if (teamUpsertError) {
            throw new Error(`Teams Table Sync Failed: ${teamUpsertError.message}`);
        }

        // --- STEP B: REFRESH RANKINGS TABLE ---
        // Delete current rankings to keep exactly 10 fresh rows without unique constraints
        const { error: deleteError } = await supabase
            .from('team_rankings')
            .delete()
            .neq('id', 0); 

        if (deleteError) throw new Error(`Could not clear rankings: ${deleteError.message}`);

        // --- STEP C: MAP & INSERT RANKING DATA ---
        const rankingsToInsert = top10Teams.map(t => ({
            team_id: t.id,
            format: t20iMenGroup.type,
            position: t.ranking.position,
            matches: t.ranking.matches,
            points: t.ranking.points,
            rating: t.ranking.rating,
            updated_at: new Date().toISOString()
        }));

        const { error: insertError } = await supabase
            .from('team_rankings')
            .insert(rankingsToInsert);

        if (insertError) {
            console.error('❌ Supabase Insert Error:', insertError.message);
        } else {
            console.log(`✅ Success! Top 10 Men's T20I rankings updated.`);
        }

    } catch (error) {
        console.error('❌ Sync process failed:', error.message);
    }
}

export default syncMenT20IRankings;