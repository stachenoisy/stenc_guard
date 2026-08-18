use argon2::{Algorithm, Argon2, Params, Version};
use chacha20poly1305::{
    aead::{Aead, KeyInit},
    ChaCha20Poly1305, Key, Nonce,
};
use hybrid_array::Array;
use ml_kem::{
    kem::{Decapsulate, Encapsulate},
    ml_kem_768::{Ciphertext, DecapsulationKey, EncapsulationKey},
    KeyExport,
};
use rand::RngExt;
use serde::{Deserialize, Serialize};
use std::fs::{self, File, OpenOptions};
use std::io::{Cursor, Read, Seek, SeekFrom, Write};
use std::path::Path;
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;

/// Hardcoded application pepper ensuring key files are strictly usable by this client build.
const APP_PEPPER: &[u8] = b"y9IUCdZLy39Ak6TSW90IdE9KkSznQ2ZhWgg8WaMuOVUD4Md";
const STENC_MAGIC_BYTES: &[u8; 5] = b"STENC";
const PROTOCOL_VERSION: u8 = 1;
#[derive(Serialize, Deserialize, Debug)]
pub struct StKeyPairContainer {
    pub version: u8,
    pub key_id: String,
    pub algorithm: String,
    pub created_at: u64,
    pub public_key_hex: String,
    pub encrypted_seed_hex: String,
    pub salt_hex: String,
    pub nonce_hex: String,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct StencHeaderMetadata {
    pub original_filename: String,
    pub original_extension: String,
    pub is_archive: bool,
    pub is_directory: bool,
    pub strip_metadata: bool,
    pub timestamp: u64,
    pub expires_at: Option<u64>, // Expiry time-lock timestamp
    pub padding_bytes_len: u32,  // Length of dummy noise padding
}

/// Dynamic KDF with customizable effort profiles
fn derive_app_key(salt: &[u8], effort: &str) -> Result<[u8; 32], String> {
    let (m_cost, t_cost) = match effort {
        "fast" => (16 * 1024, 1),      // 16MB, 1 iter
        "paranoid" => (256 * 1024, 4), // 256MB, 4 iter
        _ => (64 * 1024, 3),           // Standard: 64MB, 3 iter
    };

    let params = Params::new(m_cost, t_cost, 1, Some(32))
        .map_err(|e| format!("Argon2 params error: {e}"))?;
    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);

    let mut derived_key = [0u8; 32];
    argon2
        .hash_password_into(APP_PEPPER, salt, &mut derived_key)
        .map_err(|e| format!("KDF failure: {e}"))?;
    Ok(derived_key)
}

/// Securely shred a single file by overwriting with random and zero bytes before unlinking
fn secure_shred_file(path: &Path) -> Result<(), String> {
    let metadata = fs::metadata(path).map_err(|e| e.to_string())?;
    let len = metadata.len();

    let mut file = OpenOptions::new()
        .write(true)
        .open(path)
        .map_err(|e| format!("Shred open failed: {e}"))?;

    let mut rng = rand::rng();
    let mut random_buf = vec![0u8; 64 * 1024];

    // Pass 1: Random pattern
    let mut written = 0;
    while written < len {
        let chunk = std::cmp::min(random_buf.len() as u64, len - written) as usize;
        rng.fill(&mut random_buf[..chunk]);
        file.write_all(&random_buf[..chunk])
            .map_err(|e| e.to_string())?;
        written += chunk as u64;
    }
    file.flush().map_err(|e| e.to_string())?;

    // Pass 2: Zero wipe
    file.seek(SeekFrom::Start(0)).map_err(|e| e.to_string())?;
    let zeros = vec![0u8; 64 * 1024];
    written = 0;
    while written < len {
        let chunk = std::cmp::min(zeros.len() as u64, len - written) as usize;
        file.write_all(&zeros[..chunk]).map_err(|e| e.to_string())?;
        written += chunk as u64;
    }
    file.flush().map_err(|e| e.to_string())?;
    drop(file);

    fs::remove_file(path).map_err(|e| format!("Delete failed: {e}"))?;
    Ok(())
}

/// Recursively shreds directory or file
fn secure_shred_target(target: &Path) -> Result<(), String> {
    if target.is_file() {
        secure_shred_file(target)?;
    } else if target.is_dir() {
        for entry in WalkDir::new(target)
            .contents_first(true)
            .into_iter()
            .filter_map(|e| e.ok())
        {
            if entry.path().is_file() {
                let _ = secure_shred_file(entry.path());
            } else if entry.path().is_dir() {
                let _ = fs::remove_dir(entry.path());
            }
        }
        let _ = fs::remove_dir_all(target);
    }
    Ok(())
}

