use std::collections::{HashMap, HashSet, VecDeque};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Condvar, Mutex};
use std::time::{Duration, Instant, UNIX_EPOCH};

#[cfg(unix)]
use std::os::unix::fs::MetadataExt;

use crate::json::{push_escaped, push_kv_bool, push_kv_str, push_kv_u64};
use crate::rules::{
    classify_path, is_terminal_cache_dir, match_recommendation, normalize_slashes, Recommendation,
    SafetyLevel, StorageCategory,
};

const MAX_SERIALIZED_DEPTH: usize = 5;
const MAX_CHILDREN_PER_NODE: usize = 45;
const INODE_SHARDS: usize = 64;
const MAX_INODES_PER_SHARD: usize = 4096;

fn is_excluded_system_path(p: &str) -> bool {
    matches!(
        p,
        "/proc"
            | "/sys"
            | "/dev"
            | "/run"
            | "/snap"
            | "/var/lib/docker"
            | "/System/Volumes/VM"
            | "/System/Volumes/Preboot"
            | "C:\\Windows\\WinSxS"
            | "C:\\$Recycle.Bin"
            | "C:\\System Volume Information"
    )
}

struct FileLeaf {
    name: String,
    path: String,
    size: u64,
    category: StorageCategory,
    last_modified: Option<u64>,
    is_hidden: bool,
}

struct DirRecord {
    path: String,
    norm_path: String,
    name: String,
    depth: usize,
    inside_matched: bool,
    is_hidden: bool,
    last_modified: Option<u64>,
    permission_denied: bool,
    own_bytes: u64,
    own_items: u64,
    files: Vec<FileLeaf>,
    child_dirs: Vec<usize>,
}

struct WorkItem {
    id: usize,
    path: PathBuf,
    depth: usize,
    inside_matched: bool,
}

struct WorkQueue {
    items: VecDeque<WorkItem>,
    active: usize,
    closed: bool,
}

pub struct ProgressCounters {
    pub scanned_dirs: AtomicU64,
    pub scanned_files: AtomicU64,
    pub scanned_bytes: AtomicU64,
    pub permission_errors: AtomicU64,
    pub excluded_paths: AtomicU64,
    pub current_path: Mutex<String>,
}

impl ProgressCounters {
    pub fn new(root: &str) -> Self {
        Self {
            scanned_dirs: AtomicU64::new(0),
            scanned_files: AtomicU64::new(0),
            scanned_bytes: AtomicU64::new(0),
            permission_errors: AtomicU64::new(0),
            excluded_paths: AtomicU64::new(0),
            current_path: Mutex::new(root.to_string()),
        }
    }
}

struct InodeDedup {
    shards: Vec<Mutex<HashSet<(u64, u64)>>>,
}

impl InodeDedup {
    fn new() -> Self {
        let mut shards = Vec::with_capacity(INODE_SHARDS);
        for _ in 0..INODE_SHARDS {
            shards.push(Mutex::new(HashSet::new()));
        }
        Self { shards }
    }

    #[cfg(unix)]
    fn is_duplicate(&self, meta: &fs::Metadata) -> bool {
        if meta.nlink() <= 1 {
            return false;
        }
        let ino = meta.ino();
        if ino == 0 {
            return false;
        }
        let dev = meta.dev();
        let shard_idx = ((dev ^ ino.wrapping_mul(0x9e3779b97f4a7c15)) as usize) % INODE_SHARDS;
        let mut guard = self.shards[shard_idx].lock().unwrap();
        if guard.contains(&(dev, ino)) {
            return true;
        }
        if guard.len() < MAX_INODES_PER_SHARD {
            guard.insert((dev, ino));
        }
        false
    }

    #[cfg(not(unix))]
    fn is_duplicate(&self, _meta: &fs::Metadata) -> bool {
        false
    }
}

pub struct FileTreeNode {
    pub id: String,
    pub name: String,
    pub path: String,
    pub size: u64,
    pub node_type: &'static str,
    pub category: StorageCategory,
    pub item_count: u64,
    pub last_modified: Option<u64>,
    pub is_hidden: bool,
    pub permission_denied: bool,
    pub recommendation_id: Option<String>,
    pub safety_level: Option<SafetyLevel>,
    pub children: Option<Vec<FileTreeNode>>,
}

