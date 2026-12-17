#[derive(Copy, Clone, Debug, PartialEq, Eq)]
#[repr(usize)]
pub enum StorageCategory {
    PackageCaches = 0,
    CodeProjects = 1,
    DevTools = 2,
    AiModels = 3,
    MobileSdks = 4,
    DocumentsMedia = 5,
    SystemApps = 6,
}

impl StorageCategory {
    pub const ALL: [StorageCategory; 7] = [
        StorageCategory::PackageCaches,
        StorageCategory::CodeProjects,
        StorageCategory::DevTools,
        StorageCategory::AiModels,
        StorageCategory::MobileSdks,
        StorageCategory::DocumentsMedia,
        StorageCategory::SystemApps,
    ];

    pub fn as_str(self) -> &'static str {
        match self {
            StorageCategory::PackageCaches => "package_caches",
            StorageCategory::CodeProjects => "code_projects",
            StorageCategory::DevTools => "dev_tools",
            StorageCategory::AiModels => "ai_models",
            StorageCategory::MobileSdks => "mobile_sdks",
            StorageCategory::DocumentsMedia => "documents_media",
            StorageCategory::SystemApps => "system_apps",
        }
    }
}

#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub enum SafetyLevel {
    Safe,
    Review,
}

impl SafetyLevel {
    pub fn as_str(self) -> &'static str {
        match self {
            SafetyLevel::Safe => "safe",
            SafetyLevel::Review => "review",
        }
    }
}

#[derive(Clone, Debug)]
pub struct Recommendation {
    pub id: String,
    pub rule_id: &'static str,
    pub title: String,
    pub path: String,
    pub category: StorageCategory,
    pub safety_level: SafetyLevel,
    pub size: u64,
    pub reason: String,
    pub description: &'static str,
    pub cleanup_impact: &'static str,
    pub cleanup_method: &'static str,
    pub native_command: Option<&'static str>,
    pub last_modified: Option<u64>,
    pub shared_warning: Option<&'static str>,
}

pub fn normalize_slashes(path: &str) -> String {
    let replaced = path.replace('\\', "/");
    let trimmed = replaced.trim_end_matches('/');
    if trimmed.is_empty() && replaced.starts_with('/') {
        "/".to_string()
    } else {
        trimmed.to_string()
    }
}

pub fn relative_to_home<'a>(norm_path: &'a str, norm_home: &str) -> &'a str {
    if !norm_home.is_empty() && norm_path.starts_with(norm_home) {
        let rest = &norm_path[norm_home.len()..];
        if let Some(stripped) = rest.strip_prefix('/') {
            return stripped;
        }
    }
    norm_path
}

pub fn is_terminal_cache_dir(norm_path: &str, name: &str) -> bool {
    matches!(name, "node_modules" | ".next" | ".turbo")
        || norm_path.ends_with("/.bun/install/cache")
        || norm_path.ends_with("/.npm")
        || norm_path.ends_with("/.cache/uv")
        || norm_path.ends_with("/.cache/pip")
        || norm_path.ends_with("/.gradle/caches")
        || norm_path.ends_with("/.cargo/registry/cache")
        || norm_path.ends_with("/.pnpm-store")
}

