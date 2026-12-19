# Filmi Faceoff

A Bollywood trivia party game. Cast `/tv` to the TV and run the game from `/host` on your phone.

- **Round 1:** name the film from its emojis (20 films).
- **Round 2:** a 25-question board: Bollywood, meme dialogues, Ramayana, New York & New Jersey, Mumbai.

## Run it

```
HOST_PIN=your-pin npm start
```

Then open http://localhost:3000. There is nothing to install: it uses only Node (20 or later).

## How it works

- `server.js` holds the game in memory and sends live updates to each screen.
- `/tv` never receives an answer until the host reveals it.
- `/host` needs the `HOST_PIN` environment variable.
- `questions.js` holds the questions. You can also edit them from the host's Setup tab.

Render's free plan forgets everything when the server sleeps. The host's phone keeps a copy of the teams, scores, edits and photos, and puts it back the next time you open `/host` in the same browser.
