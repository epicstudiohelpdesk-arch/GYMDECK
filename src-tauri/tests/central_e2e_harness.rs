//! Phase D10.1.2: Cross-Process Rust <-> Node Central HTTP E2E & Native Keyring Test

use app_lib::central_distribution::{
    canonicalize_query, generate_installation_keypair_pem, load_anti_rollback_version_keyring,
    load_private_key_from_keyring, sign_v2_request, store_anti_rollback_version_keyring,
    store_private_key_in_keyring, verify_manifest_envelope, DistributionScope,
    SignedManifestEnvelope,
};
use chrono::Utc;
use std::collections::HashMap;

#[tokio::test]
async fn test_cross_process_http_e2e_and_native_keyring() {
    let base_url = match std::env::var("CENTRAL_E2E_BASE_URL") {
        Ok(v) if !v.is_empty() => v,
        _ => {
            eprintln!("Skipping central_e2e_harness (CENTRAL_E2E_BASE_URL not set)");
            return;
        }
    };
    let enroll_key = std::env::var("CENTRAL_E2E_ENROLL_KEY").expect("CENTRAL_E2E_ENROLL_KEY");
    let installation_id = "inst-rust-e2e-001";
    let kid = "rust-e2e-k1";

    // 1. Generate Ed25519 keypair in Rust & store in native OS Keyring
    let (priv_pem, pub_pem) = generate_installation_keypair_pem().expect("keygen");
    store_private_key_in_keyring(installation_id, kid, &priv_pem).expect("keyring store");
    let loaded_priv = load_private_key_from_keyring(installation_id, kid).expect("keyring load");
    assert_eq!(priv_pem, loaded_priv);

    let client = reqwest::Client::new();

    // 2. Authorized enrollment
    let enroll_res = client
        .post(format!("{base_url}/v1/central/distributions/enroll"))
        .header("x-central-telemetry-key", &enroll_key)
        .json(&serde_json::json!({
            "installationId": installation_id,
            "credentialKid": kid,
            "publicKeyPem": pub_pem,
        }))
        .send()
        .await
        .expect("enroll request");
    assert_eq!(enroll_res.status().as_u16(), 201);

    // 3. Duplicate enrollment is idempotent (201)
    let dup_res = client
        .post(format!("{base_url}/v1/central/distributions/enroll"))
        .header("x-central-telemetry-key", &enroll_key)
        .json(&serde_json::json!({
            "installationId": installation_id,
            "credentialKid": kid,
            "publicKeyPem": pub_pem,
        }))
        .send()
        .await
        .expect("dup enroll");
    assert_eq!(dup_res.status().as_u16(), 201);

    // 4. Installation-ID takeover with different key is rejected (409)
    let (_p2, pub2) = generate_installation_keypair_pem().expect("keygen2");
    let takeover_res = client
        .post(format!("{base_url}/v1/central/distributions/enroll"))
        .header("x-central-telemetry-key", &enroll_key)
        .json(&serde_json::json!({
            "installationId": installation_id,
            "credentialKid": kid,
            "publicKeyPem": pub2,
        }))
        .send()
        .await
        .expect("takeover");
    assert_eq!(takeover_res.status().as_u16(), 409);

    // 5. Retrieve public signing-key registry
    let keys_res: serde_json::Value = client
        .get(format!("{base_url}/v1/central/distributions/keys/public"))
        .send()
        .await
        .expect("keys")
        .json()
        .await
        .expect("keys json");
    let mut trusted_keys = HashMap::new();
    for k in keys_res["data"].as_array().expect("keys array") {
        trusted_keys.insert(
            k["kid"].as_str().unwrap().to_string(),
            k["publicKeyPem"].as_str().unwrap().to_string(),
        );
    }

    // 6. Authenticated v2 manifest request
    let query_params = [
        ("appVersion", "2.4.0"),
        ("applicationKey", "DESKTOP"),
        ("installationId", installation_id),
        ("platform", "WINDOWS"),
        ("releaseTrack", "STABLE"),
    ];
    let canonical_q = canonicalize_query(&query_params);
    let ts = Utc::now().to_rfc3339();
    let nonce = format!("rust-nonce-{}", Utc::now().timestamp_nanos_opt().unwrap_or(1));
    let (digest, sig) = sign_v2_request(
        &loaded_priv,
        "GET",
        "/v1/central/distributions/manifest",
        &canonical_q,
        installation_id,
        kid,
        &ts,
        &nonce,
        b"",
    )
    .expect("sign manifest req");

    let manifest_resp = client
        .get(format!(
            "{base_url}/v1/central/distributions/manifest?{canonical_q}"
        ))
        .header("x-central-auth-version", "v2")
        .header("x-central-content-sha256", &digest)
        .header("x-central-installation-id", installation_id)
        .header("x-central-installation-kid", kid)
        .header("x-central-timestamp", &ts)
        .header("x-central-nonce", &nonce)
        .header("x-central-signature", &sig)
        .send()
        .await
        .expect("manifest req");
    assert_eq!(manifest_resp.status().as_u16(), 200);

    let manifest_json: serde_json::Value = manifest_resp.json().await.expect("manifest json");
    let envelope: SignedManifestEnvelope =
        serde_json::from_value(manifest_json["data"].clone()).expect("envelope");

    // 7. Verify manifest in Rust + persist anti-rollback in OS Keyring
    let scope = DistributionScope {
        application_key: "DESKTOP".to_string(),
        environment: "PRODUCTION".to_string(),
        release_track: "STABLE".to_string(),
    };
    let mut anti_rollback = HashMap::new();
    let accepted_ver =
        verify_manifest_envelope(&envelope, &trusted_keys, &mut anti_rollback, Utc::now())
            .expect("verify manifest");
    store_anti_rollback_version_keyring(&scope, accepted_ver).expect("store anti-rollback");
    let loaded_ver = load_anti_rollback_version_keyring(&scope).expect("load anti-rollback");
    assert_eq!(loaded_ver, accepted_ver);

    // 8. Replaying same nonce must be rejected (401)
    let replay_resp = client
        .get(format!(
            "{base_url}/v1/central/distributions/manifest?{canonical_q}"
        ))
        .header("x-central-auth-version", "v2")
        .header("x-central-content-sha256", &digest)
        .header("x-central-installation-id", installation_id)
        .header("x-central-installation-kid", kid)
        .header("x-central-timestamp", &ts)
        .header("x-central-nonce", &nonce)
        .header("x-central-signature", &sig)
        .send()
        .await
        .expect("replay req");
    assert_eq!(replay_resp.status().as_u16(), 401);

    println!("✅ Cross-process Rust <-> Node HTTP E2E & Native Keyring verified!");
}