pub struct ScanOutput {
    pub root_node: FileTreeNode,
    pub recommendations: Vec<Recommendation>,
    pub category_totals: [u64; 7],
    pub excluded_paths_count: u64,
    pub permission_errors_count: u64,
    pub scanned_dirs: u64,
    pub scanned_files: u64,
    pub scanned_bytes: u64,
}

fn mtime_ms(meta: &fs::Metadata) -> Option<u64> {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
}

fn dir_display_name(path: &Path) -> String {
    path.file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| path.to_string_lossy().into_owned())
}

pub fn scan_directory<F>(
    root_path: &Path,
    home_dir: &str,
    workspace_path: &str,
    on_progress: F,
) -> ScanOutput
where
    F: Fn(&ProgressCounters) + Sync,
{
    let root_str = root_path.to_string_lossy().into_owned();
    let root_norm = normalize_slashes(&root_str);
    let root_name = dir_display_name(root_path);
    let norm_home = normalize_slashes(home_dir);
    let norm_workspace = normalize_slashes(workspace_path);

    let root_meta = fs::symlink_metadata(root_path).ok();
    let root_mtime = root_meta.as_ref().and_then(mtime_ms);
    let root_hidden = root_name.starts_with('.') && root_name.len() > 1;

    let arena: Mutex<Vec<DirRecord>> = Mutex::new(vec![DirRecord {
        path: root_str.clone(),
        norm_path: root_norm,
        name: root_name,
        depth: 0,
        inside_matched: false,
        is_hidden: root_hidden,
        last_modified: root_mtime,
        permission_denied: false,
        own_bytes: 0,
        own_items: 0,
        files: Vec::new(),
        child_dirs: Vec::new(),
    }]);

    let queue_pair = (
        Mutex::new(WorkQueue {
            items: VecDeque::from([WorkItem {
                id: 0,
                path: root_path.to_path_buf(),
                depth: 0,
                inside_matched: false,
            }]),
            active: 1,
            closed: false,
        }),
        Condvar::new(),
    );

    let progress = ProgressCounters::new(&root_str);
    let inodes = InodeDedup::new();
    let global_categories = Mutex::new([0u64; 7]);
    let worker_count = std::thread::available_parallelism()
        .map(|n| n.get().clamp(2, 16))
        .unwrap_or(4);
    let path_sample_tick = AtomicUsize::new(0);

    std::thread::scope(|scope| {
        let reporter_progress = &progress;
        let reporter_cb = &on_progress;
        let reporter_queue = &queue_pair;
        scope.spawn(move || {
            let interval = Duration::from_millis(120);
            let mut last_emit = Instant::now();
            let (lock, cvar) = reporter_queue;
            let mut q = lock.lock().unwrap();
            while !q.closed {
                let remaining = interval.saturating_sub(last_emit.elapsed());
                let (guard, _) = cvar.wait_timeout(q, remaining).unwrap();
                q = guard;
                if !q.closed && last_emit.elapsed() >= interval {
                    drop(q);
                    reporter_cb(reporter_progress);
                    last_emit = Instant::now();
                    q = lock.lock().unwrap();
                }
            }
        });

        for _ in 0..worker_count {
            let queue_pair = &queue_pair;
            let arena = &arena;
            let progress = &progress;
            let inodes = &inodes;
            let global_categories = &global_categories;
            let norm_home = &norm_home;
            let path_sample_tick = &path_sample_tick;

            scope.spawn(move || {
                let mut local_cats = [0u64; 7];

                loop {
                    let item = {
                        let (lock, cvar) = queue_pair;
                        let mut q = lock.lock().unwrap();
                        loop {
                            if let Some(work) = q.items.pop_front() {
                                break Some(work);
                            }
                            if q.closed {
                                break None;
                            }
                            q = cvar.wait(q).unwrap();
                        }
                    };

                    let Some(work) = item else {
                        break;
                    };

                    if path_sample_tick.fetch_add(1, Ordering::Relaxed) % 32 == 0 {
                        if let Ok(mut cur) = progress.current_path.try_lock() {
                            *cur = work.path.to_string_lossy().into_owned();
                        }
                    }

                    // Fast iterative walk when past serialized depth and already inside a matched cache
                    if work.depth >= MAX_SERIALIZED_DEPTH && work.inside_matched {
                        let (bytes, items, dirs, files, errs, excl) =
                            fast_walk_subtree(&work.path, norm_home, inodes, &mut local_cats);

                        progress.scanned_dirs.fetch_add(dirs, Ordering::Relaxed);
                        progress.scanned_files.fetch_add(files, Ordering::Relaxed);
                        progress.scanned_bytes.fetch_add(bytes, Ordering::Relaxed);
                        if errs > 0 {
                            progress.permission_errors.fetch_add(errs, Ordering::Relaxed);
                        }
                        if excl > 0 {
                            progress.excluded_paths.fetch_add(excl, Ordering::Relaxed);
                        }

                        {
                            let mut a = arena.lock().unwrap();
                            let rec = &mut a[work.id];
                            rec.own_bytes = bytes;
                            rec.own_items = items;
                        }

                        finish_task(queue_pair);
                        continue;
                    }

                    let dir_name = dir_display_name(&work.path);
                    let dir_str = work.path.to_string_lossy().into_owned();
                    let dir_norm = normalize_slashes(&dir_str);
                    let child_inside_matched =
                        work.inside_matched || is_terminal_cache_dir(&dir_norm, &dir_name);

                    let mut own_bytes = 0u64;
                    let mut own_items = 0u64;
                    let mut local_files_count = 0u64;
                    let mut local_perm_errors = 0u64;
                    let mut local_excluded = 0u64;
                    let mut files = Vec::new();
                    let mut subdirs_meta: Vec<(PathBuf, String, String, String, Option<u64>)> =
                        Vec::new();
                    let mut permission_denied = false;

                    match fs::read_dir(&work.path) {
                        Ok(entries) => {
                            for entry_res in entries {
                                let entry = match entry_res {
                                    Ok(e) => e,
                                    Err(_) => {
                                        local_perm_errors += 1;
                                        continue;
                                    }
                                };

                                let ft = match entry.file_type() {
                                    Ok(t) => t,
                                    Err(_) => {
                                        local_perm_errors += 1;
                                        continue;
                                    }
                                };

                                if ft.is_symlink() {
                                    continue;
                                }

                                let child_path = entry.path();
                                let child_str = child_path.to_string_lossy().into_owned();
                                if is_excluded_system_path(&child_str) {
                                    local_excluded += 1;
                                    continue;
                                }

                                let child_name = entry.file_name().to_string_lossy().into_owned();

                                if ft.is_dir() {
                                    let child_norm = normalize_slashes(&child_str);
                                    let child_mtime = if work.depth < MAX_SERIALIZED_DEPTH {
                                        fs::symlink_metadata(&child_path).ok().as_ref().and_then(mtime_ms)
                                    } else {
                                        None
                                    };
                                    subdirs_meta.push((
                                        child_path,
                                        child_str,
                                        child_norm,
                                        child_name,
                                        child_mtime,
                                    ));
                                } else if ft.is_file() {
                                    match fs::symlink_metadata(&child_path) {
                                        Ok(meta) => {
                                            if inodes.is_duplicate(&meta) {
                                                continue;
                                            }
                                            let fsize = meta.len();
                                            own_bytes += fsize;
                                            own_items += 1;
                                            local_files_count += 1;

                                            let child_norm = normalize_slashes(&child_str);
                                            let cat = classify_path(
                                                &child_norm,
                                                &child_name,
                                                norm_home,
                                                false,
                                            );
                                            local_cats[cat as usize] += fsize;

                                            if work.depth < MAX_SERIALIZED_DEPTH && fsize > 0 {
                                                files.push(FileLeaf {
                                                    is_hidden: child_name.starts_with('.'),
                                                    name: child_name,
                                                    path: child_str,
                                                    size: fsize,
                                                    category: cat,
                                                    last_modified: mtime_ms(&meta),
                                                });
                                            }
                                        }
                                        Err(_) => {
                                            local_perm_errors += 1;
                                        }
                                    }
                                }
                            }
                        }
                        Err(_) => {
                            permission_denied = true;
                            local_perm_errors += 1;
                        }
                    }

                    progress.scanned_dirs.fetch_add(1, Ordering::Relaxed);
                    if local_files_count > 0 {
                        progress
                            .scanned_files
                            .fetch_add(local_files_count, Ordering::Relaxed);
                    }
                    if own_bytes > 0 {
                        progress
                            .scanned_bytes
                            .fetch_add(own_bytes, Ordering::Relaxed);
                    }
                    if local_perm_errors > 0 {
                        progress
                            .permission_errors
                            .fetch_add(local_perm_errors, Ordering::Relaxed);
                    }
                    if local_excluded > 0 {
                        progress
                            .excluded_paths
                            .fetch_add(local_excluded, Ordering::Relaxed);
                    }

                    let mut new_work = Vec::with_capacity(subdirs_meta.len());
                    {
                        let mut a = arena.lock().unwrap();
                        let mut child_ids = Vec::with_capacity(subdirs_meta.len());

                        for (cpath, cstr, cnorm, cname, cmtime) in subdirs_meta {
                            let cid = a.len();
                            let is_hidden = cname.starts_with('.') && cname.len() > 1;
                            a.push(DirRecord {
                                path: cstr,
                                norm_path: cnorm,
                                name: cname,
                                depth: work.depth + 1,
                                inside_matched: child_inside_matched,
                                is_hidden,
                                last_modified: cmtime,
                                permission_denied: false,
                                own_bytes: 0,
                                own_items: 0,
                                files: Vec::new(),
                                child_dirs: Vec::new(),
                            });
                            child_ids.push(cid);
                            new_work.push(WorkItem {
                                id: cid,
                                path: cpath,
                                depth: work.depth + 1,
                                inside_matched: child_inside_matched,
                            });
                        }

                        let rec = &mut a[work.id];
                        rec.own_bytes = own_bytes;
                        rec.own_items = own_items;
                        rec.files = files;
                        rec.child_dirs = child_ids;
                        rec.permission_denied = permission_denied;
                    }

                    let added = new_work.len();
                    if added > 0 {
                        let (lock, cvar) = queue_pair;
                        let mut q = lock.lock().unwrap();
                        q.active += added;
                        q.active -= 1;
                        for w in new_work {
                            q.items.push_back(w);
                        }
                        cvar.notify_all();
                    } else {
                        finish_task(queue_pair);
                    }
                }

                let mut totals = global_categories.lock().unwrap();
                for i in 0..7 {
                    totals[i] += local_cats[i];
                }
            });
        }
    });

    let records = arena.into_inner().unwrap();
    let category_totals = global_categories.into_inner().unwrap();

    let mut recommendations = Vec::new();
    let mut rec_by_path: HashMap<String, (String, SafetyLevel, StorageCategory)> = HashMap::new();

    let (mut root_node, _, _) = build_tree(
        0,
        &records,
        &norm_home,
        &norm_workspace,
        &mut recommendations,
        &mut rec_by_path,
    );

    annotate_tree(&mut root_node, &rec_by_path);
    recommendations.sort_by(|a, b| b.size.cmp(&a.size));

    ScanOutput {
        root_node,
        recommendations,
        category_totals,
        excluded_paths_count: progress.excluded_paths.load(Ordering::Relaxed),
        permission_errors_count: progress.permission_errors.load(Ordering::Relaxed),
        scanned_dirs: progress.scanned_dirs.load(Ordering::Relaxed),
        scanned_files: progress.scanned_files.load(Ordering::Relaxed),
        scanned_bytes: progress.scanned_bytes.load(Ordering::Relaxed),
    }
}

