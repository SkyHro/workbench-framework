export interface MarketSourceEntry {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  builtin: boolean;
  addedAt: string;
}

export interface CorePluginItem {
  id: string;
  name: string;
  description: string;
  category?: string;
  tags: string[];
  updatedAt?: string;
  metadata?: Record<string, string | number | boolean>;
}
