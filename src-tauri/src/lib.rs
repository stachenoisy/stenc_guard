mod crypto;

use std::fs;
use tauri::WindowEvent;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            crypto::generate_keypair,
            crypto::encrypt_payload,
            crypto::decrypt_payload,
            crypto::open_in_file_manager
        ])
        .on_window_event(|_, event| {
            if let WindowEvent::Destroyed = event {
                // Application exit: Securely wipe runtime temp session folder
                let temp_dir = std::env::temp_dir().join("stenc_guard");
                if temp_dir.exists() {
                    let _ = fs::remove_dir_all(&temp_dir);
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running stenc_guard application");
}
