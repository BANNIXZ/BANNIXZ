use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet},
    fs,
    path::PathBuf,
    process::Command,
};
use std::os::windows::process::CommandExt;
use tauri::{AppHandle, Manager};

const PROCESSOR_SUBGROUP: &str = "54533251-82be-4824-96c1-47b60b740d00";
const MIN_PROCESSOR_STATE: &str = "893dee8e-2bef-41e0-89c6-b55d0929964c";
const MAX_PROCESSOR_STATE: &str = "bc5038f7-23e0-4960-96da-33abaf5935ec";
const BOOST_MODE: &str = "be337238-0d82-4146-a960-4f3749d470c7";
const ENERGY_PREFERENCE: &str = "36687f9e-e3a5-4dbf-b1dc-15eb381c6863";
const MIN_UNPARKED_CORES: &str = "0cc5b647-c1df-4637-891a-dec35c318583";
const SYSTEM_COOLING_POLICY: &str = "94d3a615-a899-4ac5-ae2b-e4d8f634367f";
const APP_DATA_FILE: &str = "windows-power-profiles.json";

#[derive(Clone, Copy)]
struct ProfileSpec {
    id: &'static str,
    name: &'static str,
    description: &'static str,
    ac_max: u32,
    dc_max: u32,
    ac_boost: u32,
    dc_boost: u32,
    ac_epp: u32,
    dc_epp: u32,
    ac_unparked_cores: u32,
    dc_unparked_cores: u32,
    ac_cooling: u32,
    dc_cooling: u32,
}

const PROFILE_SPECS: [ProfileSpec; 4] = [
    ProfileSpec {
        id: "eco",
        name: "XEON HUB — Eco",
        description: "Снижает потолок процессора и приоритет Turbo ради меньшего нагрева и расхода энергии.",
        ac_max: 85,
        dc_max: 75,
        ac_boost: 0,
        dc_boost: 0,
        ac_epp: 90,
        dc_epp: 100,
        ac_unparked_cores: 0,
        dc_unparked_cores: 0,
        ac_cooling: 0,
        dc_cooling: 0,
    },
    ProfileSpec {
        id: "balanced",
        name: "XEON HUB — Balanced",
        description: "Универсальный режим для повседневной работы и автоматического Turbo.",
        ac_max: 100,
        dc_max: 90,
        ac_boost: 1,
        dc_boost: 1,
        ac_epp: 50,
        dc_epp: 70,
        ac_unparked_cores: 10,
        dc_unparked_cores: 0,
        ac_cooling: 1,
        dc_cooling: 0,
    },
    ProfileSpec {
        id: "performance",
        name: "XEON HUB — Performance",
        description: "Быстрый отклик, полный потолок CPU и более активное управление ядрами.",
        ac_max: 100,
        dc_max: 95,
        ac_boost: 2,
        dc_boost: 1,
        ac_epp: 10,
        dc_epp: 40,
        ac_unparked_cores: 50,
        dc_unparked_cores: 25,
        ac_cooling: 1,
        dc_cooling: 1,
    },
    ProfileSpec {
        id: "maximum",
        name: "XEON HUB — Maximum",
        description: "Минимум энергосберегающих ограничений, агрессивный Turbo и отключение парковки ядер от сети.",
        ac_max: 100,
        dc_max: 95,
        ac_boost: 2,
        dc_boost: 1,
        ac_epp: 0,
        dc_epp: 25,
        ac_unparked_cores: 100,
        dc_unparked_cores: 50,
        ac_cooling: 1,
        dc_cooling: 1,
    },
];

#[derive(Debug, Clone, Serialize, Deserialize)]
struct StoredPowerProfiles {
    version: u32,
    original_scheme_guid: String,
    original_scheme_name: String,
    profiles: HashMap<String, String>,
}

#[derive(Clone, Serialize)]
pub struct PowerProfileInfo {
    id: String,
    name: String,
    description: String,
}

#[derive(Clone, Serialize)]
pub struct PowerProfileStatus {
    active_profile: Option<String>,
    active_scheme_name: String,
    original_plan_name: String,
    original_plan_available: bool,
    profiles: Vec<PowerProfileInfo>,
}

