import type { Component } from 'vue'
import type { TreeLoadContext } from '@palmui/navigation'
export type { TreeLoadContext } from '@palmui/navigation'

export interface TreeNode {
  id: string
  label: string
  description?: string | undefined
  icon?: Component | undefined
  disabled?: boolean | undefined
  hasChildren?: boolean | undefined
  children?: readonly TreeNode[] | undefined
}

export type TreeSelectionMode = 'none' | 'single' | 'multiple' | 'check'

export interface TreeViewLabels {
  search: string
  clearSearch?: string | undefined
  empty: string
  noResults: string
  loading: string
  loadError: string
  retry: string
}

export interface TreeViewProps {
  items: readonly TreeNode[]
  label?: string | undefined
  selectionMode?: TreeSelectionMode | undefined
  searchable?: boolean | undefined
  defaultExpandedKeys?: readonly string[] | undefined
  defaultSelectedKeys?: readonly string[] | undefined
  defaultCheckedKeys?: readonly string[] | undefined
  /** Existing one-argument loaders remain compatible; use context.signal to cancel work. */
  loadChildren?: ((node: TreeNode, context: TreeLoadContext) => Promise<readonly TreeNode[]>) | undefined
  labels?: Partial<TreeViewLabels> | undefined
  /** Enables windowed rendering within a scroll area of at most this height in pixels. */
  virtual?: { height: number } | undefined
}
