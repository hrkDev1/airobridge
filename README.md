# AirBridge

A self-hosted, local-network file-sharing ecosystem inspired by AirDrop.

## Repository Structure

- `apps/` — Desktop and Android client applications
- `crates/` — Rust workspace crates (`hub`, `core`, `protocol`, `discovery`, `identity`, `transfer`)
- `configs/` — Example configuration files
- `docs/` — Architecture, protocol, and security documentation
- `scripts/` — Helper scripts for development and packaging
- `tests/` — Integration tests and fixtures

## Quick Start

```bash
cargo check --workspace
cargo test --workspace
cargo run -p airbridge-hub
```
