import * as vscode from 'vscode';
import type { ChatPanelProvider } from '../webview/ChatPanel';
import { getSelectionContext } from '../utils/context';

export function registerFixCommand(
  context: vscode.ExtensionContext,
  provider: ChatPanelProvider
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('claudeAgent.fix', async () => {
      const sel = getSelectionContext();
      if (!sel) {
        vscode.window.showInformationMessage('Claude Agent: Select some code to fix first.');
        return;
      }

      const prompt = buildFixPrompt(sel.text, sel.file, sel.language);
      await vscode.commands.executeCommand('claudeAgentChat.focus');
      await provider.sendPrompt(prompt);
    })
  );
}

function buildFixPrompt(code: string, file: string, language: string): string {
  return `Fix the following ${language} code in \`${file}\`. Identify any bugs, errors, or issues and apply the fixes directly to the file.

\`\`\`${language}
${code}
\`\`\`

Please fix the issues and explain what was wrong.`;
}
