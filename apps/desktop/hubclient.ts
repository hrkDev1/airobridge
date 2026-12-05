import { loadOrCreateDeviceIdentity, signHubChallenge, type StoredIdentity } from './identity';
import type { PeerDevice } from './DeviceList.svelte';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'authenticating' | 'connected' | 'error';

export interface HubStateSnapshot {
    status: ConnectionStatus;
    hubName: string;
    trustState: 'pending' | 'trusted' | 'revoked' | null;
    devices: PeerDevice[];
    errorMessage: string | null;
}

export function createHubClient(
    wsUrl: string,
    displayName: string,
    onStateChange: (snapshot: HubStateSnapshot) => void
) {
    let socket: WebSocket | null = null;
    let pingTimer: number | undefined;
    let reconnectTimer: number | undefined;
    let reconnectAttempt = 0;
    let closedByUser = false;
    let cachedIdentity: StoredIdentity | null = null;

    let state: HubStateSnapshot = {
        status: 'disconnected',
        hubName: '',
        trustState: null,
        devices: [],
        errorMessage: null,
    };

    function emit(patch: Partial<HubStateSnapshot>) {
        state = { ...state, ...patch };
        onStateChange(state);
    }

    function clearTimers() {
        if (pingTimer !== undefined) window.clearInterval(pingTimer);
        if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
        pingTimer = undefined;
        reconnectTimer = undefined;
    }

    async function connect(inviteToken?: string) {
        closedByUser = false;
        clearTimers();
        emit({ status: 'connecting', errorMessage: null });

        try {
            cachedIdentity ??= await loadOrCreateDeviceIdentity();
        } catch (err) {
            emit({
                status: 'error',
                errorMessage: `WebCrypto/IndexedDB key init failed: ${String(err)}`,
            });
            return;
        }

        const identity = cachedIdentity;
        const ws = new WebSocket(wsUrl);
        socket = ws;

        ws.onopen = () => {
            reconnectAttempt = 0;
            emit({ status: 'authenticating' });
            ws.send(
                JSON.stringify({
                    version: { major: 1, minor: 0 },
                    payload: {
                        type: 'hello',
                        data: {
                            device_id: identity.deviceId,
                            display_name: displayName,
                            platform: 'desktop',
                            public_key_hex: identity.publicKeyHex,
                        },
                    },
                })
            );
        };

        ws.onmessage = async (event) => {
            try {
                const envelope = JSON.parse(String(event.data));
                const msg = envelope?.payload;
                if (!msg) return;

                if (msg.type === 'auth_challenge') {
                    const signatureHex = await signHubChallenge(
                        identity,
                        msg.data.nonce_hex,
                        msg.data.hub_public_key_hex
                    );
                    ws.send(
                        JSON.stringify({
                            version: { major: 1, minor: 0 },
                            payload: {
                                type: 'auth_response',
                                data: {
                                    signature_hex: signatureHex,
                                    invite_token: inviteToken ?? null,
                                },
                            },
                        })
                    );
                    // Invite tokens are single-use; clear after first submission
                    inviteToken = undefined;
                } else if (msg.type === 'welcome') {
                    const mappedDevices: PeerDevice[] = (msg.data.devices ?? []).map(
                        (d: { id: string; display_name: string; platform: PeerDevice['platform']; trust_state: PeerDevice['trustState'] }) => ({
                            id: d.id,
                            name: d.display_name,
                            platform: d.platform,
                            trustState: d.trust_state,
                            online: true,
                        })
                    );

                    emit({
                        status: 'connected',
                        hubName: msg.data.hub_name,
                        trustState: msg.data.trust_state,
                        devices: mappedDevices,
                    });

                    pingTimer ??= window.setInterval(() => {
                        if (ws.readyState === WebSocket.OPEN) {
                            ws.send(JSON.stringify({ version: { major: 1, minor: 0 }, payload: { type: 'ping' } }));
                        }
                    }, 25_000);
                }
            } catch (err) {
                emit({ status: 'error', errorMessage: `Handshake error: ${String(err)}` });
                ws.close();
            }
        };

        ws.onclose = () => {
            clearTimers();
            if (closedByUser) {
                emit({ status: 'disconnected' });
                return;
            }
            const backoffMs = Math.min(1000 * 2 ** reconnectAttempt, 15_000);
            reconnectAttempt += 1;
            emit({ status: 'disconnected' });
            reconnectTimer = window.setTimeout(() => void connect(), backoffMs);
        };
    }

    function disconnect() {
        closedByUser = true;
        clearTimers();
        socket?.close();
        socket = null;
    }

    return { connect, disconnect };
}