fn run_powercfg(args: &[&str]) -> Result<String, String> {
    let output = Command::new("powercfg.exe")
        .args(args)
        .creation_flags(0x08000000)
        .output()
        .map_err(|error| format!("Не удалось запустить powercfg.exe: {error}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
    let combined = if stdout.is_empty() { stderr } else { stdout };

    if !output.status.success() {
        let detail = if combined.is_empty() {
            "Windows не вернула подробности ошибки".to_string()
        } else {
            combined
        };
        return Err(format!("Команда powercfg завершилась с ошибкой: {detail}"));
    }

    Ok(combined)
}

fn is_guid(value: &str) -> bool {
    let parts: Vec<&str> = value.split('-').collect();
    parts.len() == 5
        && [8, 4, 4, 4, 12]
            .iter()
            .zip(parts.iter())
            .all(|(expected, part)| {
                part.len() == *expected && part.bytes().all(|byte| byte.is_ascii_hexdigit())
            })
}

fn find_guids(text: &str) -> Vec<String> {
    let mut found = Vec::new();
    for token in text.split(|character: char| {
        !(character.is_ascii_hexdigit() || character == '-')
    }) {
        let candidate = token.to_ascii_lowercase();
        if is_guid(&candidate) && !found.contains(&candidate) {
            found.push(candidate);
        }
    }
    found
}

fn active_scheme() -> Result<(String, String), String> {
    let output = run_powercfg(&["/getactivescheme"])?;
    let guid = find_guids(&output)
        .into_iter()
        .next()
        .ok_or_else(|| format!("Не удалось определить активную схему Windows: {output}"))?;

    let name = output
        .rfind('(')
        .and_then(|start| output[start + 1..].strip_suffix(')'))
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("Схема Windows")
        .to_string();

    Ok((guid, name))
}

fn installed_schemes() -> Result<HashSet<String>, String> {
    let output = run_powercfg(&["/list"])?;
    Ok(find_guids(&output).into_iter().collect())
}

fn config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let directory = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("Не удалось определить папку настроек XEON HUB: {error}"))?;
    fs::create_dir_all(&directory)
        .map_err(|error| format!("Не удалось создать папку настроек XEON HUB: {error}"))?;
    Ok(directory.join(APP_DATA_FILE))
}

fn read_store(path: &PathBuf) -> Result<Option<StoredPowerProfiles>, String> {
    if !path.exists() {
        return Ok(None);
    }

    let content = fs::read_to_string(path)
        .map_err(|error| format!("Не удалось прочитать сохранение схем питания: {error}"))?;
    let store = serde_json::from_str::<StoredPowerProfiles>(&content)
        .map_err(|error| format!("Файл схем питания повреждён: {error}"))?;

    if store.version != 1 || !is_guid(&store.original_scheme_guid) {
        return Err("Формат сохранения схем питания не поддерживается.".to_string());
    }

    Ok(Some(store))
}

fn write_store(path: &PathBuf, store: &StoredPowerProfiles) -> Result<(), String> {
    let content = serde_json::to_string_pretty(store)
        .map_err(|error| format!("Не удалось подготовить сохранение схем питания: {error}"))?;
    let temporary_path = path.with_extension("json.tmp");

    fs::write(&temporary_path, content)
        .map_err(|error| format!("Не удалось записать сохранение схем питания: {error}"))?;

    if path.exists() {
        fs::remove_file(path)
            .map_err(|error| format!("Не удалось обновить сохранение схем питания: {error}"))?;
    }

    fs::rename(&temporary_path, path)
        .map_err(|error| format!("Не удалось завершить сохранение схем питания: {error}"))
}

fn set_index(
    scheme: &str,
    source: &str,
    setting: &str,
    value: u32,
) -> Result<(), String> {
    let value_text = value.to_string();
    run_powercfg(&[
        source,
        scheme,
        PROCESSOR_SUBGROUP,
        setting,
        &value_text,
    ])?;
    Ok(())
}

fn set_optional_index(scheme: &str, source: &str, setting: &str, value: u32) {
    // These controls are hidden or hardware-dependent in Windows. A missing
    // setting must not prevent use of the core processor min/max controls.
    let _ = set_index(scheme, source, setting, value);
}

fn configure_profile(scheme: &str, spec: &ProfileSpec) -> Result<(), String> {
    run_powercfg(&[
        "/changename",
        scheme,
        spec.name,
        spec.description,
    ])?;

    for (source, maximum) in [
        ("/setacvalueindex", spec.ac_max),
        ("/setdcvalueindex", spec.dc_max),
    ] {
        set_index(scheme, source, MIN_PROCESSOR_STATE, 5)?;
        set_index(scheme, source, MAX_PROCESSOR_STATE, maximum)?;
    }

    set_optional_index(scheme, "/setacvalueindex", BOOST_MODE, spec.ac_boost);
    set_optional_index(scheme, "/setdcvalueindex", BOOST_MODE, spec.dc_boost);
    set_optional_index(scheme, "/setacvalueindex", ENERGY_PREFERENCE, spec.ac_epp);
    set_optional_index(scheme, "/setdcvalueindex", ENERGY_PREFERENCE, spec.dc_epp);
    set_optional_index(
        scheme,
        "/setacvalueindex",
        MIN_UNPARKED_CORES,
        spec.ac_unparked_cores,
    );
    set_optional_index(
        scheme,
        "/setdcvalueindex",
        MIN_UNPARKED_CORES,
        spec.dc_unparked_cores,
    );
    set_optional_index(scheme, "/setacvalueindex", SYSTEM_COOLING_POLICY, spec.ac_cooling);
    set_optional_index(scheme, "/setdcvalueindex", SYSTEM_COOLING_POLICY, spec.dc_cooling);

    Ok(())
}