pub fn classify_path(
    norm_path: &str,
    name: &str,
    norm_home: &str,
    is_directory: bool,
) -> StorageCategory {
    let rel = relative_to_home(norm_path, norm_home);
    let lower_rel = rel.to_ascii_lowercase();
    let lower_name = name.to_ascii_lowercase();

    if lower_rel.contains(".ollama")
        || lower_rel.contains("huggingface")
        || lower_rel.contains(".cache/torch")
        || lower_rel.contains("lm-studio")
        || lower_name.ends_with(".gguf")
        || lower_name.ends_with(".safetensors")
    {
        return StorageCategory::AiModels;
    }

    if lower_rel.contains("android/sdk")
        || lower_rel.contains(".android")
        || lower_rel.contains("xcode/deriveddata")
        || lower_rel.contains("coresimulator")
        || lower_rel.contains("cocoapods")
    {
        return StorageCategory::MobileSdks;
    }

    if lower_rel.starts_with(".cache/")
        || lower_rel == ".cache"
        || lower_rel.starts_with(".npm")
        || lower_rel.starts_with(".pnpm-store")
        || lower_rel.contains(".bun/install/cache")
        || lower_rel.contains(".gradle/caches")
        || lower_rel.contains(".cargo/registry")
        || lower_rel.contains("library/caches")
        || lower_rel.contains("appdata/local/npm-cache")
        || lower_rel.contains("appdata/local/pip/cache")
    {
        return StorageCategory::PackageCaches;
    }

    if lower_rel.starts_with(".bun")
        || lower_rel.starts_with(".cargo")
        || lower_rel.starts_with(".rustup")
        || lower_rel.starts_with(".nvm")
        || lower_rel.starts_with(".pyenv")
        || lower_rel.starts_with(".vscode")
        || lower_rel.starts_with(".cursor")
        || lower_rel.starts_with(".gemini")
        || lower_rel.starts_with(".docker")
        || lower_rel.starts_with(".gradle")
        || lower_rel.starts_with(".m2")
        || lower_name == ".venv"
        || lower_name == "venv"
    {
        return StorageCategory::DevTools;
    }

    if lower_rel.starts_with("documents")
        || lower_rel.starts_with("downloads")
        || lower_rel.starts_with("pictures")
        || lower_rel.starts_with("videos")
        || lower_rel.starts_with("music")
        || lower_rel.starts_with("desktop")
    {
        return StorageCategory::DocumentsMedia;
    }

    if lower_rel.starts_with("personal")
        || lower_rel.starts_with("projects")
        || lower_rel.starts_with("workspace")
        || lower_rel.starts_with("repos")
        || lower_rel.starts_with("src")
        || lower_rel.starts_with("dev")
        || lower_rel.starts_with("code")
        || lower_name == "node_modules"
        || lower_name == ".next"
        || lower_name == ".turbo"
        || lower_name == ".git"
    {
        return StorageCategory::CodeProjects;
    }

    if !is_directory {
        if let Some(dot) = lower_name.rfind('.') {
            let ext = &lower_name[dot..];
            if is_media_doc_ext(ext) {
                return StorageCategory::DocumentsMedia;
            }
            if is_code_ext(ext) {
                return StorageCategory::CodeProjects;
            }
        }
    }

    StorageCategory::SystemApps
}

fn is_media_doc_ext(ext: &str) -> bool {
    matches!(
        ext,
        ".pdf"
            | ".doc"
            | ".docx"
            | ".xls"
            | ".xlsx"
            | ".ppt"
            | ".pptx"
            | ".txt"
            | ".md"
            | ".csv"
            | ".jpg"
            | ".jpeg"
            | ".png"
            | ".gif"
            | ".webp"
            | ".svg"
            | ".mp4"
            | ".mov"
            | ".mkv"
            | ".mp3"
            | ".wav"
            | ".zip"
            | ".tar"
            | ".gz"
    )
}

fn is_code_ext(ext: &str) -> bool {
    matches!(
        ext,
        ".ts"
            | ".tsx"
            | ".js"
            | ".jsx"
            | ".py"
            | ".rs"
            | ".go"
            | ".java"
            | ".kt"
            | ".c"
            | ".cpp"
            | ".h"
            | ".cs"
            | ".rb"
            | ".php"
            | ".json"
            | ".yaml"
            | ".yml"
            | ".toml"
    )
}

fn project_name(norm_path: &str) -> &str {
    let mut parts = norm_path.split('/').filter(|p| !p.is_empty()).rev();
    let last = parts.next();
    let parent = parts.next();
    parent.or(last).unwrap_or("project")
}

