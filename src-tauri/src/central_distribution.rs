//! GymDeck Desktop — Phase D10.1: Central Installation Auth & Distribution Client
//!
//! Implements:
//! - Per-installation Ed25519 keypair generation & OS Keyring storage (fail-closed)
//! - v2 request signing (method, path, canonical query, installationId, kid, timestamp, nonce, SHA-256 body digest)
//! - RFC 8785 JCS canonicalization & Ed25519 manifest signature verification
//! - Persistent anti-rollback state scoped by (applicationKey, environment, releaseTrack)

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use chrono::{DateTime, Utc};
use ed25519_dalek::{
    pkcs8::{DecodePrivateKey, DecodePublicKey, EncodePrivateKey, EncodePublicKey},
    Signature, Signer, SigningKey, Verifier, VerifyingKey,
};
use rand::rngs::OsRng;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use zeroize::Zeroize;

const KEYRING_SERVICE: &str = "gymdeck-central-desktop";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SignedManifestEnvelope {
    pub payload: serde_json::Value,
    pub signature: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct DistributionScope {
    pub application_key: String,
    pub environment: String,
    pub release_track: String,
}

impl DistributionScope {
    pub fn key(&self) -> String {
        format!(
            "anti-rollback:{}:{}:{}",
            self.application_key, self.environment, self.release_track
        )
    }
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

pub fn generate_installation_keypair_pem() -> Result<(String, String), String> {
    let signing_key = SigningKey::generate(&mut OsRng);
    let verifying_key = signing_key.verifying_key();
    let priv_pem = signing_key
        .to_pkcs8_pem(Default::default())
        .map_err(|e| format!("Failed to encode private key: {e}"))?
        .to_string();
    let pub_pem = verifying_key
        .to_public_key_pem(Default::default())
        .map_err(|e| format!("Failed to encode public key: {e}"))?;
    Ok((priv_pem, pub_pem))
}

pub fn store_private_key_in_keyring(installation_id: &str, kid: &str, private_key_pem: &str) -> Result<(), String> {
    let account = format!("inst:{installation_id}:{kid}");
    let entry = keyring::Entry::new(KEYRING_SERVICE, &account)
        .map_err(|e| format!("Keyring unavailable: {e}"))?;
    entry
        .set_password(private_key_pem)
        .map_err(|e| format!("Failed to store private key in OS keyring: {e}"))
}

pub fn load_private_key_from_keyring(installation_id: &str, kid: &str) -> Result<String, String> {
    let account = format!("inst:{installation_id}:{kid}");
    let entry = keyring::Entry::new(KEYRING_SERVICE, &account)
        .map_err(|e| format!("Keyring unavailable: {e}"))?;
    entry
        .get_password()
        .map_err(|e| format!("Failed to load private key from OS keyring: {e}"))
}

pub fn canonicalize_query(params: &[(&str, &str)]) -> String {
    let mut sorted: Vec<(&str, &str)> = params.to_vec();
    sorted.sort_by(|a, b| a.0.cmp(b.0));
    sorted
        .into_iter()
        .map(|(k, v)| format!("{k}={v}"))
        .collect::<Vec<_>>()
        .join("&")
}

pub fn build_v2_signing_string(
    method: &str,
    path: &str,
    canonical_query: &str,
    installation_id: &str,
    kid: &str,
    timestamp: &str,
    nonce: &str,
    content_sha256: &str,
) -> String {
    [
        "v2",
        &method.to_uppercase(),
        path,
        canonical_query,
        installation_id,
        kid,
        timestamp,
        nonce,
        content_sha256,
    ]
    .join("\n")
}

pub fn sign_v2_request(
    private_key_pem: &str,
    method: &str,
    path: &str,
    canonical_query: &str,
    installation_id: &str,
    kid: &str,
    timestamp: &str,
    nonce: &str,
    body_bytes: &[u8],
) -> Result<(String, String), String> {
    let content_sha256 = sha256_hex(body_bytes);
    let signing_str = build_v2_signing_string(
        method,
        path,
        canonical_query,
        installation_id,
        kid,
        timestamp,
        nonce,
        &content_sha256,
    );
    let signing_key = SigningKey::from_pkcs8_pem(private_key_pem)
        .map_err(|e| format!("Invalid installation private key: {e}"))?;
    let sig: Signature = signing_key.sign(signing_str.as_bytes());
    let mut sig_b64 = URL_SAFE_NO_PAD.encode(sig.to_bytes());
    let result = (content_sha256, sig_b64.clone());
    sig_b64.zeroize();
    Ok(result)
}

/// RFC 8785 JSON Canonicalization Scheme (JCS)
pub fn canonicalize_json_jcs(value: &serde_json::Value) -> String {
    match value {
        serde_json::Value::Null
        | serde_json::Value::Bool(_)
        | serde_json::Value::Number(_)
        | serde_json::Value::String(_) => value.to_string(),
        serde_json::Value::Array(arr) => {
            let items: Vec<String> = arr.iter().map(canonicalize_json_jcs).collect();
            format!("[{}]", items.join(","))
        }
        serde_json::Value::Object(map) => {
            let mut keys: Vec<&String> = map.keys().collect();
            keys.sort();
            let pairs: Vec<String> = keys
                .into_iter()
                .map(|k| {
                    let k_json = serde_json::to_string(k).unwrap_or_default();
                    let v_json = canonicalize_json_jcs(&map[k]);
                    format!("{k_json}:{v_json}")
                })
                .collect();
            format!("{{{}}}", pairs.join(","))
        }
    }
}

pub fn verify_manifest_envelope(
    envelope: &SignedManifestEnvelope,
    trusted_public_keys_by_kid: &HashMap<String, String>,
    anti_rollback: &mut HashMap<String, u64>,
    now_utc: DateTime<Utc>,
) -> Result<u64, String> {
    let kid = envelope
        .payload
        .get("kid")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Missing manifest kid".to_string())?;

    let pub_pem = trusted_public_keys_by_kid
        .get(kid)
        .ok_or_else(|| format!("Unknown or revoked signing key: {kid}"))?;

    let valid_until_str = envelope
        .payload
        .get("validUntil")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Missing manifest validUntil".to_string())?;

    let valid_until = DateTime::parse_from_rfc3339(valid_until_str)
        .map_err(|_| "Invalid manifest validUntil timestamp".to_string())?
        .with_timezone(&Utc);

    if valid_until <= now_utc {
        return Err("Manifest expired".to_string());
    }

    let canonical = canonicalize_json_jcs(&envelope.payload);
    let verifying_key = VerifyingKey::from_public_key_pem(pub_pem)
        .map_err(|e| format!("Invalid public key PEM: {e}"))?;
    let sig_bytes = URL_SAFE_NO_PAD
        .decode(&envelope.signature)
        .map_err(|_| "Invalid base64url signature".to_string())?;
    let sig = Signature::from_slice(&sig_bytes)
        .map_err(|_| "Malformed Ed25519 signature".to_string())?;

    verifying_key
        .verify(canonical.as_bytes(), &sig)
        .map_err(|_| "Ed25519 manifest signature verification failed".to_string())?;

    let manifest_version = envelope
        .payload
        .get("manifestVersion")
        .and_then(|v| v.as_u64())
        .ok_or_else(|| "Missing manifestVersion".to_string())?;

    let app_key = envelope
        .payload
        .get("applicationKey")
        .and_then(|v| v.as_str())
        .unwrap_or("DESKTOP");
    let env = envelope
        .payload
        .get("environment")
        .and_then(|v| v.as_str())
        .unwrap_or("PRODUCTION");
    let track = envelope
        .payload
        .get("releaseTrack")
        .and_then(|v| v.as_str())
        .unwrap_or("DEFAULT");

    let scope = DistributionScope {
        application_key: app_key.to_string(),
        environment: env.to_string(),
        release_track: track.to_string(),
    };

    let highest = anti_rollback.get(&scope.key()).copied().unwrap_or(0);
    if manifest_version < highest {
        return Err(format!(
            "Manifest rollback rejected: version {manifest_version} < highest {highest}"
        ));
    }
    anti_rollback.insert(scope.key(), manifest_version);

    Ok(manifest_version)
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::Duration;

    #[test]
    fn test_keypair_and_v2_request_signing() {
        let (priv_pem, pub_pem) = generate_installation_keypair_pem().unwrap();
        let body = br#"{"events":[]}"#;
        let (digest, sig) = sign_v2_request(
            &priv_pem,
            "POST",
            "/v1/central/distributions/events",
            "",
            "inst-1",
            "k1",
            "2026-12-02T00:00:00Z",
            "nonce-1",
            body,
        )
        .unwrap();
        assert_eq!(digest, sha256_hex(body));

        let vk = VerifyingKey::from_public_key_pem(&pub_pem).unwrap();
        let signing_str = build_v2_signing_string(
            "POST",
            "/v1/central/distributions/events",
            "",
            "inst-1",
            "k1",
            "2026-12-02T00:00:00Z",
            "nonce-1",
            &digest,
        );
        let sig_bytes = URL_SAFE_NO_PAD.decode(sig).unwrap();
        let signature = Signature::from_slice(&sig_bytes).unwrap();
        assert!(vk.verify(signing_str.as_bytes(), &signature).is_ok());
    }

    #[test]
    fn test_jcs_canonicalization_and_anti_rollback() {
        let (priv_pem, pub_pem) = generate_installation_keypair_pem().unwrap();
        let sk = SigningKey::from_pkcs8_pem(&priv_pem).unwrap();

        let now = Utc::now();
        let valid_until = (now + Duration::minutes(15)).to_rfc3339();
        let payload = serde_json::json!({
            "schemaVersion": 2,
            "algorithm": "Ed25519",
            "kid": "k1",
            "manifestVersion": 5,
            "validUntil": valid_until,
            "applicationKey": "DESKTOP",
            "environment": "PRODUCTION",
            "releaseTrack": "STABLE",
            "campaigns": []
        });

        let canonical = canonicalize_json_jcs(&payload);
        assert!(canonical.starts_with(r#"{"algorithm":"Ed25519","applicationKey":"DESKTOP""#));
        let sig = URL_SAFE_NO_PAD.encode(sk.sign(canonical.as_bytes()).to_bytes());
        let env = SignedManifestEnvelope { payload, signature: sig };

        let mut keys = HashMap::new();
        keys.insert("k1".to_string(), pub_pem);
        let mut anti_rollback = HashMap::new();

        assert_eq!(
            verify_manifest_envelope(&env, &keys, &mut anti_rollback, now).unwrap(),
            5
        );

        // Rollback to version 4 must be rejected
        let mut older = env.clone();
        older.payload["manifestVersion"] = serde_json::json!(4);
        let older_canon = canonicalize_json_jcs(&older.payload);
        older.signature = URL_SAFE_NO_PAD.encode(sk.sign(older_canon.as_bytes()).to_bytes());
        assert!(verify_manifest_envelope(&older, &keys, &mut anti_rollback, now).is_err());

        // Expired manifest must be rejected
        let mut expired = env.clone();
        expired.payload["validUntil"] = serde_json::json!((now - Duration::minutes(1)).to_rfc3339());
        let exp_canon = canonicalize_json_jcs(&expired.payload);
        expired.signature = URL_SAFE_NO_PAD.encode(sk.sign(exp_canon.as_bytes()).to_bytes());
        assert!(verify_manifest_envelope(&expired, &keys, &mut anti_rollback, now).is_err());
    }
}

pub fn load_anti_rollback_version_keyring(scope: &DistributionScope) -> Result<u64, String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, &scope.key())
        .map_err(|e| format!("Keyring unavailable for anti-rollback: {e}"))?;
    match entry.get_password() {
        Ok(val) => val
            .trim()
            .parse::<u64>()
            .map_err(|_| "Corrupted anti-rollback state in keyring".to_string()),
        Err(keyring::Error::NoEntry) => Ok(0),
        Err(e) => Err(format!("Failed to read anti-rollback state: {e}")),
    }
}

pub fn store_anti_rollback_version_keyring(
    scope: &DistributionScope,
    version: u64,
) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, &scope.key())
        .map_err(|e| format!("Keyring unavailable for anti-rollback: {e}"))?;
    entry
        .set_password(&version.to_string())
        .map_err(|e| format!("Failed to persist anti-rollback state: {e}"))
}
