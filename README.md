# DefFight · Deathfight 1.8

[Play online](https://deathfight.maxiprivat.workers.dev/) · [Android releases](https://github.com/Maxihihi/DefFight/releases)

A Three.js arena shooter with offline bot training, three capture zones, team deathmatch and private Cloudflare multiplayer lobbies.

## Controls

Hold the right mouse button to aim. The DMR has a magnified scope. Fire with the left button, move with WASD, sprint with Shift, jump with Space, reload with R, throw a grenade with G and select weapons with 1–6. Hold Tab for scores. Press Escape to return to the menu.

Use **Tastenbelegung** to remap the keyboard and mouse. Conflicting bindings swap places. Settings are stored locally. On touchscreens, tap **Visier** to toggle aiming and drag to look.

## Development

Use Node.js 24 and run `npm ci` followed by `npm run dev`. For a local multiplayer Worker, build with `npm run build`, apply the local D1 migrations with `npx wrangler d1 migrations apply deathfight-stats --local` and run `npm run worker`. Open the Worker URL. To deploy your own instance, configure your own D1 database in wrangler.jsonc, apply remote migrations and replace the Android endpoint in src/network.ts.

## Android

Use JDK 21 and Android SDK 37. Run `npm run build`, then `npx cap sync android`. In android run `./gradlew assembleDebug` or `./gradlew assembleRelease`. Sign release builds with your own private key. The 1.2 release uses a different signing key from earlier debug builds, so remove an installed debug build before installing 1.2. This clears its local settings.

## Environment assets

[Poly Haven](https://polyhaven.com/license) (CC0) supplied Asphalt 02, Concrete Slab Wall 02, Rusty Painted Metal, Denim Fabric and Industrial Sunset 02 (Pure Sky). Textures ship locally for offline training.

## Quarry 12 and Forward Depot

Choose a map before training or creating a lobby. Quarry codes start with Q. Green crates restore up to 40 HP and amber crates refill the active magazine. Supplies return after 20 seconds. Open Grafik & FPS to adjust resolution, frame cap, shadows, bloom, blur, dust, hit effects and the frame counter.

## Visual settings in 1.6

High and Ultra add depth-based contact shading, color grading and SMAA. Performance skips these passes. The compass tracks objective bearings in Conquest. Grafik & FPS also stores field of view and crosshair preferences. Quarry uses [Rock Face 03](https://polyhaven.com/a/rock_face_03) and [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) from Poly Haven under CC0.

## Impact effects in 1.7

Glass and base panels break on both maps. The building shell remains solid. A running lobby keeps a list of broken panels for new arrivals. Scorch marks and particles are local, bounded effects. All six weapons appear in bot matches.

## Rooftops in 1.8

Approach either yellow ladder on a warehouse and press jump to climb. Jump while moving through open side windows. Hold E or the contextual touch button for 0.65 seconds near a green case when hurt. The server checks range and hold time. Ammo stays automatic. Bots use shared navigation fields and rooftop positions. Ultra adds depth-tested light shafts.