fn read_encrypted_keypair(key_path: &str) -> Result<StKeyPairContainer, String> {
    let mut file = File::open(key_path).map_err(|e| format!("Cannot read key: {e}"))?;
    let mut magic = [0u8; 5];
    file.read_exact(&mut magic).map_err(|e| e.to_string())?;
    if &magic != b"STKEY" {
        return Err("Invalid or corrupted .stkeyp container".into());
    }

    let mut salt = [0u8; 16];
    let mut nonce_bytes = [0u8; 12];
    file.read_exact(&mut salt).map_err(|e| e.to_string())?;
    file.read_exact(&mut nonce_bytes)
        .map_err(|e| e.to_string())?;

    let mut encrypted_data = Vec::new();
    file.read_to_end(&mut encrypted_data)
        .map_err(|e| e.to_string())?;

    let sym_key_bytes = derive_app_key(&salt, "standard")?;
    let key_ref = Key::try_from(sym_key_bytes.as_slice()).map_err(|_| "Invalid key size")?;
    let nonce_ref = Nonce::try_from(nonce_bytes.as_slice()).map_err(|_| "Invalid nonce size")?;

    let cipher = ChaCha20Poly1305::new(&key_ref);
    let decrypted_json = cipher
        .decrypt(&nonce_ref, encrypted_data.as_slice())
        .map_err(|_| "Failed to decrypt .stkeyp: Invalid signature or client mismatch")?;

    serde_json::from_slice(&decrypted_json).map_err(|e| format!("Corrupted key JSON: {e}"))
}

// Keep zip_directory_to_memory & unzip_from_memory as they are in your code...
fn zip_directory_to_memory(dir_path: &Path) -> Result<Vec<u8>, String> {
    let mut buffer = Cursor::new(Vec::new());
    {
        let mut zip = zip::ZipWriter::new(&mut buffer);
        let options = SimpleFileOptions::default()
            .compression_method(zip::CompressionMethod::Deflated)
            .unix_permissions(0o755);

        for entry in WalkDir::new(dir_path).into_iter().filter_map(|e| e.ok()) {
            let path = entry.path();
            let name = path.strip_prefix(dir_path).map_err(|e| e.to_string())?;

            if path.is_file() {
                zip.start_file(name.to_string_lossy().to_string(), options)
                    .map_err(|e| e.to_string())?;
                let mut f = File::open(path).map_err(|e| e.to_string())?;
                let mut f_buf = Vec::new();
                f.read_to_end(&mut f_buf).map_err(|e| e.to_string())?;
                zip.write_all(&f_buf).map_err(|e| e.to_string())?;
            } else if !name.as_os_str().is_empty() {
                zip.add_directory(name.to_string_lossy().to_string(), options)
                    .map_err(|e| e.to_string())?;
            }
        }
        zip.finish().map_err(|e| e.to_string())?;
    }
    Ok(buffer.into_inner())
}

