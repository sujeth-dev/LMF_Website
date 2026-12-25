# LMF_Website

Website for Leon Maestro de Fitness. Start with [PROGRESS.md](PROGRESS.md) and [PLAN.md](PLAN.md).

```bash
npm install
npm run dev        # full site with placeholder content; no database needed
npm run lint && npm run typecheck && npm test
npm run test:db    # migration and access rules; needs local Postgres
npm run test:e2e   # browser tests as a preview; test:e2e:production for production
npm run test:chat  # launch questions with the real AI; needs CHAT_AI_KEY
```

Settings are listed in `.env.example`. Site text that LMF edits lives in the database. To confirm a fact, correct the row and set `is_placeholder` to false.

## Commit rules

**Strict rule: no AI attribution in commits.**

- Do not add AI tools as a commit author or co-author (for example, `Co-Authored-By: Claude`).
- Do not add "Generated with" AI lines to commit messages or pull request descriptions.
