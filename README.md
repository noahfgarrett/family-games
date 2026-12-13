# Family Games

[Play on GitHub Pages](https://noahfgarrett.github.io/family-games/)

Family Games is an installable browser game for one to eight people. Its first game, **Tabletop Tanks**, has three original arenas, co-op against CPU opponents and free-for-all with optional CPU tanks.

## Play

1. Pick a tank and name. Each browser remembers its profile. Change it with the pencil beside your name.
2. Use **Copy link** or the share button in the lobby. Guests can also enter the six-character room code. Anyone with the link or code can join while the lobby is open.
3. The host chooses a mode, arena and CPU count. Use zero CPU tanks in free-for-all for a players-only match.
4. Move with WASD or arrows. Aim with the pointer and hold to fire, or use Space to shoot in the direction of travel. On a touchscreen, drive with the left stick and drag the right stick to aim independently. Release the stick to keep your aim. Tap Fire for one shot or hold it to shoot once per second. The ring fills as you reload. White dots show the initial path and gold dots show reflections. Landscape gives the largest view.
5. Each tank can take three hits. Shots bounce twice. Your own shots cannot damage you or your teammates. Elimination puts you in spectator mode. A round ends when one team or player remains, or in a draw after 150 seconds.

Use **Install app** or **Add to Home Screen** in your browser. On iPhone, use Safari’s Share menu. After the service worker caches the game, solo play also works offline.

## Updates

Open **? → Check for updates** to see the current build and check for a new one. The app also checks on launch and when you return to it. Updates leave running matches alone. Reloading while hosting ends your room.

If an older installation still says “Aim & fire”, [open the update link](https://noahfgarrett.github.io/family-games/update.html) while online. It refreshes that window and keeps your saved player in the same browser. Home Screen apps can have separate storage. If needed, open the installed app online, wait a few seconds, then close and reopen it.

## The arena

All three arenas grow from 21 × 13 tiles for one player to 31 × 20 for eight. Each additional human adds a row and one or two columns. CPU tanks do not affect the dimensions. The lobby shows the current size, which stays fixed during each match.

The arenas use an angled orthographic camera and real-time Three.js models, lighting and shadows. Devices without WebGL 2 get a simplified Canvas view of the same layout and use the same game rules.

## Hosting and privacy

GitHub Pages serves static files from the main branch’s `docs/` directory. The app uses PeerJS Cloud for connection setup and WebRTC data channels between the host and guests. PeerJS may use relay servers when direct connections fail. Some networks block these connections. Keep the host tab active during matches. Closing or reloading it ends that room. Guests who disconnect can rejoin in the lobby.

The host runs the simulation at 60 steps per second, checks guest input, and broadcasts snapshots. Profiles and sound preferences are kept in browser storage. The app shares chosen names and tank icons with room participants. There are no app accounts, public room listings or server-side profile records. Use nicknames and share room links with people you trust.

## Develop

With Node.js 22+ and Python 3 installed, run the following commands.

```sh
npm ci
npm run build
npm test
npm start
```

Open http://localhost:4173/ in a browser. For live integration tests, install Chrome and run `npm run test:browser` in another terminal with the server running. These tests use PeerJS Cloud. Set `APP_URL` to a deployed URL ending in a slash to test that deployment.

Run `node tests/update.mjs` in a full Git checkout to upgrade from the original cached release and verify the next update and offline play. Set `WEBKIT=1` to test with Playwright WebKit.

Edit the JavaScript and HTML template in `src/` and the styles and web manifest in `docs/`. Run the build after changes to update the bundle and service worker cache version. Commit the resulting files in `docs/` before pushing to main. All resources are relative to the Pages project path.

See [artwork notes](ARTWORK.md) for asset origins and [notices](docs/notices.txt) for library licenses.
