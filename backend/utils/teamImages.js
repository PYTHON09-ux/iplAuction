/**
 * Team images: logo, owner photo and icon player photo.
 * Shared by POST/PUT/DELETE /teams and PUT /events/team/:id so every route handles images the same way.
 *
 * Uploads come in as multipart fields:  logo (or image), ownerImage, iconImage
 * Removal comes in as flags:            removeOwnerImage=1, removeIconPlayer=1 (clears the icon player's name too)
 * Image URLs and public ids are NEVER taken from the request body, only from real uploads.
 */
const { uploadTeam, cloudinary } = require('../middleware/cloudinary');

const FIELDS = [
  { name: 'logo', maxCount: 1 }, { name: 'image', maxCount: 1 },
  { name: 'ownerImage', maxCount: 1 }, { name: 'iconImage', maxCount: 1 },
];

/** multer middleware that always answers with a JSON error */
const teamUpload = (req, res, next) => {
  uploadTeam.fields(FIELDS)(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Image upload failed' });
    next();
  });
};

// keys the browser may send back (old values of a loaded team) but must never be trusted
const SERVER_OWNED = ['logo', 'image', 'logoPublicId', 'ownerImage', 'ownerImagePublicId', 'iconPlayerImage', 'iconPlayerImagePublicId', 'removeOwnerImage', 'removeIconPlayer'];
const stripServerOwned = (body) => { SERVER_OWNED.forEach(k => delete body[k]); return body; };

const flag = (v) => v === true || v === '1' || v === 'true' || v === 'on';
const firstFile = (req, ...names) => { for (const n of names) { const f = req.files?.[n]?.[0]; if (f) return f; } return null; };
const uploadedIds = (req) => Object.values(req.files || {}).flat().map(f => f.filename).filter(Boolean);

/** Applies uploads and remove flags to a team document (not saved yet).
 *  Returns the public ids of replaced or removed images: destroy them AFTER the team is saved. */
function applyTeamImages(req, team) {
  const replaced = [];
  const swap = (file, urlKey, idKey) => { if (team[idKey]) replaced.push(team[idKey]); team[urlKey] = file.path; team[idKey] = file.filename || ''; };
  const clear = (urlKey, idKey) => { if (team[idKey]) replaced.push(team[idKey]); team[urlKey] = ''; team[idKey] = ''; };

  const logo = firstFile(req, 'logo', 'image');
  if (logo) swap(logo, 'logo', 'logoPublicId');

  const owner = firstFile(req, 'ownerImage');
  if (owner) swap(owner, 'ownerImage', 'ownerImagePublicId');
  else if (flag(req.body?.removeOwnerImage)) clear('ownerImage', 'ownerImagePublicId');

  const icon = firstFile(req, 'iconImage');
  if (icon) swap(icon, 'iconPlayerImage', 'iconPlayerImagePublicId');
  else if (flag(req.body?.removeIconPlayer)) { clear('iconPlayerImage', 'iconPlayerImagePublicId'); team.iconPlayerName = ''; }

  return replaced;
}

const destroyImages = (ids) => Promise.all((ids || []).filter(Boolean).map(id => cloudinary.uploader.destroy(id).catch(() => {})));
const teamImageIds = (team) => [team.logoPublicId, team.ownerImagePublicId, team.iconPlayerImagePublicId];

module.exports = { teamUpload, stripServerOwned, applyTeamImages, destroyImages, uploadedIds, teamImageIds };