export interface Fix {
  issueId: string;
  description: string;
  patch: string; // unified diff format
  confidence: 'high' | 'medium' | 'low';
  requiresReview: true; // always true in v1
}
