export interface MCPRequest {
  toolName: string;
  args: {
    [key: string]: unknown;
  };
}

export interface MCPResponse {
  success?: boolean;
  error?: string;
  [key: string]: unknown;
}