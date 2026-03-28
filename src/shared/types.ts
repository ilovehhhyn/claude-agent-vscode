export type MessageRole = 'user' | 'assistant' | 'system' | 'error';

export interface ToolCallInfo {
  id: string;
  name: string;
  input: Record<string, unknown>;
  output?: string;
  status: 'running' | 'done' | 'error';
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
  toolCalls?: ToolCallInfo[];
  isStreaming?: boolean;
  thinking?: string;  // Accumulated thinking content
}

export interface PermissionRequest {
  requestId: string;
  tool: string;
  description: string;
}

// Webview → Extension
export type WebviewToExtMessage =
  | { type: 'sendMessage'; text: string }
  | { type: 'cancelAgent' }
  | { type: 'approvePermission'; requestId: string }
  | { type: 'denyPermission'; requestId: string }
  | { type: 'newSession' }
  | { type: 'ready' }
  | { type: 'requestCurrentFile' };

// Extension → Webview
export type ExtToWebviewMessage =
  | { type: 'addMessage'; message: ChatMessage }
  | { type: 'updateMessage'; id: string; content?: string; isStreaming?: boolean }
  | { type: 'addToolCall'; messageId: string; toolCall: ToolCallInfo }
  | { type: 'updateToolCall'; messageId: string; toolCallId: string; output: string; status: 'done' | 'error' }
  | { type: 'setWorking'; working: boolean; currentTool?: string }
  | { type: 'permissionRequest'; requestId: string; tool: string; description: string }
  | { type: 'sessionInit'; sessionId: string }
  | { type: 'clearMessages' }
  | { type: 'setModel'; model: string }
  | { type: 'thinkingDelta'; text: string }
  | { type: 'currentFileContext'; fileName: string; filePath: string };
