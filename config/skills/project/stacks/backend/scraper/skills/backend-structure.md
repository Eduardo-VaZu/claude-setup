## This backend also scrapes: the worker

### More of the stack

httpx @@V_HTTPX@@ (HTTP client) · selectolax @@V_SELECTOLAX@@ (HTML parser) · Playwright @@V_PLAYWRIGHT@@ (a real browser,
in the `browser` service) · aiogram @@V_AIOGRAM@@ (Telegram bot).

### Two processes, one codebase

- `src/main.py`: the FastAPI app. Today only `/health`; it is where the Telegram webhook will go
  when the project is deployed.
- `src/worker.py`: bootstrap of the worker, like `main.py` for the app. It runs a scraping round
  every `SCRAPE_INTERVAL_MINUTES`, the Telegram bot (polling, so no public URL is needed) and the
  heartbeat its healthcheck reads. It is the composition root of the worker: it picks the
  notifier and gives the bot its handlers.

### More of the tree

```
backend/src/
  worker.py                       bootstrap of the worker
  scraping/                       edge: reads the stores
    store_scraper.py              the port every store implements: name, scrape(http)
    scrape_all.py                 one store at a time; a store that fails is logged and skipped
    http_client.py                new_http_client(): headers, timeout, retries, shared per round
    browser.py                    open_browser(): a Chromium of the browser service
    stores/__init__.py            STORES, the list the worker scrapes (empty in a new project)
    stores/<store>.py             one StoreScraper per store or platform
  bot/                            edge: the Telegram bot
    telegram_router.py            aiogram handlers: /start, /tiendas, /buscar
    messages.py                   the texts the bot and the notifications send
  notifications/                  notifier.py (port) + telegram_notifier_adapter.py, log_notifier_adapter.py
  persistency/models/product.py   the last price seen per (store, sku)
  use_cases/products/
    sync_products/                saves a round's products, returns the price changes
    search_products/              what /buscar reads
```

`scraping/` and `bot/` are edges, like `routers/`: they hold no rules, call the use cases and
import use-case contracts (`ScrapedProduct` lives in `sync_products_contract.py`). The use cases
never import an edge.

### Adding a store

1. `scraping/stores/<store>.py`: a `StoreScraper` subclass. `name` is the store's short name;
   `scrape(http)` returns a `list[ScrapedProduct]`, validated by Pydantic (a price ≤ 0 or an empty
   sku fails there, and the round skips the store).
2. Read through the `http` client it receives. Prefer the store's JSON API (VTEX stores answer
   `/api/catalog_system/pub/products/search`) over HTML; parse HTML with selectolax; use
   `async with open_browser() as browser:` only when the store needs JavaScript or rejects plain HTTP.
3. One line in `STORES`.
4. A unit test beside it, `stores/tests/test_<store>.py`, over a saved response
   (`httpx.MockTransport`): never the live site in a test.

Several stores on the same platform share one scraper class with a parameter (the base URL).

### Price changes

`SyncProductsHandler` keeps the last price per `(store, sku)` and returns a `PriceChange` for
each product whose price moved. The worker formats them with `bot/messages.py` and sends them
through the `Notifier`: `TelegramNotifierAdapter` to every chat in `TELEGRAM_CHAT_IDS`, or
`LogNotifierAdapter` when there is no token. A price history is a new model and a migration.

### Scraper traps

- **A store's HTML changes without warning.** The scraper fails, `scrape_all` logs it and the
  round goes on: read the worker's logs (`make logs`), never let one store stop the others.
- **No parallel requests to one store,** and keep the interval sane: a blocked IP breaks the store
  for everyone.
- **Check the store's terms and `robots.txt`** before adding it.
- **The worker does not reload:** `docker compose restart worker` after an edit.
