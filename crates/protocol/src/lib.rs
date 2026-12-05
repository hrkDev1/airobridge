//! Versioned control-plane wire types shared between the `AirBridge` hub
//! and client implementations (Desktop, Android).

use airbridge_core::{DeviceId, DevicePlatform, DeviceSummary, TransferId, TrustState};
use serde::{Deserialize, Serialize};

/// Current wire protocol major version.
pub const PROTOCOL_VERSION_MAJOR: u16 = 1;
/// Current wire protocol minor version.
pub const PROTOCOL_VERSION_MINOR: u16 = 0;

/// Semantic protocol version negotiated during connection handshake.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProtocolVersion {
    /// Breaking wire compatibility version.
    pub major: u16,
    /// Additive backward-compatible feature version.
    pub minor: u16,
}

impl Default for ProtocolVersion {
    fn default() -> Self {
        Self {
            major: PROTOCOL_VERSION_MAJOR,
            minor: PROTOCOL_VERSION_MINOR,
        }
    }
}

/// Top-level versioned envelope for WebSocket control-plane frames.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct WireEnvelope {
    /// Protocol version used to encode `payload`.
    pub version: ProtocolVersion,
    /// Control-plane message body.
    pub payload: ControlMessage,
}

/// Control-plane messages exchanged over HTTP/WebSocket.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", content = "data", rename_all = "snake_case")]
pub enum ControlMessage {
    /// Step 1 (Client -> Hub): Initial handshake advertising client identity and public key.
    Hello {
        /// Requesting device identifier.
        device_id: DeviceId,
        /// Friendly device name.
        display_name: String,
        /// Client platform type.
        platform: DevicePlatform,
        /// Hex-encoded 32-byte Ed25519 public key.
        public_key_hex: String,
    },
    /// Step 2 (Hub -> Client): Cryptographic nonce challenge bound to the hub's identity.
    AuthChallenge {
        /// Hex-encoded 32-byte random challenge nonce.
        nonce_hex: String,
        /// Hex-encoded 32-byte Ed25519 public key of the hub.
        hub_public_key_hex: String,
    },
    /// Step 3 (Client -> Hub): Signed challenge proving possession of the private key.
    AuthResponse {
        /// Hex-encoded 64-byte Ed25519 signature over `(domain || device_id || nonce || hub_pubkey)`.
        signature_hex: String,
        /// Optional one-time invite/QR pairing token for automatic trust approval.
        invite_token: Option<String>,
    },
    /// Step 4 (Hub -> Client): Authentication outcome and current active peer roster.
    Welcome {
        /// Hub display name.
        hub_name: String,
        /// Resulting trust state for this client (`Pending` or `Trusted`).
        trust_state: TrustState,
        /// Active/known devices registered with the hub.
        devices: Vec<DeviceSummary>,
    },
    /// Request to initiate a file transfer to a target peer.
    TransferOffer {
        /// Unique transfer session ID.
        transfer_id: TransferId,
        /// Sender device ID.
        sender_id: DeviceId,
        /// Recipient device ID.
        recipient_id: DeviceId,
        /// Sanitized base filename.
        file_name: String,
        /// Total byte length of the payload.
        byte_size: u64,
        /// Lowercase hex SHA-256 digest of the file.
        sha256_hex: String,
    },
    /// Recipient decision on an incoming [`ControlMessage::TransferOffer`].
    TransferDecision {
        /// Target transfer session ID.
        transfer_id: TransferId,
        /// Whether the recipient accepted the transfer.
        accepted: bool,
    },
    /// Hub signals that the recipient has accepted and upload/download is ready via HTTP.
    TransferReady {
        /// Target transfer session ID.
        transfer_id: TransferId,
        /// Relative HTTP relay path (e.g., `/transfers/<uuid>/upload` or `/download`).
        relay_path: String,
        /// Single-use bearer token required in `Authorization: Bearer <token>`.
        relay_token: String,
    },
    /// Application-level keepalive ping.
    Ping,
    /// Application-level keepalive pong.
    Pong,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_wire_envelope() {
        let env = WireEnvelope {
            version: ProtocolVersion::default(),
            payload: ControlMessage::Ping,
        };
        let json = serde_json::to_string(&env).expect("serialize");
        let decoded: WireEnvelope = serde_json::from_str(&json).expect("deserialize");
        assert_eq!(env, decoded);
    }
}
