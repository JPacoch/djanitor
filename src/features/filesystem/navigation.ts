import type { FileTreeNode, StorageCategory } from '../../types';
import { normalizePath } from '../../utils/format';

export interface BreadcrumbItem {
  name: string;
  path: string;
  size: number;
}

function findNodeByPath(root: FileTreeNode, targetPath: string): FileTreeNode | null {
  const normTarget = normalizePath(targetPath);
  if (normalizePath(root.path) === normTarget) return root;

  if (root.children) {
    for (const child of root.children) {
      if (child.type === 'aggregated') continue;
      const found = findNodeByPath(child, targetPath);
      if (found) return found;
    }
  }
  return null;
}

export function findClosestNodeByPath(
  root: FileTreeNode,
  targetPath: string
): FileTreeNode {
  const exact = findNodeByPath(root, targetPath);
  if (exact && exact.type === 'directory' && exact.children && exact.children.length > 0) {
    return exact;
  }

  const normTarget = normalizePath(targetPath);
  let current = root;
  while (current.children && current.children.length > 0) {
    const nextMatch = current.children.find((child) => {
      if (child.type !== 'directory') return false;
      const normChild = normalizePath(child.path);
      return normTarget === normChild || normTarget.startsWith(normChild + '/');
    });
    if (!nextMatch) break;
    if (normalizePath(nextMatch.path) === normTarget) {
      return nextMatch.children && nextMatch.children.length > 0 ? nextMatch : current;
    }
    current = nextMatch;
  }
  return current;
}

export function buildBreadcrumbs(
  root: FileTreeNode,
  currentPath: string
): BreadcrumbItem[] {
  const trail: BreadcrumbItem[] = [];
  const normTarget = normalizePath(currentPath);

  function dfs(node: FileTreeNode): boolean {
    trail.push({ name: node.name, path: node.path, size: node.size });
    if (normalizePath(node.path) === normTarget) return true;

    if (node.children) {
      for (const child of node.children) {
        if (child.type === 'aggregated') continue;
        if (dfs(child)) return true;
      }
    }

    trail.pop();
    return false;
  }

  if (!dfs(root)) {
    return [{ name: root.name, path: root.path, size: root.size }];
  }
  return trail;
}

export function filterNodeByCategory(
  node: FileTreeNode,
  categoryFilter: StorageCategory | 'all'
): FileTreeNode {
  if (categoryFilter === 'all' || !node.children || node.children.length === 0) {
    return node;
  }

  const filteredChildren: FileTreeNode[] = [];
  for (const child of node.children) {
    if (child.category === categoryFilter) {
      filteredChildren.push(child);
    } else if (child.children && child.children.length > 0) {
      const sub = filterNodeByCategory(child, categoryFilter);
      if (sub.children && sub.children.length > 0 && sub.size > 0) {
        filteredChildren.push(sub);
      }
    }
  }

  return {
    ...node,
    size: filteredChildren.reduce((sum, c) => sum + c.size, 0),
    children: filteredChildren,
  };
}
