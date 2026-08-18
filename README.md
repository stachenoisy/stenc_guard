<h1 align="center">StencGuard PQC</h1>

<p align="center">
  <a href="https://github.com/stachenoisy/stenc_guard">
    <img src="https://img.shields.io/github/stars/stachenoisy/stenc_guard" alt="GitHub Repo stars">
  </a>
  <a href="https://github.com/stachenoisy/stenc_guard/commits/main">
    <img src="https://img.shields.io/github/last-commit/stachenoisy/stenc_guard" alt="GitHub Last Commit">
  </a>
  <a href="https://github.com/stachenoisy/stenc_guard/commits/main">
    <img src="https://img.shields.io/github/commit-activity/t/stachenoisy/stenc_guard" alt="GitHub Total Commit">
  </a>
  <a href="https://opensource.org/license/mit">
    <img src="https://img.shields.io/badge/License-MIT-emerald.svg" alt="License: MIT">
  </a>
</p>

A next-generation, post-quantum cryptographic container and file encapsulation desktop application built with Tauri v2, Rust, React, and Radix UI. Engineered to safeguard arbitrary payloads against quantum computing threats using NIST-standardized Post-Quantum KEM and AEAD ciphers.

## Features

- **NIST FIPS-203 Post-Quantum Cryptography**: Implements ML-KEM-768 (Kyber) for quantum-resistant asymmetric key encapsulation.
- **AEAD Symmetric Pipeline**: Encrypts contents using ChaCha20-Poly1305 (256-bit) authenticated encryption with unique per-operation nonces.
- **Client Signature Integrity**: Keycontainers (`.stkeyp`) and metadata headers are hardened using client-level pepper masking and Argon2id KDF.
- **Secure File Shredding**: Optional multi-pass (random noise + zero fill) disk overwriting to destroy original sources upon successful encryption.
- **Traffic & Size Obfuscation**: Injects randomized binary padding (1–16 KB) to prevent statistical payload identification through traffic analysis.
- **Time-Lock / Self-Destruct**: Embeds encrypted expiration timestamps that invalidate decryption keys once elapsed.
- **Sandboxed Runtime Sessions**: Automatic ephemeral temporary folder lifecycle management with total wipeout on application exit.
- **Recursive Directory Packaging**: In-memory Deflate archiving engine allowing arbitrary nested directory encapsulation.

---

## Architecture & Cryptographic Workflow

```text
               [ Source File / Directory ]
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
      [ Deflate Archive ]         [ Raw Read Stream ]
              │                           │
              └─────────────┬─────────────┘
                            ▼
           [ Inject Dummy Padding & Metadata ]
                            │
                            ▼
              ┌───────────────────────────┐
              │ ML-KEM-768 Encapsulation  │ ◄─── (.stkeyp Public Key)
              └─────────────┬─────────────┘
                            │ (Shared Secret)
                            ▼
             ChaCha20-Poly1305 (256-bit AEAD)
                            │
                            ▼
                [ .stenc Secure Container ]
```

## File Format Specifications
### 1. Key Container (`.stkeyp`)

```text
+-------------------+-------------------+-------------------+-----------------------+
|  MAGIC: "STKEY"   |   SALT: 16 BYTES  |  NONCE: 12 BYTES  |  ENCRYPTED KEY JSON   |
|     (5 bytes)     |   (Argon2id KDF)  |    (ChaCha20)     |  (Public + PQC Seed)  |
+-------------------+-------------------+-------------------+-----------------------+
```

### 2. Encrypted Container (`.stenc`)

```text
+-----------------------------------------------------------+
| MAGIC IDENTIFIER: "STENC" (5 bytes)                       |
+-----------------------------------------------------------+
| PROTOCOL VERSION: u8 (1 byte)                             |
+-----------------------------------------------------------+
| PAYLOAD NONCE: 12 bytes                                   |
+-----------------------------------------------------------+
| METADATA NONCE: 12 bytes                                  |
+-----------------------------------------------------------+
| PQC CIPHERTEXT LENGTH: u32 (LE)                           |
+-----------------------------------------------------------+
| ML-KEM-768 CIPHERTEXT: 1088 bytes                         |
+-----------------------------------------------------------+
| ENCRYPTED METADATA LENGTH: u32 (LE)                       |
+-----------------------------------------------------------+
| ENCRYPTED METADATA: JSON (Filename, Ext, Expiry, Padding) |
+-----------------------------------------------------------+
| ENCRYPTED PAYLOAD + RANDOM PADDING NOISE                  |
+-----------------------------------------------------------+
| AUTHENTICATION TAG: 16 bytes (Poly1305 MAC)              |
+-----------------------------------------------------------+
```

## Tech Stack

- **Framework**: Tauri v2 (Rust + Native Webview)
- **Frontend**: React 18, TypeScript, Tailwind CSS, Radix UI Primitives, Lucide Icons
- **Post-Quantum Cryptography**: ml-kem (NIST FIPS-203 ML-KEM-768)
- **Symmetric Encryption**: chacha20poly1305
- **Key Derivation Function**: argon2 (Argon2id)
- **Compression**: zip (Deflate engine)

## Getting Started

### Prerequisites
Ensure you have the following installed on your host system:

- Node.js (v18 or newer)
- Rust & Cargo (v1.75 or newer)

### 1. Clone & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/stachenoisy/stenc_guard.git
cd stenc_guard

# Install frontend dependencies
npm install
```

### 2. Run in Development Mode

```bash
npm run tauri dev
```

### 3. Build for Production

```bash
npm run tauri build
```

The compiled release installers will be available in:

```text
src-tauri/target/release/bundle/
```

## Security Disclosure
StencGuard is designed around NIST Post-Quantum standards (ML-KEM-768). The internal application pepper masks runtime private keys against offline tampering; however, protection is bounded by endpoint security and runtime environment integrity.