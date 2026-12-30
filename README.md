# AURAVISION

**Real-time cinematic aura visualization in your browser.**

AURAVISION uses live human-pose tracking to create an artistic layer of glowing energy, atmospheric haze, orbiting rings and particles around detected subjects.

> **Important:** Aura effects are creative visual effects. A camera cannot establish a person's real aura, emotions, personality or character. AURAVISION does not claim to do so.

## Features

- Live webcam preview with on-device pose tracking
- Track up to four visible people
- Six selectable aura colour themes
- Adjustable energy intensity and aura spread
- Toggle particle field, energy rings and atmospheric haze
- Capture the current visual as a PNG image
- Responsive dark, cinematic interface
- Camera processing stays in the browser; no video upload or automatic recording

## Run locally

1. Download or clone this repository.
2. Open the project folder in VS Code.
3. Start a local web server (for example, the VS Code Live Server extension).
4. Open the local HTTPS or localhost page and allow camera access.

Camera access generally requires **HTTPS or localhost**. An internet connection is required to load the MediaPipe library and pose model from their CDNs.

## Tech

- HTML, CSS and JavaScript modules
- MediaPipe Tasks Vision — Pose Landmarker
- Canvas 2D rendering
- Web MediaDevices API

## Project structure

```
AURAVISION/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── app.js
├── README.md
└── LICENSE
```

## Privacy

The camera stream is processed in the current browser session. It is not sent to an AURAVISION server. The page only requests video access; it does not request microphone access.

## License

MIT — see [LICENSE](LICENSE).
