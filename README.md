# Family Faceoff

A family trivia party game. Cast `/tv` to the TV and run the game from `/host` on your phone. Players scan the QR code on the TV (or open `/play`) to join a team and get a buzzer for board questions.

- **Round 1:** name the film from its emojis (20 films).
- **Round 2:** a 25-question board. The host picks five categories and five questions in each from the bank, or adds new ones.

## Run it

```
HOST_PIN=your-pin npm start
```

Then open http://localhost:3000. There is nothing to install: it uses only Node (20 or later).

## How it works

- `server.js` holds the game in memory and sends live updates to each screen.
- `/tv` never receives an answer until the host reveals it.
- `/host` needs the `HOST_PIN` environment variable.
- `questions.js` holds the questions. You can also edit and add them from the host's Questions tab.

Render's free plan forgets everything when the server sleeps. The host's phone keeps a copy of the teams, scores, edits and photos, and puts it back the next time you open `/host` in the same browser.

The welcome-screen music is original: `public/music.mp3` (battle theme) comes from `music/compose.py`, and `public/music2.mp3` (Zarakai, with invented chanted words) from `music/compose2.py`, which needs `espeak-ng`, and `public/music3.mp3` (a friendly Foster City vs Jersey City diss track) from `music/compose3.py`, which also needs `librosa`. Run either script, then convert the WAV it writes to MP3 with ffmpeg.

`public/qrcode.js` is qrcode-generator 1.4.4 by Kazuhiko Arase (MIT licence).
