# Binaural Sequencer

A browser-based binaural beat sequencer built with the **Web Audio API** (48 kHz).  
Design and arrange multi-layered binaural sessions on a visual timeline — no plugins, no backend required.

## Features

- 🎛 **3-channel synth builder** — configure carrier frequency, binaural beat, and volume per channel
- 🎚 **Visual timeline** — drag-and-drop presets and noise blocks; resize and reposition freely
- 🌊 **Background noise** — Pink, Brown, and White noise with per-block volume control
- 📚 **Preset library** — includes 6 built-in presets (Focus 10/12/15, Delta, Gamma, Schumann OM)
- 🔗 **Carrier linking** — Harmonic (root, 5th, 8th) or Identical modes
- 📊 **Live spectrogram** — real-time frequency visualization
- ⏺ **WAV export** — render the full session offline via `OfflineAudioContext`
- 💾 **Session save/load** — persist sessions as JSON files

## Usage

Open `index.html` directly in any modern browser (Chrome / Firefox / Edge recommended).  
No build step or server required.

## Tech Stack

- Vanilla HTML, CSS, JavaScript
- Web Audio API
- Zero dependencies

## License

MIT
