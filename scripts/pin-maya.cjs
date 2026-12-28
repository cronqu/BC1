/*
 * Maya hides somewhere new on each visit. A playtest that walks the worlds wants her in one known place:
 * number 0 of levels/hidingPlaces.ts, the one that needs a jump, which walking by does not find.
 * The development server reads window.__mayaPlace (src/game/flow.ts).
 */
const pinMaya = (context, place = 0) => context.addInitScript((n) => (window.__mayaPlace = n), place);

module.exports = { pinMaya };
