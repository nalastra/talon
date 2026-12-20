# Talon

Offline golf GPS, live shot tracking, and post-round playback for three Stockton and Lodi courses:

- The Reserve at Spanos Park
- Micke Grove Golf Links
- Swenson Park Championship 18

## Run

```bash
npm install
npm run dev
```

Open the local URL, choose Indoor / Demo to try Talon at home, or open **Rounds & sample playback** for a completed Reserve round.

## Notes

- Satellite imagery defaults to Esri World Imagery and can be pre-cached for offline use.
- Vector mode uses the bundled OpenStreetMap course geometry.
- Plays-Like is wind-only. Tournament Mode (USGA Rule 4.3) lives in Settings and removes wind and Plays-Like from the round.
- Map geometry © OpenStreetMap contributors, ODbL 1.0. Satellite imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community.
