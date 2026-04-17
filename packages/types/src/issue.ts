export type IssueSeverity = 'critical' | 'high' | 'medium' | 'low';

export type IssueCategory =
  | 'secrets'
  | 'auth'
  | 'deployment'
  | 'errors'
  | 'database'
  | 'deps'
  | 'config';

export interface Issue {
  id: string;
  severity: IssueSeverity;
  category: IssueCategory;
  title: string;
  description: string;
  file: string;
  line?: number;
  snippet?: string; // max 800 chars
  fixable: boolean;
}
