# Demo video

`echelon-demo.mp4` is a 1–2 minute walkthrough of Echelon: the home page, the Game (a labeled pressure and the
Pattern Guide), the debrief, the Quiz, the Lab and the Findings page. Captions are drawn on screen throughout, and
`echelon-demo.srt` has the same captions as a subtitle file.

The video is made entirely by `make-video.mjs`:

1. **Playwright** opens the site in Chromium and records a scripted walkthrough (fixed game seed 42, so the same
   pressures appear every time). The script injects a caption bar and a visible cursor into each page, so the
   captions are part of the recording.
2. **ffmpeg** trims the blank start and converts the recording to H.264 MP4.
3. The script checks the final length and **fails if it isn't between 60 and 120 seconds**.

## Make it again

```bash
cd demo
npm install                      # Playwright, plus a bundled ffmpeg where one exists
npx playwright install chromium  # first time only

# Record the live site...
BASE_URL=https://echelon-dusky-xi.vercel.app npm run video
# ...or a local copy (run `npm run dev` in the repo root first)
npm run video                    # defaults to http://localhost:3000
```

On Windows Command Prompt, set the URL with `set BASE_URL=https://echelon-dusky-xi.vercel.app` before
`npm run video`.

`npm install` tries to add a bundled ffmpeg (`ffmpeg-static`). It has no build for some computers, such as Windows
on ARM; there npm skips it and the script uses an ffmpeg on your PATH instead. Install one with
`winget install Gyan.FFmpeg` (Windows) or `brew install ffmpeg` (macOS), then open a new terminal. Remaking the video
is optional: `echelon-demo.mp4` is already in this folder.

Timing comes from fixed pauses in the script, so the length varies by a second or two between runs. To change what
is shown or said, edit the `scenes()` function: each `caption(...)` call sets the on-screen text.