fn finish_task(queue_pair: &(Mutex<WorkQueue>, Condvar)) {
    let (lock, cvar) = queue_pair;
    let mut q = lock.lock().unwrap();
    q.active -= 1;
    if q.active == 0 {
        q.closed = true;
        cvar.notify_all();
    }
}

fn fast_walk_subtree(
    start: &Path,
    norm_home: &str,
    inodes: &InodeDedup,
    local_cats: &mut [u64; 7],
) -> (u64, u64, u64, u64, u64, u64) {
    let mut stack = vec![start.to_path_buf()];
    let mut bytes = 0u64;
    let mut items = 0u64;
    let mut dirs = 0u64;
    let mut files = 0u64;
    let mut perm_errors = 0u64;
    let mut excluded = 0u64;

    while let Some(dir) = stack.pop() {
        dirs += 1;
        let entries = match fs::read_dir(&dir) {
            Ok(e) => e,
            Err(_) => {
                perm_errors += 1;
                continue;
            }
        };

        for entry_res in entries {
            let entry = match entry_res {
                Ok(e) => e,
                Err(_) => {
                    perm_errors += 1;
                    continue;
                }
            };
            let ft = match entry.file_type() {
                Ok(t) => t,
                Err(_) => {
                    perm_errors += 1;
                    continue;
                }
            };
            if ft.is_symlink() {
                continue;
            }

            let child_path = entry.path();
            let child_str = child_path.to_string_lossy();
            if is_excluded_system_path(&child_str) {
                excluded += 1;
                continue;
            }

            if ft.is_dir() {
                items += 1;
                stack.push(child_path);
            } else if ft.is_file() {
                match fs::symlink_metadata(&child_path) {
                    Ok(meta) => {
                        if inodes.is_duplicate(&meta) {
                            continue;
                        }
                        let fsize = meta.len();
                        bytes += fsize;
                        items += 1;
                        files += 1;
                        let child_name = entry.file_name().to_string_lossy().into_owned();
                        let child_norm = normalize_slashes(&child_str);
                        let cat = classify_path(&child_norm, &child_name, norm_home, false);
                        local_cats[cat as usize] += fsize;
                    }
                    Err(_) => {
                        perm_errors += 1;
                    }
                }
            }
        }
    }

    (bytes, items, dirs, files, perm_errors, excluded)
}

