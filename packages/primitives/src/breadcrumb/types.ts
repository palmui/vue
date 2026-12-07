import type { Component } from 'vue'
export interface BreadcrumbProps { label?: string | undefined }
export interface BreadcrumbLinkProps { href?: string | undefined; as?: 'a' | Component | undefined }
