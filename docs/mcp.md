# Ask an assistant about your stock

The optional MCP server uses local standard input and output. It opens no network port, requests no account access and cannot write stock or prices.

## Try the fictional inventory

In a desktop client that supports local MCP servers, add a server with command `node` and the absolute path to `tools/mcp.cjs` as its only argument. For clients that use an `mcpServers` object, adapt this configuration to your machine.

```json
{
  "mcpServers": {
    "stockroom": {
      "command": "node",
      "args": ["/path/to/stockroom/tools/mcp.cjs"]
    }
  }
}
```

Node.js 22 or later is required. When started manually the process waits for MCP messages. Your client normally starts and stops it.

Ask “What should I buy today?” or “Which watched items are cheaper than last time?” In sample mode the shopping list has four items. The oat milk offer is about 20% below its last purchase price.

| Tool | Result |
| --- | --- |
| `inventory` | Products, quantities, locations, units and thresholds |
| `shopping_list` | Items to buy and suggested quantities |
| `watchlist` | Last paid price and cheapest active offer for each watched product |

Each tool accepts optional `query` (part of the product name) and `offset` (number of results to skip). A page contains up to 50 matches. Tool results omit barcodes and past transaction logs.

## Use a snapshot deliberately

Choose **Manage data → Export JSON backup**. Save it outside this repository. Append its absolute path as a second argument after the server script. Restart the client to load the snapshot. The server reads it once. Changes in the browser require a fresh export and restart.

Your client and its model provider may receive returned data. Decide whether that is appropriate before selecting a personal export. To switch back to fictional data, remove the file argument and restart.

The server implements a small subset of the [MCP protocol](https://modelcontextprotocol.io/specification/2025-11-25), covering initialization, ping, tool discovery and tool calls over standard I/O. It has no remote transport, authentication service or browser connection.
