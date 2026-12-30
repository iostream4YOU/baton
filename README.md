# Baton

**Train and run beside your friends' ghosts, then pass it on.** A phone-first web app for people who just joined a gym.

You do a tiny set. Your phone counts the reps and saves only your movement, never a video. You send a link. Your friend opens it and your glowing ghost is there, moving beside them. Every rep carries the whole crew 25 metres along a shared route. You can also record a walk or run on a live 3D map, anywhere in the world, beside a friend's pace.

**At the gym**, Baton gives you a plan that fits how long you have trained, fills in your weights, and logs a set with one tap. A friend's reps sit beside yours as white dots. If they missed one, you can go and find it.

No login, no installation, no server, no API keys.

**Open the app: https://baton-crew.vercel.app** (made for a phone; on a laptop it shows inside a phone frame)

![Two figures passing a light between them](icons/preview.jpg)

## Run it

```bash
npm start
```

Then open http://localhost:5173. There is nothing to install and no build step. The camera needs `https` or `localhost`.

```bash
npm test
```

## Try it in 60 seconds, on one phone

1. Tap **Move with Meera** three times. That is the whole idea.
2. Tap **Take Meera's baton**, then **Tap them out**, or use the camera. Do six knee lifts together.
3. The crew reaches Nariman Point. Tap **Pass the baton**, and pass it.
4. Tap **See it on their phone**. You are now your friend, and your own ghost is waiting.
5. Do their set and send it back. Both of you are now in the crew.

**The gym side, in 60 seconds:** open **You** (top right on Today), then **For reviewers: every stage**. It opens Baton as someone with training history: 0 to 3 months, 3 to 12 months, 1 to 3 years, or more than 3. Tap **Start workout**, tap how many reps you did, and watch Kabir's missing rep. Then **Finish**, **Pass it back** and **See it on their phone**.

**Two ways to start.** Tap **Set up my profile**. With 0 to 3 months of training you get five short steps and a walk through your first visit. Height and weight are optional: they show a healthy range, suggest a goal and shape the plan. With more than a year you keep the split you already follow, bring your best sets, and Baton fills in every weight. You can challenge a friend to your best lift before your first workout here.

New to exercise? Open **Guide**, tap a body part and watch any of the 24 exercises step by step, or read **New to the gym?**

For the outdoor side, tap **Record**, then **Watch a demo run** if you are at a desk. It sends a made-up runner through the same tracker as real GPS, 8 times faster.

To see day 2, or coming back after a break, open **You** and use **skip ahead**.

## How the code is organised

| Where | What it does |
| --- | --- |
| `js/core/` | The rules, with no screen code. Fully tested in `tests/`. |
| `js/core/moves.js` | The six counted moves. **One entry = one move**: how to detect it and how it should look. |
| `js/core/reps.js` | Turns camera poses into counted reps and records the ghost. |
| `js/core/ghost.js` | Packs a ghost into about 300 characters and plays it back at your pace. |
| `js/core/crew.js` | Merges crews without a server. |
| `js/core/link.js` | Packs the crew into a link, and checks every field when one is opened. |
| `js/core/plan.js` | Set sizes, comebacks and the first 12 days. |
| `js/core/gym.js` | The gym rules: plans for four stages, the next weight, plateaus, a friend's sets beside yours, and packing a workout or plan into a link. |
| `js/core/body.js` | Healthy weight range for a height, the suggested goal, and scaling first weights. Optional, and never part of a link. |
| `js/core/together.js` | Crew challenges, counted from the days everyone already shares. |
| `js/core/lessons.js`, `extras.js`, `lifts.js`, `basics.js` | The Guide: steps, common fixes, body parts, the exercises that are taught but not counted by camera, and gym basics in plain words. |
| `js/camera.js`, `pose-worker.js` | The pose AI, run in a background worker so the animation stays smooth. |
| `js/core/track.js` | Turns noisy GPS into distance, pace, splits and climb, and runs the pace ghost. |
| `js/gps.js`, `js/run-session.js`, `js/runs.js` | Real or demo GPS, one recording, and saved runs with crash recovery. |
| `js/map/` | The 3D map: our own style, the runner figure and the camera. |
| `js/glass.js`, `js/nav.js` | Liquid glass: lens refraction, moving light, springs and the bottom bar. |
| `js/voice-lines.js`, `voice/`, `tools/make-voice.mjs` | Every spoken line, its recording, and how to record them again. |
| `js/session.js` | Runs one set: camera, counting, ghosts and sound together. |
| `js/stage/` | The canvas scenes: figures, workout stage, celebration. |
| `js/screens/` | One file per screen. |

