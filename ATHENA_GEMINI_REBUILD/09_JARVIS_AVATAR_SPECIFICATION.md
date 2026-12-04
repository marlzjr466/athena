# Procedural Athena companion

![Enhanced procedural companion, captured from the original renderer](visuals/robot.png)

The retained visual is a floating articulated robot with cyan rings, particles and a holographic work console. Both Classic and Enhanced are implemented procedurally. The existing default and showcase picker hide these variants behind the excluded model path. The preview above activates Enhanced in an isolated browser profile. Use Enhanced as the proposed first-run default and expose Classic as a second choice. No independently selectable pure circular-orb renderer was found. Preserve the ring interface around the character.

## Geometry, color and motion

Classic uses a pearlescent shell (#e1eef5), navy joints (#101d33) and cyan emissive accents (#39dbff). The Enhanced variant has a shaped helmet, luminous eye apertures, energy core, segmented limbs, articulated arm reach and emissive details. The ground projection uses two 64-segment translucent rings of radii 0.38–0.39 and 0.48–0.484 around a faint 0.28-radius disk. Up to 22 seeded orbit particles scale with intensity. Up to 10 fading trail particles follow flight direction. Use independent intensity for glow, particles and motion. Reduced motion suppresses wandering and distracting effects. Keep the character recognizable with energy effects off.

| Stimulus | Character and surface behavior |
| --- | --- |
| Idle, greeting, sleep | Breathing/hover and short greeting cues. Random actions choose among enabled sitting, slight jump, wave, turn-around, front/back flip, small spin, look-around, stretch, hover-bounce, bow and happy pose. Avoid immediate repeats when alternatives exist. |
| Pin, drag, wander | Stop random travel while pinned, dragged, in DND or restricted by motion policy. Six normalized stops span top/middle/bottom at left/right. Curved flight has launch, flight, deceleration, turn and settle phases. Refit after a monitor changes. |
| Listening and speaking | Reflect voice phase in floating status. Mouth aperture follows smoothed actual playback amplitude and returns to resting shape after stop. Listening can interrupt the working pose. |
| Thinking and executing | Show a task state and optional compact activity context. Anchor position, rotate to a rear three-quarter working pose and direct arms/gaze toward a curved translucent console. Pause wandering when configured. |
| Complete, failed, cancelled | Render distinguishable terminal status and return to idle after the transition. Working envelope holds completion/failure about .65 s then fades .85 s; cancellation holds .15 s and fades .75 s. |
| Motion or rendering constrained | Demand-render visible scenes. Source floating clock selects 20/30/45 fps by quality, 15 in economy, 8 in reduced mode, and up to 60 during active flight/action according to priority. Use an accessible non-WebGL fallback on failure. |

Settings cover 80–400 px size, visibility, topmost flag, anchored/pinned state, selected monitor, cross-monitor movement, padding, enabled stops/actions, wander frequency and speed, glow, effects, working screen, detail, completion cue and speech mute. Do not import skeletons or model files. Verify state transitions with a synthetic audio envelope and a real playback sample, then check an actual transparent native window over two display scales.
