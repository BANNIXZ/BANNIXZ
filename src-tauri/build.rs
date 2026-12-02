use std::env;
use std::fs;
use std::path::PathBuf;

fn main() {
    println!("cargo:rerun-if-changed=../native/monitoring/CMakeLists.txt");
    println!("cargo:rerun-if-changed=../native/monitoring/src/monitoring.cpp");
    println!("cargo:rerun-if-changed=../native/monitoring/include/monitoring.h");
    println!("cargo:rerun-if-changed=../native/monitoring/python/nvidia_metrics.py");

    let out_dir = PathBuf::from(
        env::var("OUT_DIR").expect("OUT_DIR is not set")
    );

    // Не используем старые объектные файлы или DLL из предыдущей
    // конфигурации CMake. Каждый запуск build.rs собирает мониторинг
    // из актуальных исходников.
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

    let dst = cmake::Config::new("../native/monitoring")
        .out_dir(&out_dir)
        .profile("Release")
        .define("XEON_BUILD_TESTS", "OFF")
        .build();

    println!(
        "cargo:rustc-link-search=native={}",
        dst.join("lib").display()
    );
    println!("cargo:rustc-link-lib=dylib=xeon_monitoring");

    // Копируем DLL непосредственно из каталога сборки CMake.
    // Каталог install (OUT_DIR/bin) может содержать устаревшую копию.
    let dll = out_dir.join("build").join("Release").join("xeon_monitoring.dll");
    if !dll.exists() {
        panic!("Monitoring DLL was not found: {}", dll.display());
    }

    // OUT_DIR = target/debug/build/<package>/<hash>/out.
    // Четыре родителя вверх дают target/debug — папку исполняемого файла Tauri.
    let target_profile_dir = out_dir
        .ancestors()
        .nth(4)
        .expect("Could not locate Cargo target profile directory");
    let destination = target_profile_dir.join("xeon_monitoring.dll");

    fs::copy(&dll, &destination).unwrap_or_else(|error| {
        panic!(
            "Failed to copy monitoring DLL to {}: {}",
            destination.display(),
            error
        )
    });

    println!(
        "cargo:warning=XEON monitoring DLL copied from {} to {}",
        dll.display(),
        destination.display()
    );

    tauri_build::build();
}
