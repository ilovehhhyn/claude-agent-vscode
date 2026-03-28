import { ALLOWED_TOOLS } from './tools';

export interface AgentEvent {
  type: 'text_delta' | 'tool_start' | 'tool_done' | 'done' | 'error' | 'session_init' | 'thinking_delta';
  data: unknown;
}

export interface TextDeltaData { text: string }
export interface ToolStartData { id: string; name: string; input: Record<string, unknown> }
export interface ToolDoneData { id: string; output: string; isError: boolean }
export interface DoneData { result: string; stopReason: string }
export interface ErrorData { message: string }
export interface SessionInitData { sessionId: string }

export interface RunAgentOptions {
  prompt: string;
  cwd: string;
  sessionId?: string;
  signal?: AbortSignal;
  model?: string;
  permissionMode?: 'default' | 'acceptEdits' | 'bypassPermissions';
  onEvent: (event: AgentEvent) => void;
}

export async function runAgent(options: RunAgentOptions): Promise<void> {
  const { prompt, cwd, sessionId, signal, onEvent, model, permissionMode = 'acceptEdits' } = options;

  // Dynamic import to support both CJS and ESM environments
  const sdk = await import('@anthropic-ai/claude-agent-sdk');
  const { query } = sdk;

  const queryOptions: Record<string, unknown> = {
    cwd,
    allowedTools: [...ALLOWED_TOOLS],
    permissionMode,
    maxTurns: 50,
  };

  if (model) queryOptions.model = model;
  if (sessionId) queryOptions.resume = sessionId;

  try {
    for await (const message of query({ prompt, options: queryOptions as any })) {
      if (signal?.aborted) break;

      // Session init
      if ((message as any).type === 'system' && (message as any).subtype === 'init') {
        const sid = (message as any).session_id;
        if (sid) {
          const data: SessionInitData = { sessionId: sid };
          onEvent({ type: 'session_init', data });
        }
        continue;
      }

      // Final result
      if ('result' in (message as any)) {
        const data: DoneData = {
          result: (message as any).result as string,
          stopReason: (message as any).stop_reason as string,
        };
        onEvent({ type: 'done', data });
        return;
      }

      // Assistant message: text + tool_use blocks
      if ((message as any).type === 'assistant') {
        const content: any[] = (message as any).message?.content ?? [];
        for (const block of content) {
          if (block.type === 'thinking' && block.thinking) {
            onEvent({ type: 'thinking_delta', data: { text: block.thinking } });
          } else if (block.type === 'text' && block.text) {
            const data: TextDeltaData = { text: block.text };
            onEvent({ type: 'text_delta', data });
          } else if (block.type === 'tool_use') {
            const data: ToolStartData = {
              id: block.id,
              name: block.name,
              input: block.input ?? {},
            };
            onEvent({ type: 'tool_start', data });
          }
        }
      }

      // User message: tool_result blocks
      if ((message as any).type === 'user') {
        const content: any[] = (message as any).message?.content ?? [];
        for (const block of content) {
          if (block.type === 'tool_result') {
            const rawContent = block.content;
            let outputText = '';
            if (Array.isArray(rawContent)) {
              outputText = rawContent.map((c: any) => c.text ?? '').join('\n');
            } else if (typeof rawContent === 'string') {
              outputText = rawContent;
            } else if (rawContent) {
              outputText = JSON.stringify(rawContent, null, 2);
            }
            const data: ToolDoneData = {
              id: block.tool_use_id,
              output: outputText,
              isError: block.is_error === true,
            };
            onEvent({ type: 'tool_done', data });
          }
        }
      }
    }
  } catch (err: unknown) {
    if (signal?.aborted) return;
    const msg = err instanceof Error ? err.message : String(err);
    const data: ErrorData = { message: msg };
    onEvent({ type: 'error', data });
    throw err;
  }
}
