const jwt = require('../node_modules/jsonwebtoken');
const { team } = require('./srs_team_data');

const JWT_SECRET = process.env.JWT_SECRET || '762b202d614f2d80e9db9816871d1c9b43f2b3a1e63ad4c8';
const API_URL = 'https://api.buildnexdev.in';

async function syncCompanyTeam(cid) {
  const token = jwt.sign(
    { id: 1, companyID: cid, role: 'super_admin', isAdmin: 1, isSuperAdmin: 1 },
    JWT_SECRET,
    { expiresIn: '1h' }
  );

  // Fetch existing team members and delete them cleanly (removes Mrs. Uma and old entries)
  const existingRes = await fetch(`${API_URL}/content/team-members/${cid}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const existingJson = await existingRes.json();
  const existingList = Array.isArray(existingJson?.data) ? existingJson.data : [];

  for (const oldMember of existingList) {
    const delRes = await fetch(`${API_URL}/content/team-members/${oldMember.id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const delJson = await delRes.json();
    console.log(`Deleted id=${oldMember.id} (${oldMember.name}) from company ${cid}:`, delJson.success);
  }

  for (const m of team) {
    const res = await fetch(`${API_URL}/content/team-members`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ ...m, companyID: cid })
    });
    const data = await res.json();
    console.log(`Added ${m.name} for company ${cid}:`, data.success);
  }
}

async function seedLive() {
  for (const cid of [3, 4]) {
    await syncCompanyTeam(cid);
  }
  console.log('Synced live API team members (Uma removed) successfully!');
  process.exit(0);
}

seedLive().catch((err) => {
  console.error(err);
  process.exit(1);
});
