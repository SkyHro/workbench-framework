export interface WorkspaceItem {
  id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  updatedAt: string;
}

export interface CreateWorkspaceItemInput {
  name: string;
  description?: string;
  category?: string;
  tags?: string[];
}
