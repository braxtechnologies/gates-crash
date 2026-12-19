# Art tools

How the run sheets, boss sheets and room backgrounds in `dist/assets` were made. Nothing here runs in the game.

The scripts need Python with Pillow, NumPy and SciPy, and a Google Gemini API key in the environment variable
`NANOBANANA_GEMINI_API_KEY`. Images come from the model `gemini-nano-banana-3`.

| Script | What it does |
|---|---|
| `prep.py OUT_DIR dist/assets` | Builds a reference strip (`ref-<id>.png`) for each character from his fighter sheet. |
| `nb.py OUT.png PROMPT.txt [--size 2K] [--aspect 16:9] IMG...` | Sends a prompt and reference images to the model and saves the picture. |
| `key.py RAW.png OUT.webp 2800 1020` | Hero run sheet: removes the magenta background and resizes to the game's size. |
| `bossnorm.py RAW.png OUT.webp` | Boss sheet: cuts out the 18 figures, scales them and stands each one on the same spot in its cell. |

## Recipes

- **Hero run sheet** (`dist/assets/run/<id>-run.webp`, 7 x 3 cells): `prompts/hero-run.txt` with two images, an existing run
  sheet on flat magenta as the layout and the hero's reference strip as the character. Then `key.py`.
- **Boss sheet** (`dist/assets/boss/<id>.webp`, 6 x 3 cells): the first one came from `prompts/boss18.txt`. Every other boss uses
  `prompts/boss-other.txt` with that first raw sheet as the layout and his own reference strip. Then `bossnorm.py`.
- **Room background** (`dist/assets/scene/<name>.webp`): `prompts/scene-<name>.txt` at 21:9, resized to 800 px high.

Pose order for both kinds of sheet is listed in `dist/sprites.js`.

## Music, voices and sounds

These come from Suno, not from the scripts here. Each character's lines are one speech clip (`dist/assets/voice/<id>.mp3`),
made from the script in `dist/voices.js` with a style description of an invented voice. Suno's lyric alignment gives the
time of every word, and the first and last word of each line became that line's entry in `voiceBank`.
