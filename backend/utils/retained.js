// Owner / icon players: linked to a team, counted in its squad, never auctioned.
const Player = require('../models/Player');
const { destroyImages } = require('./teamImages');

const fail = (msg) => { throw new Error(msg); };

/* Call after applyTeamImages and before team.save().
 * prev = [ownerPlayerId, iconPlayerId] from before the edit.
 * Returns a function to run AFTER the save succeeds. */
async function linkRetained(team, prev = []) {
  const ids = [team.ownerPlayer, team.iconPlayer].map(v => (v ? String(v) : null));
  const next = [...new Set(ids.filter(Boolean))];
  const old = [...new Set(prev.filter(Boolean).map(String))];
  const players = await Player.find({ _id: { $in: next } });
  if (players.length !== next.length) fail('Selected player was not found');

  for (const p of players) {
    if (String(p.auctionEvent) !== String(team.auctionEvent)) fail(`${p.name} belongs to another auction`);
    const mine = old.includes(String(p._id));
    if (!mine && !['Available', 'Unsold'].includes(p.status)) fail(`${p.name} is already in a squad`);
  }

  const removed = old.filter(id => !next.includes(id));
  team.players.pull(...removed);
  next.forEach(id => team.players.addToSet(id));
  if (team.players.length > team.maxPlayers) fail(`Squad is full (${team.maxPlayers} players)`);

  // fill name and photo from the player record (an uploaded owner photo wins)
  const byId = (id) => players.find(p => String(p._id) === id);
  const owner = byId(ids[0]);
  const icon = byId(ids[1]);
  if (owner) team.owner = owner.name;
  if (!team.ownerImagePublicId) {
    if (owner) team.ownerImage = owner.imageUrl || '';
    else if (prev[0]) team.ownerImage = '';
  }
  let oldIconUpload = '';
  if (icon || prev[1]) {
    oldIconUpload = team.iconPlayerImagePublicId;   // an icon photo uploaded before this change
    team.iconPlayerName = icon ? icon.name : '';
    team.iconPlayerImage = icon ? icon.imageUrl || '' : '';
    team.iconPlayerImagePublicId = '';   // the photo belongs to the player: never delete it with the team
  }

  return async () => {
    await destroyImages([oldIconUpload]);
    await Player.updateMany({ _id: { $in: removed }, status: 'Retained' },
      { status: 'Available', team: null, inAuction: true });
    await Player.updateMany({ _id: { $in: next } },
      { status: 'Retained', team: team._id, soldPrice: null, inAuction: false });
  };
}

module.exports = { linkRetained };