fn base64url_prefix16(input: &str) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let bytes = input.as_bytes();
    let mut out = String::with_capacity(20);
    let mut i = 0;
    while i < bytes.len() && out.len() < 16 {
        let b0 = bytes[i];
        let b1 = if i + 1 < bytes.len() { bytes[i + 1] } else { 0 };
        let b2 = if i + 2 < bytes.len() { bytes[i + 2] } else { 0 };

        out.push(TABLE[(b0 >> 2) as usize] as char);
        if out.len() >= 16 {
            break;
        }
        out.push(TABLE[(((b0 & 0x03) << 4) | (b1 >> 4)) as usize] as char);
        if out.len() >= 16 || i + 1 >= bytes.len() {
            break;
        }
        out.push(TABLE[(((b1 & 0x0f) << 2) | (b2 >> 6)) as usize] as char);
        if out.len() >= 16 || i + 2 >= bytes.len() {
            break;
        }
        out.push(TABLE[(b2 & 0x3f) as usize] as char);
        i += 3;
    }
    out
}

fn make_rec(
    rule_id: &'static str,
    title: String,
    full_path: &str,
    norm_path: &str,
    category: StorageCategory,
    safety_level: SafetyLevel,
    size: u64,
    reason: String,
    description: &'static str,
    cleanup_impact: &'static str,
    native_command: Option<&'static str>,
    last_modified: Option<u64>,
    shared_warning: Option<&'static str>,
) -> Recommendation {
    let id = format!("rec_{}_{}", rule_id, base64url_prefix16(norm_path));
    Recommendation {
        id,
        rule_id,
        title,
        path: full_path.to_string(),
        category,
        safety_level,
        size,
        reason,
        description,
        cleanup_impact,
        cleanup_method: "remove_dir",
        native_command,
        last_modified,
        shared_warning,
    }
}

