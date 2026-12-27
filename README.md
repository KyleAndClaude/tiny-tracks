<p align="center"><img src="docs/logo.png" width="560" alt="Tiny Tracks"></p>

<p align="center"><b>A wooden train set for small children, on a tablet.</b><br>
Nothing to read, nothing to lose, and no way to get stuck.</p>

<p align="center">
<a href="https://github.com/KyleAndClaude/tiny-tracks/releases/latest"><b>Download</b></a> &nbsp;·&nbsp;
<a href="#what-you-can-do">What you can do</a> &nbsp;·&nbsp;
<a href="#for-grown-ups">For grown-ups</a> &nbsp;·&nbsp;
<a href="#for-developers">For developers</a>
</p>

<p align="center"><img src="docs/trains.gif" width="720" alt="Three trains running round a wooden railway, past a station, over a hill and across a drawbridge"></p>

Drag the wooden pieces and they click together. Press the big green button and watch the trains go. Tiny Tracks is made for Amazon Fire tablets, and should run on other tablets with Android 5.1 or newer.

**No adverts. No purchases. No accounts. No internet needed.**

## Pictures

| <img src="docs/title.jpg" alt="The title screen, with a picture for each of the three maps"><br>**Pick a place to play** | <img src="docs/build.jpg" alt="Dragging a curved piece into a gap in the track"><br>**Drag a piece and it clicks on** |
|:---:|:---:|
| <img src="docs/snow.jpg" alt="A railway in the snow, with an igloo, penguins and a polar bear"><br>**Igloos and polar bears in the snow** | <img src="docs/desert.jpg" alt="A railway in the desert, with pyramids, a camel and palm trees"><br>**Pyramids and camels in the desert** |
| <img src="docs/workshop.jpg" alt="The workshop, where a purple engine is pulling three wagons"><br>**Make your own trains** | <img src="docs/badges.jpg" alt="The badges page, with ten badges and two paints to unlock"><br>**Earn badges and shiny paint** |

## What you can do

- **Build a railway.** Drag pieces, or tap them to add them to the end. Four taps on the curve make a circle.
- **Ask the bear.** He finishes the track, or builds a new one on an empty map.
- **Watch it come to life.** Passengers get on and off, a crane loads crates, and trains wait while the drawbridge opens for a boat.
- **Go over and under.** Where one track crosses another, it turns into a bridge.
- **Choose the way.** Pull the red sliders to switch the points or spin the turntable.
- **Visit the workshop.** Mix 13 engines with 13 wagons and coaches, paint them, and run up to six trains at once.
- **Earn badges.** There are ten. Five unlock silver paint, and all ten unlock gold.
- **Play in three places.** The meadow, the snow and the desert each keep their own railway, saved automatically.

## For grown-ups

### Install on a Fire tablet

1. On the tablet, download [**TinyTracks.apk**](https://github.com/KyleAndClaude/tiny-tracks/releases/latest/download/TinyTracks.apk).
2. When it has finished, open it from the **Files** app. If the tablet asks, allow Files to install unknown apps.
3. To update later, install the new version over the old one. **Don't uninstall first**, or the saved railways will be lost.

If your child uses an Amazon Kids profile, look for Tiny Tracks under Add Content on the parent profile. Some tablets may only list apps from Amazon's store there.

### Good to know

- **Private:** nothing is collected or shared, and the app asks for no Android permissions.
- **Hard to spoil:** there's an undo button, and clearing the map needs a long press.
- **Hard to leave by accident:** the Back gesture stays inside the game. To stop the Home gesture too, use Amazon Kids or screen pinning.
- **Settings:** the cog on the title screen turns sound and pinch to zoom on or off.
- **Help:** the **?** on the title screen opens a one-page guide.

<details>
<summary><b>Every special piece, and how it works</b></summary>
<br>

| Piece | What it does |
|---|---|
| Stations | Three kinds, where people wait, get on and get off |
| Police station, fire station, train shed | Trains call at each one, and each has its own sound |
| Crane | Lifts a crate onto a wagon, or takes one off |
| Drawbridge | Opens now and then for a boat, or when tapped. Trains wait until it's down |
| Hill | Trains go slowly up and quickly down |
| Points | The red slider chooses the way. Green arrows show the open route, and a red bar marks the closed one |
| Turntable | Turns the engine round. The red knob chooses the way out |
| Bridge | Always goes over the track it crosses. For other pieces, the one laid last goes on top |

Track laid over water turns into a bridge too. To throw a piece away, drag it onto the tray.

</details>

## For developers

The game is plain JavaScript and canvas, with no libraries. All the drawings and sounds are made in code. To try it, open `assets/index.html` in a browser.

| File | What it does |
|---|---|
| `assets/game.js` | Screens, touch, building, the workshop, badges and play |
| `assets/track.js` | Track shapes, joining, the bear's route finder and train movement |
| `assets/art.js` | The drawings |
| `assets/lands.js` | The toys for the snow and the desert, and which toys each map offers |
| `assets/sound.js` | The sounds |
| `src/` | A small Android app that shows the game full screen |

**Test**

```sh
node --test "test/*.test.js"   # track and train movement
node test/play.js              # plays the game with simulated touches; needs Playwright
```

**Build:** run `build.sh`. The instructions are at the top of the file, and it doesn't need Gradle.

---

<p align="center">&copy; Kyle Brown 2027</p>
