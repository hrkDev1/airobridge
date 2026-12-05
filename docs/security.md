# AirBridge Security Model

## Goals

- Authenticate peers using stable device identities and public-key fingerprints.
- Encrypt all control-plane and file-transfer traffic on the local network.
- Require explicit user/pairing approval before accepting incoming files by default.

## Trust & Pairing

Each node maintains an identity keypair and verifies peer fingerprints (`airbridge-identity`) before establishing trusted sessions.
