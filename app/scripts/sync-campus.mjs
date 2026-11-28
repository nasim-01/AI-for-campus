import { readFileSync, writeFileSync } from 'node:fs';

// Only public campus and demo persona data belongs in the client bundle.
const seed = JSON.parse(readFileSync(new URL('../../plan/05-seed-data.json', import.meta.url), 'utf8'));
const catalog = {
  places: seed.places.map(
    ({
      id,
      name,
      short,
      shortTr,
      locationScope,
      campusMapId,
      osmBuildingId,
      lat,
      lng,
      floors,
      groundAltitudeM,
      isDropoff,
      isOfficialDesk,
    }) => ({
      id,
      name,
      short,
      shortTr,
      locationScope,
      campusMapId,
      ...(osmBuildingId ? { osmBuildingId } : {}),
      lat,
      lng,
      floors,
      groundAltitudeM,
      isDropoff,
      isOfficialDesk,
    }),
  ),
  users: seed.users.map(({ id, name, role, karma, deskPlaceId }) => ({
    id,
    name,
    role,
    karma,
    ...(deskPlaceId ? { deskPlaceId } : {}),
  })),
};
const output = new URL('../src/campus.json', import.meta.url);
const text = JSON.stringify(catalog, null, 2) + '\n';
let current;
try {
  current = readFileSync(output, 'utf8').replace(/\r\n/g, '\n');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (current !== text) writeFileSync(output, text);