fn unzip_from_memory(data: &[u8], target_dir: &Path) -> Result<(), String> {
    let reader = Cursor::new(data);
    let mut zip = zip::ZipArchive::new(reader).map_err(|e| e.to_string())?;

    for i in 0..zip.len() {
        let mut file = zip.by_index(i).map_err(|e| e.to_string())?;
        let outpath = match file.enclosed_name() {
            Some(path) => target_dir.join(path),
            None => continue,
        };

        if file.name().ends_with('/') {
            fs::create_dir_all(&outpath).map_err(|e| e.to_string())?;
        } else {
            if let Some(p) = outpath.parent() {
                if !p.exists() {
                    fs::create_dir_all(p).map_err(|e| e.to_string())?;
                }
            }
            let mut outfile = File::create(&outpath).map_err(|e| e.to_string())?;
            std::io::copy(&mut file, &mut outfile).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn generate_keypair(output_dir: String) -> Result<String, String> {
    let mut rng = rand::rng();

    let mut seed_bytes = [0u8; 64];
    rng.fill(&mut seed_bytes);

    let seed_array =
        Array::try_from(seed_bytes.as_slice()).map_err(|_| "Failed to initialize seed array")?;
    let decaps_key = DecapsulationKey::from_seed(seed_array);
    let encaps_key = decaps_key.encapsulation_key();
    let pub_bytes = encaps_key.to_bytes();

    let mut salt = [0u8; 16];
    let mut nonce_bytes = [0u8; 12];
    rng.fill(&mut salt);
    rng.fill(&mut nonce_bytes);

    let sym_key_bytes = derive_app_key(&salt, "standard")?;
    let key_ref = Key::try_from(sym_key_bytes.as_slice()).map_err(|_| "Invalid key size")?;
    let nonce_ref = Nonce::try_from(nonce_bytes.as_slice()).map_err(|_| "Invalid nonce size")?;

    let cipher = ChaCha20Poly1305::new(&key_ref);
    let encrypted_seed = cipher
        .encrypt(&nonce_ref, seed_bytes.as_slice())
        .map_err(|e| format!("Failed to secure private seed: {e}"))?;

    let key_id = format!("{:x}", rng.random::<u64>());
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    let container = StKeyPairContainer {
        version: PROTOCOL_VERSION,
        key_id: key_id.clone(),
        algorithm: "ML-KEM-768 + ChaCha20-Poly1305".into(),
        created_at: timestamp,
        public_key_hex: hex::encode(pub_bytes.as_slice()),
        encrypted_seed_hex: hex::encode(encrypted_seed),
        salt_hex: hex::encode(salt),
        nonce_hex: hex::encode(nonce_bytes),
    };

    let raw_json = serde_json::to_vec(&container).map_err(|e| e.to_string())?;
    let mut keyfile_nonce = [0u8; 12];
    rng.fill(&mut keyfile_nonce);
    let keyfile_nonce_ref =
        Nonce::try_from(keyfile_nonce.as_slice()).map_err(|_| "Invalid nonce")?;

    let encrypted_container = cipher
        .encrypt(&keyfile_nonce_ref, raw_json.as_slice())
        .map_err(|e| format!("Failed to wrap key container: {e}"))?;

    let filename = format!("{key_id}.stkeyp");
    let full_path = Path::new(&output_dir).join(&filename);

    let mut out_keyfile = File::create(&full_path).map_err(|e| e.to_string())?;
    out_keyfile.write_all(b"STKEY").map_err(|e| e.to_string())?;
    out_keyfile.write_all(&salt).map_err(|e| e.to_string())?;
    out_keyfile
        .write_all(&keyfile_nonce)
        .map_err(|e| e.to_string())?;
    out_keyfile
        .write_all(&encrypted_container)
        .map_err(|e| e.to_string())?;

    Ok(full_path.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn encrypt_payload(
    key_path: String,
    target_path: String,
    archive: bool,
    strip_metadata: bool,
    shred_original: bool,
    add_padding: bool,
    argon_effort: String,
    expiry_hours: Option<u64>,
) -> Result<String, String> {
    let key_container = read_encrypted_keypair(&key_path)?;
    let pub_key_bytes = hex::decode(&key_container.public_key_hex).map_err(|e| e.to_string())?;
    let pub_key_array =
        Array::try_from(pub_key_bytes.as_slice()).map_err(|_| "Invalid public key size")?;
    let encaps_key =
        EncapsulationKey::new(&pub_key_array).map_err(|_| "Invalid ML-KEM encapsulation key")?;

    let target = Path::new(&target_path);
    let is_dir = target.is_dir();
    let filename = target
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .to_string();
    let extension = if is_dir {
        "dir".to_string()
    } else {
        target
            .extension()
            .unwrap_or_default()
            .to_string_lossy()
            .to_string()
    };

    let mut payload_bytes = if is_dir {
        zip_directory_to_memory(target)?
    } else if archive {
        let mut buffer = Cursor::new(Vec::new());
        {
            let mut zip = zip::ZipWriter::new(&mut buffer);
            let options =
                SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
            zip.start_file(&filename, options)
                .map_err(|e| e.to_string())?;
            let raw_file = fs::read(target).map_err(|e| e.to_string())?;
            zip.write_all(&raw_file).map_err(|e| e.to_string())?;
            zip.finish().map_err(|e| e.to_string())?;
        }
        buffer.into_inner()
    } else {
        fs::read(target).map_err(|e| format!("Failed reading file: {e}"))?
    };

    let mut rng = rand::rng();

    // 1. Randomized Padding Noise (1KB to 16KB)
    let padding_len: u32 = if add_padding {
        let pad_size = rng.random_range(1024..=16384);
        let mut pad_bytes = vec![0u8; pad_size];
        rng.fill(&mut pad_bytes);
        payload_bytes.extend_from_slice(&pad_bytes);
        pad_size as u32
    } else {
        0
    };

    // 2. Expiry Timestamp
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let expires_at = expiry_hours.map(|h| now + (h * 3600));

    let (pqc_ciphertext, shared_secret) = encaps_key.encapsulate();

    let mut payload_nonce = [0u8; 12];
    let mut meta_nonce = [0u8; 12];
    rng.fill(&mut payload_nonce);
    rng.fill(&mut meta_nonce);

    let key_ref =
        Key::try_from(shared_secret.as_slice()).map_err(|_| "Invalid shared secret key size")?;
    let nonce_ref =
        Nonce::try_from(payload_nonce.as_slice()).map_err(|_| "Invalid payload nonce size")?;
    let meta_nonce_ref =
        Nonce::try_from(meta_nonce.as_slice()).map_err(|_| "Invalid meta nonce")?;

    let cipher = ChaCha20Poly1305::new(&key_ref);

    let meta = StencHeaderMetadata {
        original_filename: filename,
        original_extension: extension,
        is_archive: is_dir || archive,
        is_directory: is_dir,
        strip_metadata,
        timestamp: if strip_metadata { 0 } else { now },
        expires_at,
        padding_bytes_len: padding_len,
    };
    let meta_json = serde_json::to_vec(&meta).map_err(|e| e.to_string())?;

    let encrypted_meta = cipher
        .encrypt(&meta_nonce_ref, meta_json.as_slice())
        .map_err(|e| format!("Metadata encryption failed: {e}"))?;

    let encrypted_payload = cipher
        .encrypt(&nonce_ref, payload_bytes.as_slice())
        .map_err(|e| format!("Cipher error: {e}"))?;

    let output_path = target.with_extension("stenc");
    let mut out_file = File::create(&output_path).map_err(|e| e.to_string())?;

    out_file
        .write_all(STENC_MAGIC_BYTES)
        .map_err(|e| e.to_string())?;
    out_file
        .write_all(&[PROTOCOL_VERSION])
        .map_err(|e| e.to_string())?;
    out_file
        .write_all(&payload_nonce)
        .map_err(|e| e.to_string())?;
    out_file.write_all(&meta_nonce).map_err(|e| e.to_string())?;

    let ct_bytes = pqc_ciphertext.as_slice();
    out_file
        .write_all(&(ct_bytes.len() as u32).to_le_bytes())
        .map_err(|e| e.to_string())?;
    out_file.write_all(ct_bytes).map_err(|e| e.to_string())?;

    out_file
        .write_all(&(encrypted_meta.len() as u32).to_le_bytes())
        .map_err(|e| e.to_string())?;
    out_file
        .write_all(&encrypted_meta)
        .map_err(|e| e.to_string())?;

    out_file
        .write_all(&encrypted_payload)
        .map_err(|e| e.to_string())?;
    drop(out_file);

    // 3. Secure Shredding of Source if requested
    if shred_original {
        secure_shred_target(target)?;
    }

    Ok(output_path.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn decrypt_payload(key_path: String, stenc_path: String) -> Result<String, String> {
    let key_container = read_encrypted_keypair(&key_path)?;

    let salt = hex::decode(&key_container.salt_hex).map_err(|e| e.to_string())?;
    let nonce_bytes = hex::decode(&key_container.nonce_hex).map_err(|e| e.to_string())?;
    let encrypted_seed =
        hex::decode(&key_container.encrypted_seed_hex).map_err(|e| e.to_string())?;

    let sym_key_bytes = derive_app_key(&salt, "standard")?;
    let key_ref = Key::try_from(sym_key_bytes.as_slice()).map_err(|_| "Invalid key size")?;
    let nonce_ref = Nonce::try_from(nonce_bytes.as_slice()).map_err(|_| "Invalid nonce size")?;

    let cipher = ChaCha20Poly1305::new(&key_ref);
    let seed_bytes = cipher
        .decrypt(&nonce_ref, encrypted_seed.as_slice())
        .map_err(|_| {
            "Application integrity check failed: Key file was not generated by this client."
        })?;

    let seed_array = Array::try_from(seed_bytes.as_slice()).map_err(|_| "Invalid seed size")?;
    let decaps_key = DecapsulationKey::from_seed(seed_array);

    let mut file = File::open(&stenc_path).map_err(|e| format!("Cannot open .stenc: {e}"))?;
    let mut magic = [0u8; 5];
    file.read_exact(&mut magic).map_err(|e| e.to_string())?;
    if &magic != STENC_MAGIC_BYTES {
        return Err("Invalid file header: Not a .stenc container".into());
    }

    let mut version = [0u8; 1];
    file.read_exact(&mut version).map_err(|e| e.to_string())?;

    let mut payload_nonce = [0u8; 12];
    file.read_exact(&mut payload_nonce)
        .map_err(|e| e.to_string())?;

    let mut meta_nonce = [0u8; 12];
    file.read_exact(&mut meta_nonce)
        .map_err(|e| e.to_string())?;

    let mut ct_len_bytes = [0u8; 4];
    file.read_exact(&mut ct_len_bytes)
        .map_err(|e| e.to_string())?;
    let ct_len = u32::from_le_bytes(ct_len_bytes) as usize;
    let mut ct_buf = vec![0u8; ct_len];
    file.read_exact(&mut ct_buf).map_err(|e| e.to_string())?;

    let mut meta_len_bytes = [0u8; 4];
    file.read_exact(&mut meta_len_bytes)
        .map_err(|e| e.to_string())?;
    let meta_len = u32::from_le_bytes(meta_len_bytes) as usize;
    let mut meta_buf = vec![0u8; meta_len];
    file.read_exact(&mut meta_buf).map_err(|e| e.to_string())?;

    let mut encrypted_payload = Vec::new();
    file.read_to_end(&mut encrypted_payload)
        .map_err(|e| e.to_string())?;

    let pqc_ct: Ciphertext =
        Array::try_from(ct_buf.as_slice()).map_err(|_| "Corrupted PQC ciphertext header")?;
    let shared_secret = decaps_key.decapsulate(&pqc_ct);

    let key_ref =
        Key::try_from(shared_secret.as_slice()).map_err(|_| "Invalid decapsulated key size")?;
    let payload_cipher = ChaCha20Poly1305::new(&key_ref);

    let meta_nonce_ref =
        Nonce::try_from(meta_nonce.as_slice()).map_err(|_| "Invalid meta nonce")?;
    let decrypted_meta_bytes = payload_cipher
        .decrypt(&meta_nonce_ref, meta_buf.as_slice())
        .map_err(|_| "Failed to decrypt metadata: Corrupted file or key mismatch")?;
    let meta: StencHeaderMetadata =
        serde_json::from_slice(&decrypted_meta_bytes).map_err(|e| e.to_string())?;

    // Self-Destruct Time-Lock verification
    if let Some(exp) = meta.expires_at {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        if now > exp {
            return Err(
                "Access Denied: This container has expired (Self-Destruct Time-Lock elapsed)."
                    .into(),
            );
        }
    }

    let p_nonce =
        Nonce::try_from(payload_nonce.as_slice()).map_err(|_| "Invalid payload nonce size")?;
    let mut decrypted_bytes = payload_cipher
        .decrypt(&p_nonce, encrypted_payload.as_slice())
        .map_err(|_| "Integrity check failed: Corrupted container or invalid key.")?;

    // Strip Randomized Padding
    if meta.padding_bytes_len > 0 {
        let pad_len = meta.padding_bytes_len as usize;
        if decrypted_bytes.len() >= pad_len {
            decrypted_bytes.truncate(decrypted_bytes.len() - pad_len);
        }
    }

    let mut rng = rand::rng();
    let session_id = format!("session_{:x}", rng.random::<u64>());
    let temp_dir = std::env::temp_dir().join("stenc_guard").join(session_id);
    fs::create_dir_all(&temp_dir).map_err(|e| e.to_string())?;

    if meta.is_directory {
        unzip_from_memory(&decrypted_bytes, &temp_dir.join(&meta.original_filename))?;
    } else if meta.is_archive {
        unzip_from_memory(&decrypted_bytes, &temp_dir)?;
    } else {
        let restored_file_path = temp_dir.join(&meta.original_filename);
        fs::write(&restored_file_path, decrypted_bytes).map_err(|e| e.to_string())?;
    }

    Ok(temp_dir.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn open_in_file_manager(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Failed to open Windows Explorer: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Failed to open Finder: {e}"))?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Failed to open file manager: {e}"))?;
    }
    Ok(())
}