fn duplicate_and_configure(source: &str, spec: &ProfileSpec) -> Result<String, String> {
    let output = run_powercfg(&["/duplicatescheme", source])?;
    let guid = find_guids(&output)
        .into_iter()
        .next()
        .ok_or_else(|| format!("Windows создала схему «{}», но не вернула её GUID.", spec.name))?;

    if let Err(error) = configure_profile(&guid, spec) {
        let _ = run_powercfg(&["/delete", &guid]);
        return Err(format!("Не удалось настроить профиль «{}»: {error}", spec.name));
    }

    Ok(guid)
}

fn ensure_original_store(app: &AppHandle) -> Result<StoredPowerProfiles, String> {
    let path = config_path(app)?;

    if let Some(store) = read_store(&path)? {
        return Ok(store);
    }

    // Merely opening Settings records the current plan; it does not create
    // extra Windows schemes or alter the active power plan.
    let (original_guid, original_name) = active_scheme()?;
    let store = StoredPowerProfiles {
        version: 1,
        original_scheme_guid: original_guid,
        original_scheme_name: original_name,
        profiles: HashMap::new(),
    };
    write_store(&path, &store)?;
    Ok(store)
}

fn ensure_profile_schemes(app: &AppHandle) -> Result<StoredPowerProfiles, String> {
    let path = config_path(app)?;
    let mut store = ensure_original_store(app)?;
    let installed = installed_schemes()?;
    let original_available = installed.contains(&store.original_scheme_guid);

    for spec in PROFILE_SPECS.iter() {
        let existing_guid = store.profiles.get(spec.id);
        let profile_is_installed = existing_guid
            .map(|guid| installed.contains(guid))
            .unwrap_or(false);

        if profile_is_installed {
            continue;
        }

        let source = if original_available {
            store.original_scheme_guid.as_str()
        } else {
            return Err(
                "Исходная схема питания Windows была удалена. Нельзя безопасно восстановить её автоматически."
                    .to_string(),
            );
        };

        let new_guid = duplicate_and_configure(source, spec)?;
        store.profiles.insert(spec.id.to_string(), new_guid);

        // Persist each created scheme immediately so interrupted setup can
        // resume without making duplicate orphaned Windows power plans.
        write_store(&path, &store)?;
    }

    Ok(store)
}

fn build_status(store: &StoredPowerProfiles) -> Result<PowerProfileStatus, String> {
    let (active_guid, active_name) = active_scheme()?;
    let installed = installed_schemes()?;
    let mut active_profile = None;

    for spec in PROFILE_SPECS.iter() {
        if store
            .profiles
            .get(spec.id)
            .map(|guid| guid.eq_ignore_ascii_case(&active_guid))
            .unwrap_or(false)
        {
            active_profile = Some(spec.id.to_string());
            break;
        }
    }

    if active_guid.eq_ignore_ascii_case(&store.original_scheme_guid) {
        active_profile = Some("original".to_string());
    }

    let profiles = PROFILE_SPECS
        .iter()
        .map(|spec| PowerProfileInfo {
            id: spec.id.to_string(),
            name: spec.name.to_string(),
            description: spec.description.to_string(),
        })
        .collect();

    Ok(PowerProfileStatus {
        active_profile,
        active_scheme_name: active_name,
        original_plan_name: store.original_scheme_name.clone(),
        original_plan_available: installed.contains(&store.original_scheme_guid),
        profiles,
    })
}

#[tauri::command]
pub fn get_windows_power_profile_status(
    app: AppHandle,
) -> Result<PowerProfileStatus, String> {
    let store = ensure_original_store(&app)?;
    build_status(&store)
}

#[tauri::command]
pub fn apply_windows_power_profile(
    app: AppHandle,
    profile_id: String,
) -> Result<PowerProfileStatus, String> {
    let store = ensure_profile_schemes(&app)?;
    let guid = store
        .profiles
        .get(&profile_id)
        .ok_or_else(|| "Неизвестный профиль производительности.".to_string())?;

    run_powercfg(&["/setactive", guid])?;
    build_status(&store)
}

#[tauri::command]
pub fn restore_original_windows_power_profile(
    app: AppHandle,
) -> Result<PowerProfileStatus, String> {
    let store = ensure_original_store(&app)?;
    let installed = installed_schemes()?;

    if !installed.contains(&store.original_scheme_guid) {
        return Err(
            "Исходная схема питания больше не найдена в Windows. Она не была удалена XEON HUB."
                .to_string(),
        );
    }

    run_powercfg(&["/setactive", &store.original_scheme_guid])?;
    build_status(&store)
}
