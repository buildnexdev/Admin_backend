const db = require('../config/db.config');
const TeamMember = require('../models/team_member');
const { team } = require('./srs_team_data');

async function seed() {
  for (const cid of [3, 4]) {
    await db.query('DELETE FROM tblTeamMember WHERE companyID = ?', { replacements: [cid] });
    for (const m of team) {
      await TeamMember.create({ ...m, companyID: cid, isActive: 1 });
    }
  }
  console.log('Seeded 3 team members (Uma removed) for company 3 & 4 in local DB!');
  process.exit(0);
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
