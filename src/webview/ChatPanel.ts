import * as vscode from 'vscode';
import * as path from 'path';
import { runAgent, type AgentEvent } from '../agent/agentLoop';
import { clearSessionApprovals } from '../permissions/permissionHandler';
import { getWorkingDirectory } from '../utils/context';
import type {
  ChatMessage,
  ExtToWebviewMessage,
  ToolCallInfo,
  WebviewToExtMessage,
} from '../shared/types';

export class ChatPanelProvider {
  public static readonly viewType = 'claudeAgentChat';

  private _panel?: vscode.WebviewPanel;
  private _context: vscode.ExtensionContext;
  private _abortController?: AbortController;
  private _sessionId?: string;
  private _messages: ChatMessage[] = [];
  private _idCounter = 0;
  private _currentThinking: string = '';

  constructor(context: vscode.ExtensionContext) {
    this._context = context;
  }

  // ─── Public API ──────────────────────────────────────────────────────────

  public openOrShow(): void {
    if (this._panel) {
      this._panel.reveal(vscode.ViewColumn.Beside, true);
      return;
    }

    this._panel = vscode.window.createWebviewPanel(
      ChatPanelProvider.viewType,
      'Claude Code',
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(this._context.extensionUri, 'webview-ui', 'dist'),
        ],
      }
    );

    this._panel.webview.html = this._buildHtml(this._panel.webview);

    this._panel.webview.onDidReceiveMessage(
      (msg: WebviewToExtMessage) => this._onWebviewMessage(msg),
      undefined,
      this._context.subscriptions
    );

    this._panel.onDidDispose(() => {
      this._panel = undefined;
      this._abortController?.abort();
    });
  }

  public async sendPrompt(prompt: string): Promise<void> {
    this.openOrShow();
    await new Promise((r) => setTimeout(r, 300));
    await this._runUserMessage(prompt);
  }

  public newSession(): void {
    this._abortController?.abort();
    this._sessionId = undefined;
    this._messages = [];
    this._currentThinking = '';
    clearSessionApprovals();
    this._post({ type: 'clearMessages' });
  }

  public notifyActiveEditor(fileName: string, filePath: string): void {
    this._post({ type: 'currentFileContext', fileName: path.basename(fileName), filePath });
  }

  // ─── Message handling ────────────────────────────────────────────────────

  private async _onWebviewMessage(msg: WebviewToExtMessage): Promise<void> {
    switch (msg.type) {
      case 'ready':
        for (const m of this._messages) this._post({ type: 'addMessage', message: m });
        if (this._sessionId) this._post({ type: 'sessionInit', sessionId: this._sessionId });
        {
          const editor = vscode.window.activeTextEditor;
          if (editor?.document) {
            this._post({
              type: 'currentFileContext',
              fileName: path.basename(editor.document.fileName),
              filePath: editor.document.uri.fsPath,
            });
          }
        }
        break;
      case 'sendMessage':
        await this._runUserMessage(msg.text);
        break;
      case 'cancelAgent':
        this._abortController?.abort();
        this._post({ type: 'setWorking', working: false });
        break;
      case 'newSession':
        this.newSession();
        break;
      case 'requestCurrentFile': {
        const editor = vscode.window.activeTextEditor;
        if (editor?.document) {
          this._post({
            type: 'currentFileContext',
            fileName: path.basename(editor.document.fileName),
            filePath: editor.document.uri.fsPath,
          });
        }
        break;
      }
    }
  }

  private async _runUserMessage(text: string): Promise<void> {
    if (!text.trim()) return;

    this._abortController?.abort();
    this._abortController = new AbortController();

    const config = vscode.workspace.getConfiguration('claudeAgent');
    const model = config.get<string>('model') ?? 'claude-opus-4-6';
    const cwd = getWorkingDirectory();

    const activeEditor = vscode.window.activeTextEditor;
    let contextPrefix = '';
    if (activeEditor?.document) {
      contextPrefix = `[Context: User has ${path.basename(activeEditor.document.fileName)} open in editor]\n\n`;
    }
    const fullPrompt = contextPrefix + text;

    const userMsg = this._makeMessage('user', text);
    this._messages.push(userMsg);
    this._post({ type: 'addMessage', message: userMsg });

    const asstId = this._uid();
    const asstMsg = this._makeMessage('assistant', '', asstId);
    asstMsg.isStreaming = true;
    asstMsg.toolCalls = [];
    this._messages.push(asstMsg);
    this._post({ type: 'addMessage', message: asstMsg });
    this._post({ type: 'setWorking', working: true });

    let assistantContent = '';
    this._currentThinking = '';

    const handleEvent = (ev: AgentEvent): void => {
      switch (ev.type) {
        case 'session_init': {
          const d = ev.data as { sessionId: string };
          this._sessionId = d.sessionId;
          this._post({ type: 'sessionInit', sessionId: d.sessionId });
          break;
        }
        case 'thinking_delta': {
          const d = ev.data as { text: string };
          this._currentThinking += d.text;
          this._post({ type: 'thinkingDelta', text: d.text });
          break;
        }
        case 'text_delta': {
          const d = ev.data as { text: string };
          assistantContent += d.text;
          this._post({ type: 'updateMessage', id: asstId, content: assistantContent, isStreaming: true });
          break;
        }
        case 'tool_start': {
          const d = ev.data as { id: string; name: string; input: Record<string, unknown> };
          const toolCall: ToolCallInfo = { id: d.id, name: d.name, input: d.input, status: 'running' };
          this._post({ type: 'addToolCall', messageId: asstId, toolCall });
          this._post({ type: 'setWorking', working: true, currentTool: d.name });
          break;
        }
        case 'tool_done': {
          const d = ev.data as { id: string; output: string; isError: boolean };
          this._post({
            type: 'updateToolCall',
            messageId: asstId,
            toolCallId: d.id,
            output: d.output,
            status: d.isError ? 'error' : 'done',
          });
          break;
        }
        case 'done': {
          const stored = this._messages.find((m) => m.id === asstId);
          if (stored) {
            stored.content = assistantContent;
            stored.isStreaming = false;
            stored.thinking = this._currentThinking;
          }
          this._post({ type: 'updateMessage', id: asstId, content: assistantContent, isStreaming: false });
          this._post({ type: 'setWorking', working: false });
          break;
        }
        case 'error': {
          const d = ev.data as { message: string };
          this._post({ type: 'updateMessage', id: asstId, content: `⚠️ ${d.message}`, isStreaming: false });
          this._post({ type: 'setWorking', working: false });
          break;
        }
      }
    };

    try {
      await runAgent({
        prompt: fullPrompt,
        cwd,
        sessionId: this._sessionId,
        signal: this._abortController.signal,
        model,
        permissionMode: 'acceptEdits',
        onEvent: handleEvent,
      });
    } catch (err: unknown) {
      if (!this._abortController?.signal.aborted) {
        const msg = err instanceof Error ? err.message : String(err);
        this._post({ type: 'updateMessage', id: asstId, content: `⚠️ ${msg}`, isStreaming: false });
      }
      this._post({ type: 'setWorking', working: false });
    }
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private _uid(): string {
    return `m${++this._idCounter}_${Date.now()}`;
  }

  private _makeMessage(role: ChatMessage['role'], content: string, id?: string): ChatMessage {
    return { id: id ?? this._uid(), role, content, timestamp: Date.now() };
  }

  private _post(msg: ExtToWebviewMessage): void {
    this._panel?.webview.postMessage(msg);
  }

  private _buildHtml(webview: vscode.Webview): string {
    const dist = vscode.Uri.joinPath(this._context.extensionUri, 'webview-ui', 'dist');
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(dist, 'webview.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(dist, 'webview.css'));
    const nonce = randomNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none';
             style-src ${webview.cspSource} 'unsafe-inline';
             script-src 'nonce-${nonce}';
             img-src ${webview.cspSource} data:;
             font-src ${webview.cspSource};">
  <link rel="stylesheet" href="${styleUri}">
  <title>Claude Code</title>
</head>
<body>
  <div id="root"></div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function randomNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let nonce = '';
  for (let i = 0; i < 32; i++) nonce += chars[Math.floor(Math.random() * chars.length)];
  return nonce;
}
