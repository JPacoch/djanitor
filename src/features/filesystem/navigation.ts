import type { FileTreeNode, StorageCategory } from '../../types';

export interface BreadcrumbItem {
  name: string;
  path: string;
  size: number;
}

export function findNodeByPath(root: FileTreeNode, targetPath: string): FileTreeNode | null {
  const normTarget = normalizePath(targetPath);
  const normRoot = normalizePath(root.path);

  if (normRoot === normTarget) return root;

  if (root.children) {
    for (const child of root.children) {
      if (child.type === 'aggregated') continue;
      const found = findNodeByPath(child, targetPath);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Finds either the exact node for targetPath OR its deepest available ancestor in the tree
 * (for example if a recommendation points to a leaf directory or file).
 */
export function findClosestNodeByPath(
  root: FileTreeNode,
  targetPath: string
): FileTreeNode {
  const exact = findNodeByPath(root, targetPath);
  if (exact && exact.type === 'directory' && exact.children && exact.children.length > 0) {
    return exact;
  }

  // Walk down from root along matching prefix segments
  const normTarget = normalizePath(targetPath);
  let current = root;
  while (current.children && current.children.length > 0) {
    const nextMatch = current.children.find((child) => {
      if (child.type !== 'directory') return false;
      const normChild = normalizePath(child.path);
      return (
        normTarget === normChild ||
        normTarget.startsWith(normChild + '/')
      );
    });
    if (!nextMatch) break;
    if (normalizePath(nextMatch.path) === normTarget) {
      // If nextMatch has children, return it; otherwise stay at parent so nextMatch is visible as a tile!
      if (nextMatch.children && nextMatch.children.length > 0) {
        return nextMatch;
      }
      return current;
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
    const normNode = normalizePath(node.path);
    trail.push({
      name: node.name,
      path: node.path,
      size: node.size,
    });

    if (normNode === normTarget) {
      return true;
    }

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
    return [
      {
        name: root.name,
        path: root.path,
        size: root.size,
      },
    ];
  }

  return trail;
}

export function filterNodeByCategory(
  node: FileTreeNode,
  categoryFilter: StorageCategory | 'all'
): FileTreeNode {
  if (categoryFilter === 'all') return node;

  if (!node.children || node.children.length === 0) {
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

  const filteredSize = filteredChildren.reduce((s, c) => s + c.size, 0);
  return {
    ...node,
    size: filteredSize,
    children: filteredChildren,
  };
}

function normalizePath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '');
}
