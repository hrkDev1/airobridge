# AirBridge Protocol

## Versioning

Current protocol version: `1` (`PROTOCOL_VERSION`).

## Discovery

Nodes advertise and browse `_airbridge._tcp.local.` over mDNS/DNS-SD, exposing their device ID, display name, and listening port.

## Control Flow

1. **Hello**: Peers exchange protocol version and `DeviceInfo`.
2. **Offer**: Sender proposes a transfer (`transfer_id`, `file_name`, `size_bytes`).
3. **Accept / Reject**: Receiver accepts or rejects the transfer before payload streaming begins.
