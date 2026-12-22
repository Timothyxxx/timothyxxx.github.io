# timothyxxx.github.io

Tianbao Xie's homepage. It looks like a README, and most of it works: an agent operates the page, eight tests have real checkers, the source can be edited live, one full stop is the sun and the last line is water.

## Change something

| To change | Edit |
| --- | --- |
| Papers, star counts | `content.json` |
| Visitor statistics (countries, referrers) | your GoatCounter code in `content.json` |
| Bio, background, section text | `src/index.html` |
| Colours, type, layout | `assets/site.css` |
| What the agent can do | `ACTIONS` in `assets/js/agent.js` |
| What the script understands | `RULES` and `LATE` in `assets/js/agent.js` |
| The language model, its prompt and its 24 graded requests | `assets/js/brain.js`, run by `assets/js/brain-worker.js` |
| The eight tasks | the `tasks` list in `assets/js/bench.js` |
| The commands at the prompt | `C` in `assets/js/shell.js` |
| The live source editor, gravity, the lake | `assets/js/source.js`, `gravity.js`, `lake.js` |
| Who the Blame view blames | `data-b` in `src/index.html` |

Then run `python3 build.py`, which writes `index.html` and `llms.txt`. It needs nothing but Python. Preview with `python3 -m http.server`.

## Publish

Pushing to `main` publishes the site, because the built files are committed (Settings, Pages, "Deploy from a branch", `main` and `/`). `.github/workflows/pages.yml` runs once a week to refresh the GitHub star counts.

The illustrated version with the cabin is commit `54a7a3c`.

## Let an agent in

Open the console: `env.tasks`, `env.reset("ring")`, `env.observe()`, `env.step("pyautogui.click(400, 300)")`, `env.evaluate()`.

Fonts: Ubuntu Sans and Ubuntu Sans Mono, see `assets/fonts/LICENSE.txt`.
