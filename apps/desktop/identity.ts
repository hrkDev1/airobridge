const DB_NAME = 'airbridge-identity';
const STORE_NAME = 'keypairs';
const KEY_RECORD_ID = 'local-device';
const CHALLENGE_DOMAIN = new TextEncoder().encode('airbridge-auth-challenge-v1:');

export interface StoredIdentity {
    deviceId: string;
    keyPair: CryptoKeyPair;
    publicKeyHex: string;
}

export function bytesToHex(bytes: Uint8Array): string {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hexToBytes(hex: string): Uint8Array {
    if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
        throw new Error('Invalid hex string');
    }
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) {
        out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
}

export function uuidToBytes(uuid: string): Uint8Array {
    const clean = uuid.replaceAll('-', '');
    if (clean.length !== 32) {
        throw new Error(`Malformed UUID: ${uuid}`);
    }
    return hexToBytes(clean);
}

function openIdentityDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(STORE_NAME)) {
                req.result.createObjectStore(STORE_NAME);
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

export async function loadOrCreateDeviceIdentity(): Promise<StoredIdentity> {
    const db = await openIdentityDb();

    const existing = await new Promise<StoredIdentity | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(KEY_RECORD_ID);
        req.onsuccess = () => resolve(req.result as StoredIdentity | undefined);
        req.onerror = () => reject(req.error);
    });

    if (existing) {
        return existing;
    }

    // Non-extractable private key prevents XSS exfiltration while allowing IndexedDB storage
    const keyPair = (await crypto.subtle.generateKey(
        { name: 'Ed25519' },
        false,
        ['sign', 'verify']
    )) as CryptoKeyPair;

    const rawPub = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
    const record: StoredIdentity = {
        deviceId: crypto.randomUUID(),
        keyPair,
        publicKeyHex: bytesToHex(rawPub),
    };

    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(record, KEY_RECORD_ID);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });

    return record;
}

export async function signHubChallenge(
    identity: StoredIdentity,
    nonceHex: string,
    hubPublicKeyHex: string
): Promise<string> {
    const deviceBytes = uuidToBytes(identity.deviceId);
    const nonceBytes = hexToBytes(nonceHex);
    const hubPubBytes = hexToBytes(hubPublicKeyHex);

    if (nonceBytes.length !== 32 || hubPubBytes.length !== 32) {
        throw new Error('Challenge nonce and hub public key must both be 32 bytes');
    }

    const transcript = new Uint8Array(
        CHALLENGE_DOMAIN.length + deviceBytes.length + nonceBytes.length + hubPubBytes.length
    );
    let offset = 0;
    transcript.set(CHALLENGE_DOMAIN, offset);
    offset += CHALLENGE_DOMAIN.length;
    transcript.set(deviceBytes, offset);
    offset += deviceBytes.length;
    transcript.set(nonceBytes, offset);
    offset += nonceBytes.length;
    transcript.set(hubPubBytes, offset);

    const signature = await crypto.subtle.sign('Ed25519', identity.keyPair.privateKey, transcript);
    return bytesToHex(new Uint8Array(signature));
}