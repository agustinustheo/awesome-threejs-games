# Contributing

The easy way is [the form](https://github.com/agustinustheo/awesome-threejs-games/issues/new?template=add-game.yml). To send a pull request instead, add one file.

## What gets in

A game that:

1. is a game: you do something, and you can win, lose, score or reach something. Not an engine, demo, template or portfolio;
2. can be played today, in the browser or after a build that the repository explains;
3. has its source in a public repository, and uses Three.js (directly or through react-three-fiber) to draw the game;
4. is safe: no obfuscated code, nothing fetched and run as code, no miners, wallets or gambling for money, no collecting of passwords, no install scripts that download programs, no prebuilt programs without their source;
5. has no files taken from a commercial game. Fan-made games with their own files are fine and get a label.

Small, odd and unfinished is fine. How a game was made does not matter: by hand and with AI are equally welcome.

## Add a game by pull request

1. Copy a file in `games/` to `games/your-game.json` and fill it in. `commit` is the full commit you want reviewed. `play` is `null` if it has no page to play on.
2. Run `node scripts/check.ts your-game --online --scan`. It needs Node 22.18 or newer and nothing else.
3. Run `node scripts/readme.ts`. It writes `README.md` and `games.json`, so do not edit those by hand.

The scan finds crude problems only. A maintainer reads the code before the merge.

## Remove or correct a game

Open [a report](https://github.com/agustinustheo/awesome-threejs-games/issues/new?template=report-game.yml). If you made the game and want it gone, it goes, without discussion.
