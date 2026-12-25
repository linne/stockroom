# Stockroom

**Know what you have, what to buy and whether the offer is worth it.** Stockroom is a household inventory and price tracker that runs in your browser. It works offline, with no account, tracking or external dependencies.

![Example showing two cartons in the pantry and a two-pack offer that costs 20% less per carton.](docs/example.svg)

## Try it in a minute

Download the repository as a ZIP, unzip it and open **index.html** in a current browser. The first visit loads 11 fictional products. No installation is needed.

1. Open **Oat milk**. Two cartons remain, so it is already on the shopping list.
2. Select **Watchlist**. The two-carton offer works out to €1.75 per carton. The last purchase was €2.19.
3. Open **Shopping list**, select **Buy 1** and confirm. The count rises above the threshold and the item leaves the list.
4. To make it yours, choose **Sample data → Start empty**. Choose EUR, GBP or USD and add a product.

For a stable local address, run `node tools/serve.cjs` with Node.js 22 or later and visit [Stockroom on this device](http://127.0.0.1:4173/). The server binds to loopback and serves only the client files. Keep using the same browser, address and port. Opening files directly can give different storage behavior across browsers.

## What it does

- **Inventory** groups products by category. Search by name, location, unit or barcode. Set a count, leave it uncounted, or adjust it as you go.
- **Shopping list** includes items at or below their restock level and anything added manually. The suggested quantity brings the count one above the threshold. An unknown count never triggers a low-stock warning.
- **Watchlist** compares active offers against the last purchase for each starred product. An offer leaves your count alone. A purchase updates it only when you explicitly choose to add stock.
- **Price history** shows up to eight recent purchases and a full price log. Compare like-for-like units. For a different pack size, use a separate item or convert it to the same unit before logging.
- **Backup and restore** works through a local JSON file. Restoring requires confirmation and replaces the current inventory.
- An optional **[read-only MCP server](docs/mcp.md)** lets an assistant answer questions about a demo or a single exported snapshot.

Prices are entered manually. Unit price equals (batch price + shipping − discount) ÷ units. Offers are valid through the last day listed. Positive savings are relative to the most recent purchase, rounded to a whole percent.

## Where the data lives

Stockroom saves changes in this browser’s local storage. Clearing site data can erase it. Export a backup before changing devices or clearing your browser. The backup contains plain text. Keep it outside the repository.

This version is for one browser at a time. It has no account system, shared database, automatic price feeds, camera scanning, scheduled alerts or cloud sync. It never places orders.

## Build and test

No package install or build step is required. With Node.js 22 or later, run these commands from the project folder.

```sh
node --test tests/*.test.cjs
node tools/bundle.cjs > stockroom.html
```

The second command creates a single portable HTML file, including the license and content security policy. Use a UTF-8 shell. The code in `src/model.js` handles inventory rules and data validation. The browser and MCP server both call it.

## Contributing

Ideas and small pull requests are welcome. Useful first projects include keyboard shortcuts, CSV import with a preview, or a way to compare different pack sizes. See [the contribution guide](CONTRIBUTING.md) and [privacy notes](SECURITY.md). This is a spare-time project.

## License

[MIT](LICENSE)
