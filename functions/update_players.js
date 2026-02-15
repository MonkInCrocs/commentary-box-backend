import axios from "axios";
import supabase from "../config/database.js";
import 'dotenv/config';

async function fetchAndSyncPlayers() {
  console.log(`--- IPL Player Sync Started at ${new Date().toLocaleTimeString()} ---`);
  try {
    // 1. Identify the current IPL Season ID (League ID 1)
    const leagueRes = await axios.get('https://cricket.sportmonks.com/api/v2.0/leagues', {
      params: { api_token: process.env.SPORTMONKS_API_KEY }
    });

    const iplLeague = leagueRes.data.data.find(l => l.id === 1);
    if (!iplLeague) return console.log("IPL League not found.");
    
    const iplSeasonID = iplLeague.season_id; // Value: 1795
    console.log(`Targeting Season: ${iplSeasonID}`);

    // 2. Fetch Teams with Squad Include
    const teamsRes = await axios.get('https://cricket.sportmonks.com/api/v2.0/teams', {
      params: {
        api_token: process.env.SPORTMONKS_API_KEY,
        include: 'squad'
      }
    });

    // Handle single team or array response
    const allTeams = Array.isArray(teamsRes.data.data) ? teamsRes.data.data : [teamsRes.data.data];

    // 3. Extract and Filter Players based on nested squad.season_id
    const playersToSync = allTeams.flatMap(team => {
      const playerList = team.squad || [];

      return playerList
        // Path: member.squad.season_id (based on your JSON structure)
        .filter(member => member.squad && member.squad.season_id === iplSeasonID)
        .map(member => ({
          id: member.id,
          name: member.fullname,
          photo: member.image_path,
          ipl_team_id: team.id,
          batting_style: member.battingstyle,
          bowling_style: member.bowlingstyle,
          created_at: new Date()
        }));
    });

    if (playersToSync.length === 0) {
      console.log(`No players found matching Season ID ${iplSeasonID}.`);
      return;
    }

    // 4. Deduplicate (Players often appear multiple times in historical data)
    const uniquePlayers = Array.from(
      new Map(playersToSync.map(p => [p.id, p])).values()
    );
    console.log(`Syncing ${uniquePlayers.length} unique players...`);
if (uniquePlayers.length > 0) {
    console.log("Actual keys in the object:", Object.keys(uniquePlayers[0]));
}

    console.log(`Syncing ${uniquePlayers.length} unique players to Supabase...`);
    

    // 5. Upsert to Supabase
    const { error } = await supabase
      .from('players')
      .upsert(uniquePlayers, { onConflict: 'id' });

    if (error) throw error;

    console.log(`Successfully synced ${uniquePlayers.length} players!`);

  } catch (error) {
    console.error('Sync failed:', error.message);
  }
}

export default fetchAndSyncPlayers;