import * as vscode from 'vscode';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { ChatPanelProvider } from './webview/ChatPanel';
import { registerChatCommand } from './commands/chat';
import { registerFixCommand } from './commands/fix';
import { registerExplainCommand } from './commands/explain';
import { registerCommitCommand } from './commands/commit';

export function activate(context: vscode.ExtensionContext): void {
  // Load .env from workspace root and extension dir
  const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (workspaceRoot) dotenv.config({ path: path.join(workspaceRoot, '.env') });
  dotenv.config({ path: path.join(context.extensionPath, '.env') });

  // Warn if no API key
  const hasKey =
    vscode.workspace.getConfiguration('claudeAgent').get<string>('apiKey') ||
    process.env.ANTHROPIC_API_KEY;

  if (!hasKey) {
    vscode.window
      .showWarningMessage(
        'Claude Agent: No API key found. Set ANTHROPIC_API_KEY or configure in settings.',
        'Open Settings'
      )
      .then((sel) => {
        if (sel === 'Open Settings') {
          vscode.commands.executeCommand('workbench.action.openSettings', 'claudeAgent.apiKey');
        }
      });
  }

  const provider = new ChatPanelProvider(context);

  // Track active editor and notify panel
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      if (editor?.document) {
        provider.notifyActiveEditor(editor.document.fileName, editor.document.uri.fsPath);
      }
    })
  );

  // Register slash commands
  registerChatCommand(context, provider);
  registerFixCommand(context, provider);
  registerExplainCommand(context, provider);
  registerCommitCommand(context, provider);

  // Open chat panel on the right
  context.subscriptions.push(
    vscode.commands.registerCommand('claudeAgent.openChat', () => {
      provider.openOrShow();
    })
  );

  // New session
  context.subscriptions.push(
    vscode.commands.registerCommand('claudeAgent.newSession', () => {
      provider.newSession();
    })
  );
}

export function deactivate(): void {}
