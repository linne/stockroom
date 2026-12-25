# Privacy and security

The client stores inventory in local storage under `stockroom.local.v1`. Anyone who can access the browser profile or a backup may be able to read that information. Local storage and JSON exports are unencrypted. The app has no account or access control.

- Use a trusted device. Keep backups outside the code folder. Use the sample data for public examples.
- The optional development server listens only on loopback. It serves a fixed list of files. Do not expose it to the internet.
- Restore validates the schema, count limits, price fields and dates. It ignores undeclared fields. Import files only from a trusted source.
- The optional MCP adapter reads a snapshot at startup. A connected assistant can receive product names, locations, stock, watchlist prices and stores. Use sample mode to avoid sharing real records.
- Browser storage capacity varies. Back up before resetting, clearing browser data, moving files or changing origins.

If you find a vulnerability, use GitHub’s private vulnerability reporting if enabled. Otherwise open a minimal issue asking for a private contact channel. Omit exploit details, personal data and credentials from public reports.