fn build_tree(
    idx: usize,
    records: &[DirRecord],
    norm_home: &str,
    norm_workspace: &str,
    recommendations: &mut Vec<Recommendation>,
    rec_by_path: &mut HashMap<String, (String, SafetyLevel, StorageCategory)>,
) -> (FileTreeNode, u64, u64) {
    let rec = &records[idx];
    let serialize_children = rec.depth < MAX_SERIALIZED_DEPTH;

    let mut total_size = rec.own_bytes;
    let mut total_items = rec.own_items;
    let mut child_nodes: Vec<FileTreeNode> = if serialize_children {
        Vec::with_capacity(rec.child_dirs.len() + rec.files.len())
    } else {
        Vec::new()
    };

    for &cid in &rec.child_dirs {
        let (sub_node, sub_size, sub_items) = build_tree(
            cid,
            records,
            norm_home,
            norm_workspace,
            recommendations,
            rec_by_path,
        );
        total_size += sub_size;
        total_items += sub_items + 1;
        if serialize_children && (sub_size > 0 || sub_node.permission_denied) {
            child_nodes.push(sub_node);
        }
    }

    if serialize_children {
        for f in &rec.files {
            child_nodes.push(FileTreeNode {
                id: f.path.clone(),
                name: f.name.clone(),
                path: f.path.clone(),
                size: f.size,
                node_type: "file",
                category: f.category,
                item_count: 1,
                last_modified: f.last_modified,
                is_hidden: f.is_hidden,
                permission_denied: false,
                recommendation_id: None,
                safety_level: None,
                children: None,
            });
        }
    }

    if !rec.inside_matched && total_size > 0 {
        if let Some(matched) = match_recommendation(
            &rec.path,
            &rec.norm_path,
            &rec.name,
            total_size,
            norm_home,
            norm_workspace,
            rec.last_modified,
        ) {
            rec_by_path.insert(
                rec.path.clone(),
                (matched.id.clone(), matched.safety_level, matched.category),
            );
            recommendations.push(matched);
        }
    }

    let own_category = classify_path(&rec.norm_path, &rec.name, norm_home, true);

    let final_children = if serialize_children {
        child_nodes.sort_by(|a, b| b.size.cmp(&a.size));
        if child_nodes.len() > MAX_CHILDREN_PER_NODE {
            let overflow = child_nodes.split_off(MAX_CHILDREN_PER_NODE - 1);
            let overflow_count = overflow.len();
            let overflow_size: u64 = overflow.iter().map(|c| c.size).sum();
            let overflow_items: u64 = overflow.iter().map(|c| c.item_count).sum();
            if overflow_size > 0 {
                child_nodes.push(FileTreeNode {
                    id: format!("{}/__aggregated__", rec.path),
                    name: format!("{overflow_count} smaller items"),
                    path: rec.path.clone(),
                    size: overflow_size,
                    node_type: "aggregated",
                    category: own_category,
                    item_count: overflow_items,
                    last_modified: None,
                    is_hidden: false,
                    permission_denied: false,
                    recommendation_id: None,
                    safety_level: None,
                    children: None,
                });
            }
        }
        Some(child_nodes)
    } else {
        None
    };

    let node = FileTreeNode {
        id: rec.path.clone(),
        name: rec.name.clone(),
        path: rec.path.clone(),
        size: total_size,
        node_type: "directory",
        category: own_category,
        item_count: total_items,
        last_modified: rec.last_modified,
        is_hidden: rec.is_hidden,
        permission_denied: rec.permission_denied,
        recommendation_id: None,
        safety_level: None,
        children: final_children,
    };

    (node, total_size, total_items)
}

