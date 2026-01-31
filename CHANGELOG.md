# Changelog

## Unreleased

- Add support for Office files, source code, and config files.
- Allow ingesting directories with the ingest_file tool.
- Add custom parser config support and a sample parser.
- Add a companion CLI for bulk ingest to avoid MCP tool timeouts.
- Skip common dependency/build directories by default during directory scans (MCP + CLI).
- Add multi-model profiles to switch DB/model settings for MCP and CLI.
- Add device/dtype options to enable GPU acceleration when supported.
