
use std::env;
use std::fs;
use std::path::PathBuf;

fn main() {
    println!("cargo:rerun-if-changed=../native/monitoring/CMakeLists.txt");
    println!("cargo:rerun-if-changed=../native/monitoring/src/monitoring.cpp");
    println!("cargo:rerun-if-changed=../native/monitoring/include/monitoring.h");
    println!("cargo:rerun-if-changed=../native/monitoring/python/nvidia_metrics.py");

    let dst = cmake::Config::new("../native/monitoring")
        .profile("Release")
        .define("XEON_BUILD_TESTS", "OFF")
        .build();

    println!(
        "cargo:rustc-link-search=native={}",
        dst.join("lib").display()
    );

    println!("cargo:rustc-link-lib=dylib=xeon_monitoring");

    let dll = dst.join("bin").join("xeon_monitoring.dll");

    if !dll.exists() {
        panic!(
            "Monitoring DLL was not found: {}",
            dll.display()
        );
    }

    let out_dir = PathBuf::from(
        env::var("OUT_DIR").expect("OUT_DIR is not set")
    );

    // OUT_DIR = target/debug/build/<package>/out
    // Нужно подняться до target/debug.
    let target_profile_dir = out_dir
        .ancestors()
        .nth(4)
        .expect("Could not locate Cargo target profile directory");

    let destination = target_profile_dir.join("xeon_monitoring.dll");

    fs::copy(&dll, &destination)
        .unwrap_or_else(|error| {
            panic!(
                "Failed to copy monitoring DLL to {}: {}",
                destination.display(),
                error
            )
        });

    println!(
        "cargo:warning=XEON monitoring DLL copied to {}",
        destination.display()
    );

    tauri_build::build();
}

// Force rebuild: refresh monitoring DLL copy