fn annotate_tree(
    node: &mut FileTreeNode,
    rec_by_path: &HashMap<String, (String, SafetyLevel, StorageCategory)>,
) {
    if let Some((id, safety, category)) = rec_by_path.get(&node.path) {
        node.recommendation_id = Some(id.clone());
        node.safety_level = Some(*safety);
        node.category = *category;
    }
    if let Some(children) = node.children.as_mut() {
        for child in children {
            annotate_tree(child, rec_by_path);
        }
    }
}

pub fn serialize_progress_line(counters: &ProgressCounters) -> String {
    let current = counters
        .current_path
        .lock()
        .map(|s| s.clone())
        .unwrap_or_default();
    let mut out = String::with_capacity(200);
    out.push('{');
    push_kv_str(&mut out, "type", "progress", false);
    push_kv_u64(
        &mut out,
        "scannedDirs",
        counters.scanned_dirs.load(Ordering::Relaxed),
        true,
    );
    push_kv_u64(
        &mut out,
        "scannedFiles",
        counters.scanned_files.load(Ordering::Relaxed),
        true,
    );
    push_kv_u64(
        &mut out,
        "scannedBytes",
        counters.scanned_bytes.load(Ordering::Relaxed),
        true,
    );
    push_kv_u64(
        &mut out,
        "permissionErrors",
        counters.permission_errors.load(Ordering::Relaxed),
        true,
    );
    push_kv_str(&mut out, "currentPath", &current, true);
    out.push('}');
    out
}

