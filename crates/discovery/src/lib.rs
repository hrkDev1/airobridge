//! Local-network mDNS/DNS-SD discovery abstractions and placeholder service
//! records for `AirBridge`.
//!
//! Actual multicast socket binding and DNS-SD packet parsing are deferred
//! until the networking milestone.

use std::net::SocketAddr;

use airbridge_core::DeviceId;
use serde::{Deserialize, Serialize};
use thiserror::Error;

/// Default DNS-SD service type used by `AirBridge` nodes on the LAN.
pub const DEFAULT_SERVICE_TYPE: &str = "_airbridge._tcp.local.";

/// Represents a peer endpoint discovered via local multicast DNS.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DiscoveredPeer {
    /// Device identifier advertised in TXT records.
    pub device_id: DeviceId,
    /// Advertised instance name.
    pub instance_name: String,
    /// Resolved socket addresses on the local subnet.
    pub addresses: Vec<SocketAddr>,
}

/// Errors emitted by the discovery subsystem.
#[derive(Debug, Error)]
pub enum DiscoveryError {
    /// Discovery subsystem has not been initialized or is disabled.
    #[error("mDNS discovery is not yet implemented in this scaffold")]
    NotImplemented,
}

/// Placeholder discovery coordinator holding configuration state.
#[derive(Debug, Clone)]
pub struct DiscoveryService {
    service_type: String,
    enabled: bool,
}

impl DiscoveryService {
    /// Creates a new placeholder [`DiscoveryService`].
    #[must_use]
    pub fn new(service_type: impl Into<String>, enabled: bool) -> Self {
        Self {
            service_type: service_type.into(),
            enabled,
        }
    }

    /// Returns the configured DNS-SD service type.
    #[must_use]
    pub fn service_type(&self) -> &str {
        &self.service_type
    }

    /// Returns whether discovery is enabled in configuration.
    #[must_use]
    pub const fn is_enabled(&self) -> bool {
        self.enabled
    }

    /// Returns currently cached peers (always empty in the initial scaffold).
    #[must_use]
    pub fn snapshot_peers(&self) -> Vec<DiscoveredPeer> {
        Vec::new()
    }
}
