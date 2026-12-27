# Tiny Tracks

A wooden train set for small children, made for Amazon Fire tablets. It also runs on other Android tablets.

There is nothing to read, nothing to lose and no way to get stuck.

## How it plays

- **Build:** drag a piece to the railway and it clicks on. A curve bends whichever way the finger goes. Tapping a piece adds it to the end of the track, so four taps on the curve make a circle.
- **The bear helps:** tap him and he finishes the track, or builds a new one on an empty map.
- **Play:** the green button sets the trains off. Tap a train to hear its whistle, and tap animals and buildings to see what they do. The map stays still while trains run; drag it to look around.
- **Zoom:** pinch with two fingers to see the whole map or look closer. The cog on the first screen turns this off.
- **Places to stop:** three kinds of station, a police station, a fire station and a train shed. Each has its own sound, and trains call at all of them.
- **Passengers:** people wait on the platforms. When a train stops, some get off and some get on, and they ride to another station.
- **Crane:** it lifts a crate onto a wagon, or takes one off if the train already has one.
- **Drawbridge:** it opens now and then for a boat, or when tapped. Trains wait until it is down.
- **Hill:** trains go slowly up and quickly down.
- **Crossing over:** where one line crosses another, it becomes a bridge, and trains pass over and under each other. Bridge pieces always go on top; otherwise it is the track laid last.
- **Points:** pull the red slider across to choose the way. Green arrows show the open route, and a red bar marks the closed one.
- **Turntable:** the engine drives on, is turned round, and leaves by a different track each time. Pull the red knob round the ring to choose the way out.
- **Water is fine:** track laid over water turns into a bridge.
- **Workshop:** the hammer and spanner, or a tap on a train shed, open the workshop, with 13 engines, 13 wagons and paint. There are six trains to keep.
- **Three places:** meadow, snow and desert. Each keeps its own railway, saved automatically, and has its own buildings, plants, animals and people: igloos and polar bears in the snow, pyramids and camels in the desert. Hills, tunnels and track are snowy or sandy to match.

To throw something away, drag it onto the tray. The blue arrow undoes. The broom clears the map, but only after a long press.

## For grown-ups

- No adverts, accounts or tracking. The app asks for no Android permissions and works offline.
- **Support:** the version for the Amazon Appstore has one optional purchase, gold and silver paint, behind a sum for grown-ups in Settings. Everything else is free.
- The Back gesture never leaves the app. To stop the Home gesture too, use Amazon Kids or your tablet's screen pinning.
- The first screen has a sound button, a settings cog, and a question mark that opens a one-page guide.

### Install on a Fire tablet

1. Copy `TinyTracks.apk` to the tablet, for example by email or USB cable.
2. Open it from the Files app, and allow that app to install unknown apps when asked.
3. If your child uses an Amazon Kids profile, look for Tiny Tracks under Add Content in Amazon Kids on the parent profile. Some tablets may only list apps from Amazon's store there.

## For developers

The game is plain JavaScript and canvas in `assets/`, with no libraries. Open `assets/index.html` in a browser to try it.
`src/` is a small Android app that shows it full screen.

| File | What it does |
|---|---|
| `assets/track.js` | Track shapes, joining, the bear's route finder and train movement |
| `assets/art.js` | All the drawings |
| `assets/lands.js` | The toys that belong to the snow and the desert, and which toys each map offers |
| `assets/shop.js` | Decides whether there is gold and silver paint, and whether it is free, pretend or a real purchase |
| `amazon/` | Amazon's purchase system, used only in the Amazon build |
| `assets/sound.js` | All the sounds, made in code |
| `assets/game.js` | Screens, touch, building, the workshop and play |

Test with `node --test "test/*.test.js"`, and `node test/play.js`, which plays the game with simulated touches and needs Playwright.
Build with `build.sh`; the instructions are at the top of the file. `VARIANT=trial` builds a separate "Tiny Tracks Trial" app, for trying out gold and silver paint behind a pretend payment. `VARIANT=amazon` builds the version for the Amazon Appstore, with a real purchase; it needs the app's public key from the Amazon developer console saved as `amazon/AppstoreAuthenticationKey.pem`. The normal app has none of this. `test/store` checks the purchase code; the instructions are at the top of `StoreTest.java`.