pub fn serialize_result_line(output: &ScanOutput) -> String {
    let mut out = String::with_capacity(64 * 1024);
    out.push_str("{\"type\":\"result\",\"rootNode\":");
    write_tree_node(&mut out, &output.root_node);

    out.push_str(",\"recommendations\":[");
    for (i, rec) in output.recommendations.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        write_recommendation(&mut out, rec);
    }
    out.push(']');

    out.push_str(",\"categoryTotals\":{");
    for (i, cat) in StorageCategory::ALL.iter().enumerate() {
        push_kv_u64(&mut out, cat.as_str(), output.category_totals[*cat as usize], i > 0);
    }
    out.push('}');

    push_kv_u64(&mut out, "excludedPathsCount", output.excluded_paths_count, true);
    push_kv_u64(
        &mut out,
        "permissionErrorsCount",
        output.permission_errors_count,
        true,
    );
    push_kv_u64(&mut out, "scannedDirs", output.scanned_dirs, true);
    push_kv_u64(&mut out, "scannedFiles", output.scanned_files, true);
    push_kv_u64(&mut out, "scannedBytes", output.scanned_bytes, true);
    out.push('}');
    out
}

fn write_tree_node(out: &mut String, node: &FileTreeNode) {
    out.push('{');
    push_kv_str(out, "id", &node.id, false);
    push_kv_str(out, "name", &node.name, true);
    push_kv_str(out, "path", &node.path, true);
    push_kv_u64(out, "size", node.size, true);
    push_kv_str(out, "type", node.node_type, true);
    push_kv_str(out, "category", node.category.as_str(), true);
    push_kv_u64(out, "itemCount", node.item_count, true);
    if let Some(mtime) = node.last_modified {
        push_kv_u64(out, "lastModified", mtime, true);
    }
    if node.is_hidden {
        push_kv_bool(out, "isHidden", true, true);
    }
    if node.permission_denied {
        push_kv_bool(out, "permissionDenied", true, true);
    }
    if let Some(rec_id) = &node.recommendation_id {
        push_kv_str(out, "recommendationId", rec_id, true);
    }
    if let Some(safety) = node.safety_level {
        push_kv_str(out, "safetyLevel", safety.as_str(), true);
    }
    if let Some(children) = &node.children {
        out.push_str(",\"children\":[");
        for (i, child) in children.iter().enumerate() {
            if i > 0 {
                out.push(',');
            }
            write_tree_node(out, child);
        }
        out.push(']');
    }
    out.push('}');
}

