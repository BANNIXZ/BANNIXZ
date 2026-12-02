use std::env;
use std::fs;
use std::path::PathBuf;

fn main() {
    println!("cargo:rerun-if-changed=../native/monitoring/CMakeLists.txt");
    println!("cargo:rerun-if-changed=../native/monitoring/src/monitoring.cpp");
    println!("cargo:rerun-if-changed=../native/monitoring/include/monitoring.h");
    println!("cargo:rerun-if-changed=../native/monitoring/python/nvidia_metrics.py");

    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR is not set"));
    let manifest_dir = PathBuf::from(
        env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR is not set")
    );

    // Always compile the native collector from current source files.
    let cmake_build_dir = out_dir.join("build");
    if cmake_build_dir.exists() {
        fs::remove_dir_all(&cmake_build_dir).unwrap_or_else(|error| {
            panic!(
                "Failed to remove stale CMake build directory {}: {}",
                cmake_build_dir.display(),
                error
            )
        });
    }

    let _cmake_install_dir = cmake::Config::new("../native/monitoring")
        .out_dir(&out_dir)
        .profile("Release")
        .define("XEON_BUILD_TESTS", "OFF")
        .build();

    let dll = out_dir.join("build").join("Release").join("xeon_monitoring.dll");
    if !dll.is_file() {
        panic!("Fresh monitoring DLL was not found: {}", dll.display());
    }

    // Development runtime: place the DLL beside xeon-hub.exe.
    // OUT_DIR = target/debug/build/<package>/<hash>/out.
    let target_profile_dir = out_dir
        .ancestors()
        .nth(4)
        .expect("Could not locate Cargo target profile directory");
    let runtime_dll = target_profile_dir.join("xeon_monitoring.dll");
    fs::copy(&dll, &runtime_dll).unwrap_or_else(|error| {
        panic!("Failed to copy monitoring DLL to {}: {}", runtime_dll.display(), error)
    });

    // Tauri bundle resource source. Keep this path in sync with tauri.conf.json.
    let bundle_dll = manifest_dir
        .join("../native/monitoring/build/bin/xeon_monitoring.dll");
    let bundle_dir = bundle_dll.parent().expect("Invalid bundle DLL path");
    fs::create_dir_all(bundle_dir).unwrap_or_else(|error| {
        panic!("Failed to create {}: {}", bundle_dir.display(), error)
    });
    fs::copy(&dll, &bundle_dll).unwrap_or_else(|error| {
        panic!("Failed to stage bundle DLL at {}: {}", bundle_dll.display(), error)
    });

    println!(
        "cargo:warning=XEON monitoring DLL built from {} and staged to {}",
        dll.display(),
        runtime_dll.display()
    );
    println!(
        "cargo:warning=XEON bundle resource staged to {}",
        bundle_dll.display()
    );

    tauri_build::build();
}