pub fn match_recommendation(
    full_path: &str,
    norm_path: &str,
    name: &str,
    size: u64,
    norm_home: &str,
    norm_workspace: &str,
    last_modified: Option<u64>,
) -> Option<Recommendation> {
    if size == 0 {
        return None;
    }
    let rel = relative_to_home(norm_path, norm_home);

    if rel == ".npm" || rel == "AppData/Local/npm-cache" || norm_path.ends_with("/.npm/_cacache") {
        return Some(make_rec(
            "npm-cache",
            "npm package cache".into(),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Safe,
            size,
            "Cached tarballs and registry metadata from past npm installs.".into(),
            "Global npm download cache (~/.npm).",
            "Safe to delete. npm downloads packages again when needed.",
            Some("npm cache clean --force"),
            last_modified,
            None,
        ));
    }

    if rel == ".bun/install/cache" || norm_path.ends_with("/.bun/install/cache") {
        return Some(make_rec(
            "bun-install-cache",
            "Bun package cache".into(),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Safe,
            size,
            "Unpacked packages cached by Bun to speed up installs.".into(),
            "Global Bun package cache (~/.bun/install/cache).",
            "Safe to delete. Bun re-downloads packages on the next install.",
            Some("bun pm cache rm"),
            last_modified,
            Some("Shared across Bun projects; hard-linked files already in node_modules stay intact."),
        ));
    }

    if rel == ".cache/uv"
        || rel == "Library/Caches/uv"
        || rel == "AppData/Local/uv/cache"
        || norm_path.ends_with("/.cache/uv")
    {
        return Some(make_rec(
            "uv-cache",
            "uv Python cache".into(),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Safe,
            size,
            "Cached Python wheels, source archives, and HTTP metadata from uv.".into(),
            "uv package and wheel cache (~/.cache/uv).",
            "Safe to delete. uv fetches wheels again when creating environments.",
            Some("uv cache clean"),
            last_modified,
            None,
        ));
    }

    if rel == ".cache/pip"
        || rel == "Library/Caches/pip"
        || rel == "AppData/Local/pip/Cache"
        || norm_path.ends_with("/.cache/pip")
    {
        return Some(make_rec(
            "pip-cache",
            "pip wheel cache".into(),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Safe,
            size,
            "Downloaded wheels and HTTP responses cached by pip.".into(),
            "Python pip download cache (~/.cache/pip).",
            "Safe to delete. Existing Python environments are unaffected.",
            Some("pip cache purge"),
            last_modified,
            None,
        ));
    }

    if rel == ".gradle/caches" || norm_path.ends_with("/.gradle/caches") {
        return Some(make_rec(
            "gradle-cache",
            "Gradle build cache".into(),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Safe,
            size,
            "Downloaded Maven/Gradle jars, transforms, and build caches.".into(),
            "Global Gradle dependency cache (~/.gradle/caches).",
            "Safe to delete when Gradle is idle. The next build re-downloads dependencies.",
            None,
            last_modified,
            None,
        ));
    }

    if rel == ".cargo/registry/cache" || norm_path.ends_with("/.cargo/registry/cache") {
        return Some(make_rec(
            "cargo-registry-cache",
            "Cargo crate cache".into(),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Safe,
            size,
            "Compressed .crate archives downloaded from crates.io.".into(),
            "Rust Cargo registry archive cache (~/.cargo/registry/cache).",
            "Safe to delete. Installed Rust toolchains and binaries stay untouched.",
            None,
            last_modified,
            None,
        ));
    }

    if rel == ".cache/puppeteer"
        || norm_path.ends_with("/.cache/puppeteer")
        || rel == ".cache/ms-playwright"
    {
        return Some(make_rec(
            "puppeteer-cache",
            "Headless browser cache".into(),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Safe,
            size,
            "Headless browser binaries downloaded by Puppeteer or Playwright.".into(),
            "Browser automation binary cache (Puppeteer / Playwright).",
            "Safe to delete if you are not running browser tests; reinstall with the tool CLI.",
            None,
            last_modified,
            None,
        ));
    }

    if rel == ".cache/typescript"
        || rel == "Library/Caches/typescript"
        || norm_path.ends_with("/.cache/typescript")
    {
        return Some(make_rec(
            "typescript-cache",
            "TypeScript cache".into(),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Safe,
            size,
            "Automatic type acquisition and language server caches from TypeScript.".into(),
            "TypeScript language server cache (~/.cache/typescript).",
            "Safe to delete. Editors regenerate these typings automatically.",
            None,
            last_modified,
            None,
        ));
    }

    if matches!(
        rel,
        ".cache/tree-sitter"
            | ".cache/oh-my-posh"
            | ".cache/cloud-code"
            | ".cache/copilot"
            | ".cache/yarn"
            | ".cache/go-build"
            | ".cache/eslint"
    ) {
        return Some(make_rec(
            "devtools-misc-cache",
            format!("Tool cache ({name})"),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Safe,
            size,
            format!("Temporary tool cache stored in ~/.cache/{name}."),
            "Developer tool cache under ~/.cache.",
            "Safe to delete. Recreated automatically the next time the tool runs.",
            None,
            last_modified,
            None,
        ));
    }

    if name == ".next" && !norm_path.contains("/node_modules/") {
        let proj = project_name(norm_path);
        return Some(make_rec(
            "nextjs-build",
            format!("Next.js build ({proj})"),
            full_path,
            norm_path,
            StorageCategory::CodeProjects,
            SafetyLevel::Safe,
            size,
            "Compiled Next.js bundles and build cache.".into(),
            "Project .next build folder.",
            "Safe to delete. Recreated on the next `next dev` or `next build`.",
            None,
            last_modified,
            None,
        ));
    }

    if name == ".turbo" && !norm_path.contains("/node_modules/") {
        let proj = project_name(norm_path);
        return Some(make_rec(
            "turbo-build",
            format!("Turborepo cache ({proj})"),
            full_path,
            norm_path,
            StorageCategory::CodeProjects,
            SafetyLevel::Safe,
            size,
            "Local Turborepo task logs and cached outputs.".into(),
            "Project .turbo cache folder.",
            "Safe to delete. Only slows down the next local build replay.",
            None,
            last_modified,
            None,
        ));
    }

    if (name == "dist" || name == "build")
        && !norm_path.contains("/node_modules/")
        && !norm_path.contains("/.bun/")
        && !norm_path.contains("/.cache/")
        && size >= 16 * 1024
    {
        let proj = project_name(norm_path);
        return Some(make_rec(
            "project-dist-build",
            format!("Build output: {name}/ ({proj})"),
            full_path,
            norm_path,
            StorageCategory::CodeProjects,
            SafetyLevel::Safe,
            size,
            format!("Compiled output directory ({name}/) inside {proj}."),
            "Compiled build output folder.",
            "Safe to delete if the project can be rebuilt from source.",
            None,
            last_modified,
            None,
        ));
    }

    if rel == ".pnpm-store"
        || rel == ".local/share/pnpm/store"
        || norm_path.ends_with("/.pnpm-store")
    {
        return Some(make_rec(
            "pnpm-store",
            "pnpm package store".into(),
            full_path,
            norm_path,
            StorageCategory::PackageCaches,
            SafetyLevel::Review,
            size,
            "Content-addressable store hard-linked into pnpm node_modules folders.".into(),
            "Global pnpm store (~/.pnpm-store).",
            "Prefer `pnpm store prune` to remove only unreferenced packages.",
            Some("pnpm store prune"),
            last_modified,
            Some("Shared across all pnpm projects on this machine."),
        ));
    }

    if name == "node_modules" {
        let nm_count = norm_path.split('/').filter(|p| *p == "node_modules").count();
        if nm_count == 1 {
            let proj = project_name(norm_path);
            let is_active = !norm_workspace.is_empty() && norm_path.starts_with(norm_workspace);
            let reason = if is_active {
                "Dependencies for the active workspace project. Check before removing.".into()
            } else {
                format!("Installed JavaScript dependencies in {proj}.")
            };
            return Some(make_rec(
                "node-modules",
                format!("node_modules ({proj})"),
                full_path,
                norm_path,
                StorageCategory::CodeProjects,
                SafetyLevel::Review,
                size,
                reason,
                "Project dependencies (node_modules).",
                "Run `bun install` or `npm install` in the project to restore.",
                None,
                last_modified,
                None,
            ));
        }
    }

    if name == "target" && !norm_path.contains("/node_modules/") && size >= 5 * 1024 * 1024 {
        let proj = project_name(norm_path);
        return Some(make_rec(
            "rust-target",
            format!("Cargo target ({proj})"),
            full_path,
            norm_path,
            StorageCategory::CodeProjects,
            SafetyLevel::Review,
            size,
            "Incremental Rust or Java build artifacts and debug binaries.".into(),
            "Project target/ build folder.",
            "Safe when no build is running. Next `cargo build` will recompile crates.",
            Some("cargo clean"),
            last_modified,
            None,
        ));
    }

    if rel == ".ollama/models" || norm_path.ends_with("/.ollama/models") {
        return Some(make_rec(
            "ollama-models",
            "Ollama model weights".into(),
            full_path,
            norm_path,
            StorageCategory::AiModels,
            SafetyLevel::Review,
            size,
            "Local quantized GGUF model files and manifests for Ollama.".into(),
            "Local Ollama model storage (~/.ollama/models).",
            "Deletes downloaded models; restoring requires running `ollama pull` again.",
            None,
            last_modified,
            None,
        ));
    }

    if rel == ".cache/huggingface"
        || rel == ".cache/torch"
        || norm_path.ends_with("/.cache/huggingface")
        || norm_path.ends_with("/.cache/torch")
    {
        return Some(make_rec(
            "huggingface-cache",
            "Hugging Face / PyTorch cache".into(),
            full_path,
            norm_path,
            StorageCategory::AiModels,
            SafetyLevel::Review,
            size,
            "Downloaded model weights, checkpoints, and datasets.".into(),
            "Local AI/ML model cache (~/.cache/huggingface or ~/.cache/torch).",
            "Scripts using these models will need to re-download the weights.",
            None,
            last_modified,
            None,
        ));
    }

    if rel == "Android/Sdk"
        || rel == "Library/Android/sdk"
        || rel == "AppData/Local/Android/Sdk"
        || rel == ".android/avd"
        || norm_path.ends_with("/Android/Sdk")
        || norm_path.ends_with("/.android/avd")
    {
        let title = if name == "avd" {
            "Android emulator images"
        } else {
            "Android SDK"
        };
        return Some(make_rec(
            "android-sdk-emulators",
            title.into(),
            full_path,
            norm_path,
            StorageCategory::MobileSdks,
            SafetyLevel::Review,
            size,
            "Android platform SDKs, NDK toolchains, and emulator disk images.".into(),
            "Android SDK and emulator storage.",
            "Check Android Studio SDK/AVD Manager first; removing AVDs erases emulator state.",
            None,
            last_modified,
            None,
        ));
    }

    if rel == "Library/Developer/Xcode/DerivedData"
        || rel == "Library/Developer/CoreSimulator/Devices"
        || norm_path.ends_with("/Xcode/DerivedData")
    {
        return Some(make_rec(
            "xcode-derived-data",
            "Xcode DerivedData & simulators".into(),
            full_path,
            norm_path,
            StorageCategory::MobileSdks,
            SafetyLevel::Review,
            size,
            "Xcode build indexes, symbols, and simulator runtime containers.".into(),
            "Xcode DerivedData and simulator devices.",
            "DerivedData rebuilds on the next compile; deleting simulators resets device state.",
            None,
            last_modified,
            None,
        ));
    }

    if (name == ".venv" || name == "venv")
        && !norm_path.contains("/node_modules/")
        && size >= 5 * 1024 * 1024
    {
        let proj = project_name(norm_path);
        return Some(make_rec(
            "python-virtualenv",
            format!("Python {name} ({proj})"),
            full_path,
            norm_path,
            StorageCategory::DevTools,
            SafetyLevel::Review,
            size,
            "Project Python virtual environment and installed packages.".into(),
            "Python virtual environment (.venv / venv).",
            "Recreate with `uv sync` or `pip install -r requirements.txt`.",
            None,
            last_modified,
            None,
        ));
    }

    if name == "worktrees" && norm_path.ends_with("/.git/worktrees") {
        let proj = project_name(norm_path);
        return Some(make_rec(
            "git-worktrees",
            format!("Git worktrees ({proj})"),
            full_path,
            norm_path,
            StorageCategory::CodeProjects,
            SafetyLevel::Review,
            size,
            "Linked git worktree metadata from parallel branches.".into(),
            "Git worktree metadata (.git/worktrees).",
            "Make sure linked worktrees have no uncommitted changes before running `git worktree prune`.",
            Some("git worktree prune"),
            last_modified,
            None,
        ));
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_common_developer_paths() {
        assert_eq!(
            classify_path("/home/u/.cache/uv", "uv", "/home/u", true),
            StorageCategory::PackageCaches
        );
        assert_eq!(
            classify_path("/home/u/.ollama/models", "models", "/home/u", true),
            StorageCategory::AiModels
        );
        assert_eq!(
            classify_path("/home/u/projects/app/node_modules", "node_modules", "/home/u", true),
            StorageCategory::CodeProjects
        );
    }

    #[test]
    fn matches_top_level_node_modules_only() {
        let top = match_recommendation(
            "/home/u/app/node_modules",
            "/home/u/app/node_modules",
            "node_modules",
            1024,
            "/home/u",
            "/home/u/other",
            None,
        );
        assert!(top.is_some());
        assert_eq!(top.unwrap().title, "node_modules (app)");

        let nested = match_recommendation(
            "/home/u/app/node_modules/foo/node_modules",
            "/home/u/app/node_modules/foo/node_modules",
            "node_modules",
            1024,
            "/home/u",
            "/home/u/other",
            None,
        );
        assert!(nested.is_none());
    }
}
