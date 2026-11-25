## Scraper services: worker and browser

```
migrations
  └─ worker    healthcheck: /tmp/worker-heartbeat touched in the last 90 s
browser        healthcheck: port 3000 accepts connections (the worker waits for it)
```

- `worker` is the backend image running `python -m src.worker`: the scraping rounds and the
  Telegram bot. It has no port and no reload: after a code change, `docker compose restart worker`.
- `browser` is `mcr.microsoft.com/playwright:v@@V_PLAYWRIGHT@@-noble` running `playwright run-server`; the
  worker reaches it at `BROWSER_WS_ENDPOINT` (`ws://browser:3000/`). Its version and the Python
  `playwright` package's must match: move them together. The first start downloads the server
  with `npx`, so it needs the network.
- The worker's variables (`TELEGRAM_*`, `SCRAPE_INTERVAL_MINUTES`) come from the root `.env`. An
  empty `TELEGRAM_BOT_TOKEN` is valid: the worker runs without the bot.