## Five ideas worth reading in the code

**Logging is one tap because the app already knows the rest.** The plan knows the exercise, your last workout decides the weight, and the only question left is how many reps you did. The rule is simple: fill every set to the top of its range and the weight goes up by the smallest step. Three workouts without progress, and it goes 10% lighter once, so you can build past it. (`nextTarget` in `core/gym.js`, `screens/gym-session.js`)

**A ghost is not a video.** Pose detection gives 13 joint positions per frame. All reps are averaged into one loop of 8 poses, stored as 208 bytes, plus the time between reps. (`core/reps.js`, `core/ghost.js`)

**The link is the database.** The crew travels in the part of the URL after `#`, which browsers do not send to servers. Each member has one record that only their own phone changes, so merging is simple: for each person, keep the newer record. Two friends can move at the same time and both count. (`core/crew.js`)

**The ghost waits for you.** It starts in your friend's real rhythm, then eases towards yours after two reps, so a slower beginner still gets the harmony. (`GhostPlayer` in `core/ghost.js`)

**GPS is not to be trusted.** Phone positions wander by metres even when you stand still. The tracker smooths fixes by how precise they are, waits for clear movement, ignores wild jumps and pauses its own clock. In simulations with noisy GPS, running distance came out within 1%, walking within 3%, and five minutes of standing still added about 4 metres. (`core/track.js`, `tests/track.test.js`)

## Privacy

- Camera pictures and routes never leave the phone.
- A shared run contains pace only. A test checks that no coordinates are in it. The share card shows the shape of a run without a map.
- Map tiles come from OpenFreeMap, which can tell roughly which area is being viewed. The app says so before asking for location.

## Known limits

- A web page can only track while it is open with the screen on. Pocket mode keeps it on with a black screen.
- Distances have been tested with simulated GPS, not yet against a measured outdoor route.
- Glass refraction appears in Chrome and Edge. Safari shows the same glass without the bend.
- Checked in Chromium and in Safari's engine at phone size. Camera counting and outdoor GPS still need more testing on real phones.
- Gym weights are typed or tapped, not sensed. A phone cannot see how much is on the bar.
- Estimated single lifts use the Epley formula. They are a guide for comparing sets, not a target.
- The plans are general starting points, not coaching for an individual.
- The healthy range uses BMI (World Health Organization, adults). It cannot tell muscle from fat, and it is not medical advice.
- The link holds the crew, so friends see an update only when a baton reaches them. There are no live notifications.
- Clearing browser data erases your record on that phone. Your profile can be saved as a file and opened on another phone, because there is no account or password.
- Rep counting works best facing the camera in good light, with one person in view.
- The demonstration clips need YouTube to be reachable. The animated demonstrations do not.

## Credits

- [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) by Google, Apache 2.0, loaded from jsDelivr
- [MapLibre GL JS](https://maplibre.org), BSD 3-Clause, loaded from jsDelivr
- Map data by [OpenFreeMap](https://openfreemap.org) and [OpenMapTiles](https://openmaptiles.org), from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. The crew route is OpenStreetMap data (ODbL), found with the FOSSGIS routing service
- Voice recorded with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), voice "Heart". It is a computer voice, made ahead of time and stored in `voice/`
- [Manrope](https://fonts.google.com/specimen/Manrope), SIL Open Font License
- Demonstration clips are embedded from YouTube and belong to their creators: Born Fitness, Rehab My Patient, Vytrix Fitness, Whats Up Dude, Germain Craddock's EVA, Borphe Fit, CSIRO Total Wellbeing Diet, Operation Badass, WashU Medicine Orthopedics and Strength, Verified
- The tap-a-muscle idea in the Guide was inspired by [MuscleWiki](https://musclewiki.com). The body map, exercises and text are our own
- No templates were used
