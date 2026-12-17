mod json;
mod rules;
mod scanner;

use std::env;
use std::io::{self, Write};
use std::path::PathBuf;
use std::process;

fn main() {
    let mut root: Option<PathBuf> = None;
    let mut home: Option<String> = None;
    let mut workspace: Option<String> = None;

    let mut args = env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--root" => root = args.next().map(PathBuf::from),
            "--home" => home = args.next(),
            "--workspace" => workspace = args.next(),
            _ => {}
        }
    }

    let Some(root_path) = root else {
        eprintln!("Usage: djanitor-scanner --root <path> [--home <path>] [--workspace <path>]");
        process::exit(2);
    };

    if !root_path.exists() {
        println!(
            "{}",
            scanner::write_error_line(&format!("Path does not exist: {}", root_path.display()))
        );
        process::exit(1);
    }

    let home_dir = home.unwrap_or_else(|| root_path.to_string_lossy().into_owned());
    let workspace_dir = workspace.unwrap_or_default();

    let output = scanner::scan_directory(&root_path, &home_dir, &workspace_dir, |counters| {
        let line = scanner::serialize_progress_line(counters);
        let mut stdout = io::stdout().lock();
        let _ = writeln!(stdout, "{line}");
        let _ = stdout.flush();
    });

    let result_line = scanner::serialize_result_line(&output);
    let mut stdout = io::stdout().lock();
    let _ = writeln!(stdout, "{result_line}");
    let _ = stdout.flush();
}
