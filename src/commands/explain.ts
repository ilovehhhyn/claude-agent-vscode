import * as vscode from 'vscode';
import type { ChatPanelProvider } from '../webview/ChatPanel';
import { getSelectionContext } from '../utils/context';

export function registerExplainCommand(
  context: vscode.ExtensionContext,
  provider: ChatPanelProvider
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('claudeAgent.explain', async () => {
      const sel = getSelectionContext();
      if (!sel) {
        vscode.window.showInformationMessage('Claude Agent: Select some code to explain first.');
        return;
      }

      const prompt = buildExplainPrompt(sel.text, sel.file, sel.language);
      await vscode.commands.executeCommand('claudeAgentChat.focus');
      await provider.sendPrompt(prompt);
    })
  );
}

function buildExplainPrompt(code: string, file: string, language: string): string {
  return `Explain the following ${language} code from \`${file}\`. Describe what it does, how it works, and any important patterns or concepts.

\`\`\`${language}
${code}
\`\`\``;
}
