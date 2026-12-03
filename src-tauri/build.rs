use std::env;
use std::fs;
use std::path::PathBuf;

fn main() {
    println!("cargo:rerun-if-changed=../native/monitoring/CMakeLists.txt");
    println!("cargo:rerun-if-changed=../native/monitoring/src/monitoring.cpp");
    println!("cargo:rerun-if-changed=../native/monitoring/include/monitoring.h");
    println!("cargo:rerun-if-changed=../native/monitoring/python/nvidia_metrics.py");
    println!("cargo:rerun-if-changed=../native/monitoring/hardware-sensors/HardwareSensors.csproj");
    println!("cargo:rerun-if-changed=../native/monitoring/hardware-sensors/Program.cs");
    println!("cargo:rerun-if-changed=../native/monitoring/hardware-sensors/PawnIoMemoryThermal.cs");
    println!("cargo:rerun-if-changed=../native/monitoring/pawnio/SmbusI801.bin");
    println!("cargo:rerun-if-changed=../native/monitoring/pawnio/COPYING");
    println!("cargo:rerun-if-changed=../native/monitoring/pawnio/UPSTREAM.md");
    println!("cargo:rerun-if-changed=../native/monitoring/hardware-sensors/README.txt");
    println!("cargo:rerun-if-changed=../native/monitoring/hardware-sensors/THIRD-PARTY-LICENSE-LibreHardwareMonitor.txt");
    println!("cargo:rerun-if-changed=../native/monitoring/hardware-sensors/THIRD-PARTY-NOTICES.txt");
    println!("cargo:rerun-if-env-changed=PATH");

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

    // Build the local hardware temperature reader when the .NET 8 SDK is available.
    // The main application remains buildable without the SDK; temperatures stay unavailable
    // until this helper has been published.
    let helper_project = manifest_dir.join("../native/monitoring/hardware-sensors/HardwareSensors.csproj");
    let helper_out = out_dir.join("hardware-sensors");
    fs::create_dir_all(&helper_out).expect("Failed to create hardware helper output directory");

    match std::process::Command::new("dotnet")
        .arg("publish")
        .arg(&helper_project)
        .args(["-c", "Release", "-r", "win-x64", "--self-contained", "true"])
        .args(["-p:PublishSingleFile=true", "-p:IncludeNativeLibrariesForSelfExtract=true"])
        .arg("-o")
        .arg(&helper_out)
        .status()
    {
        Ok(status) if status.success() => {
            let helper_exe = helper_out.join("HardwareSensors.exe");
            if !helper_exe.is_file() {
                panic!("Hardware sensor helper publish succeeded but HardwareSensors.exe is missing");
            }

            let runtime_helper = target_profile_dir.join("hardware_sensors.exe");
            fs::copy(&helper_exe, &runtime_helper).unwrap_or_else(|error| {
                panic!("Failed to stage hardware helper beside the app: {}", error)
            });

            let bundle_helper = manifest_dir
                .join("../native/monitoring/build/bin/hardware_sensors.exe");
            fs::copy(&helper_exe, &bundle_helper).unwrap_or_else(|error| {
                panic!("Failed to stage hardware helper for the installer: {}", error)
            });

            let helper_license_dir = manifest_dir.join("../native/monitoring/hardware-sensors");
            for name in [
                "THIRD-PARTY-LICENSE-LibreHardwareMonitor.txt",
                "THIRD-PARTY-NOTICES.txt",
                "README.txt",
            ] {
                let source = helper_license_dir.join(name);
                let destination = bundle_helper.parent().unwrap().join(name);
                fs::copy(&source, &destination).unwrap_or_else(|error| {
                    panic!("Failed to stage third-party notice {}: {}", name, error)
                });
            }

            let pawnio_notice_dir = manifest_dir.join("../native/monitoring/pawnio");
            for name in ["COPYING", "UPSTREAM.md"] {
                let source = pawnio_notice_dir.join(name);
                let destination = bundle_helper.parent().unwrap().join(name);
                fs::copy(&source, &destination).unwrap_or_else(|error| {
                    panic!("Failed to stage PawnIO notice {}: {}", name, error)
                });
            }

            println!("cargo:warning=XEON hardware sensor helper built and staged");
        }
        Ok(status) => {
            panic!("dotnet publish for XEON hardware sensors failed with status {}", status);
        }
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            println!("cargo:warning=.NET 8 SDK not found; CPU/RAM temperature helper was skipped");
        }
        Err(error) => {
            panic!("Failed to launch dotnet for XEON hardware sensors: {}", error);
        }
    }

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
