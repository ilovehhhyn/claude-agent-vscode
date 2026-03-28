import * as vscode from 'vscode';
import type { ChatPanelProvider } from '../webview/ChatPanel';

export function registerChatCommand(
  context: vscode.ExtensionContext,
  provider: ChatPanelProvider
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('claudeAgent.chat', async (initialPrompt?: string) => {
      // Focus the chat panel
      await vscode.commands.executeCommand('claudeAgentChat.focus');

      if (initialPrompt) {
        await provider.sendPrompt(initialPrompt);
      } else {
        // Quick input for a one-off prompt without opening the full panel
        const prompt = await vscode.window.showInputBox({
          prompt: 'Ask Claude Agent',
          placeHolder: 'What would you like to do?',
        });
        if (prompt) await provider.sendPrompt(prompt);
      }
    })
  );
}
