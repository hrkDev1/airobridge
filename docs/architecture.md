# AirBridge Architecture

AirBridge is a self-hosted, local-network file-sharing ecosystem inspired by AirDrop.

## Components

- **Hub (`crates/hub`)**: Always-on local-network service coordinating discovery, pairing, and file transfers.
- **Core (`crates/core`)**: Shared domain models (`DeviceId`, `DeviceInfo`, `DeviceKind`) and core errors.
- **Protocol (`crates/protocol`)**: Wire messages and versioned control-plane definitions.
- **Discovery (`crates/discovery`)**: Local network peer discovery over mDNS/DNS-SD (`_airbridge._tcp.local.`).
- **Identity (`crates/identity`)**: Device keypairs, fingerprints, and trusted-peer verification.
- **Transfer (`crates/transfer`)**: Chunked file transfer state machine and integrity checks.
- **Clients (`apps/desktop`, `apps/android`)**: Native desktop and Android applications.
