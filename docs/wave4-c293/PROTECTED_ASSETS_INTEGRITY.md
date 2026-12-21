# Protected assets integrity

Date: 21 December 2026, Europe/Berlin

## Before tests

| Asset | Value |
| --- | --- |
| `/workspace` branch | `cursor/maltese-ui-catalog-76fd` |
| `/workspace` commit | `76c3d803` |
| `/workspace` dirty paths | 185 |
| Isolated 273 dirty paths | 82 |
| Main DB SHA-256 | `a3527fd882b251dcd88d6268ed1adc04bed423066ab259084c284d55cde8cdd7` |
| Hub DB SHA-256 | `820636ace51b876319e347987ac962e1c9ac914178fe8913897afa5510135c7b` |
| `BUZZARD_SALES_ENABLED` | `0` |
| `STOCK_BUY` | `BLOCKED` |

## After tests

Same branch, commit, dirty-path counts, hashes, and locks.

## Actions not taken

- `/workspace` files were not modified
- protected databases were not opened as SQLite catalogs
- `server.js` was not started from Wave-4 worktrees
- no PR was merged
- no push or force-push
- sales lock unchanged
