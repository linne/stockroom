# Contributing to Stockroom

Pick a small change you would use yourself. Open an issue before building a feature that introduces a service, new dependency or data migration.

1. Fork the repository and create a branch.
2. Run `node tools/serve.cjs` from the project directory. Use the sample products.
3. Put inventory or price rules in `src/model.js` and add a regression test. Preserve the distinction between missing counts and zero.
4. Run `node --test tests/*.test.cjs` with Node.js 22 or later. No install is required.
5. Check layout on a phone and a desktop. Try filtering, changing a count, logging a price, and exporting and restoring a fictional inventory.
6. Open a pull request describing the problem, your change and the checks you ran.

Use fictional examples in tests, screenshots and bug reports. Do not attach backups, receipts or logs from your household. Never commit private configuration or access credentials. Contributions are accepted under the project’s MIT license.