fn write_recommendation(out: &mut String, rec: &Recommendation) {
    out.push('{');
    push_kv_str(out, "id", &rec.id, false);
    push_kv_str(out, "ruleId", rec.rule_id, true);
    push_kv_str(out, "title", &rec.title, true);
    push_kv_str(out, "path", &rec.path, true);
    push_kv_str(out, "category", rec.category.as_str(), true);
    push_kv_str(out, "safetyLevel", rec.safety_level.as_str(), true);
    push_kv_u64(out, "size", rec.size, true);
    push_kv_u64(out, "estimatedRecoverable", rec.size, true);
    push_kv_str(out, "reason", &rec.reason, true);
    push_kv_str(out, "description", rec.description, true);
    push_kv_str(out, "cleanupImpact", rec.cleanup_impact, true);
    push_kv_str(out, "cleanupMethod", rec.cleanup_method, true);
    if let Some(cmd) = rec.native_command {
        push_kv_str(out, "nativeCommand", cmd, true);
    }
    push_kv_bool(
        out,
        "requiresConfirmation",
        rec.safety_level == SafetyLevel::Review,
        true,
    );
    if let Some(mtime) = rec.last_modified {
        push_kv_u64(out, "lastModified", mtime, true);
    }
    if let Some(warn) = rec.shared_warning {
        push_kv_str(out, "sharedWarning", warn, true);
    }
    out.push('}');
}

pub fn write_error_line(msg: &str) -> String {
    let mut out = String::new();
    out.push_str("{\"type\":\"error\",\"error\":");
    push_escaped(&mut out, msg);
    out.push('}');
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::SystemTime;

    #[test]
    fn scans_temp_tree_and_detects_cache_and_node_modules() {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let base = std::env::temp_dir().join(format!("djanitor_test_{nanos}"));
        fs::create_dir_all(base.join(".npm")).unwrap();
        fs::create_dir_all(base.join("app/node_modules/pkg")).unwrap();
        fs::write(base.join(".npm/tarball.tgz"), vec![0u8; 4096]).unwrap();
        fs::write(base.join("app/node_modules/pkg/index.js"), vec![1u8; 2048]).unwrap();

        let home_str = base.to_string_lossy().into_owned();
        let output = scan_directory(&base, &home_str, "/other", |_| {});

        assert_eq!(output.root_node.size, 6144);
        assert_eq!(output.scanned_files, 2);
        assert_eq!(output.recommendations.len(), 2);

        let json = serialize_result_line(&output);
        assert!(json.contains("\"ruleId\":\"npm-cache\""));
        assert!(json.contains("\"ruleId\":\"node-modules\""));

        let _ = fs::remove_dir_all(&base);
    }
}
