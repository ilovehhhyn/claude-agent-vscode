import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

/**
 * Gets contextual information about the current workspace and editor state.
 */
export function getWorkspaceContext(): string {
  const parts: string[] = [];

  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (workspaceFolders?.length) {
    parts.push(`Workspace: ${workspaceFolders[0].uri.fsPath}`);
  }

  const editor = vscode.window.activeTextEditor;
  if (editor) {
    const filePath = editor.document.uri.fsPath;
    const relativePath = workspaceFolders?.length
      ? path.relative(workspaceFolders[0].uri.fsPath, filePath)
      : filePath;
    parts.push(`Current file: ${relativePath}`);
    parts.push(`Language: ${editor.document.languageId}`);
  }

  return parts.join('\n');
}

/**
 * Gets the selected text and file context for commands like Fix/Explain.
 */
export function getSelectionContext(): { text: string; file: string; language: string; range: vscode.Range } | null {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return null;

  const selection = editor.selection;
  if (selection.isEmpty) return null;

  const text = editor.document.getText(selection);
  const workspaceFolders = vscode.workspace.workspaceFolders;
  const file = workspaceFolders?.length
    ? path.relative(workspaceFolders[0].uri.fsPath, editor.document.uri.fsPath)
    : editor.document.uri.fsPath;

  return {
    text,
    file,
    language: editor.document.languageId,
    range: selection,
  };
}

/**
 * Gets the working directory for the agent (workspace root or cwd).
 */
export function getWorkingDirectory(): string {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd();
}

/**
 * Checks if a .env file exists in the workspace root and loads API key from it.
 */
export function getApiKey(): string | undefined {
  const config = vscode.workspace.getConfiguration('claudeAgent');
  const configKey = config.get<string>('apiKey');
  if (configKey) return configKey;

  // Try workspace .env
  const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (workspaceRoot) {
    const envPath = path.join(workspaceRoot, '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf-8');
      const match = content.match(/^ANTHROPIC_API_KEY=(.+)$/m);
      if (match) return match[1].trim();
    }
  }

  return process.env.ANTHROPIC_API_KEY;
}
