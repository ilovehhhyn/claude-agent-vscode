import * as vscode from 'vscode';
import type { ChatPanelProvider } from '../webview/ChatPanel';
import { getWorkingDirectory } from '../utils/context';

export function registerCommitCommand(
  context: vscode.ExtensionContext,
  provider: ChatPanelProvider
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('claudeAgent.commit', async () => {
      const cwd = getWorkingDirectory();
      const prompt = buildCommitPrompt(cwd);
      await vscode.commands.executeCommand('claudeAgentChat.focus');
      await provider.sendPrompt(prompt);
    })
  );
}

function buildCommitPrompt(cwd: string): string {
  return `Generate a concise, conventional commit message for the current staged changes in ${cwd}.

Steps:
1. Run \`git diff --cached\` to see staged changes
2. Analyze the changes
3. Write a commit message following the Conventional Commits format (e.g. feat:, fix:, chore:, refactor:)
4. Output the commit message clearly so I can copy it

If there are no staged changes, show the unstaged changes instead and suggest what to stage.`;
}
