import * as vscode from 'vscode';

export interface PermissionResult {
  approved: boolean;
  remember?: boolean;
}

const SESSION_APPROVALS = new Set<string>();

/**
 * Shows a permission dialog for a tool operation.
 * Returns true if the user approves.
 */
export async function requestPermission(
  toolName: string,
  description: string,
  detail?: string
): Promise<PermissionResult> {
  // Check if already approved for this session
  const sessionKey = `${toolName}:${description}`;
  if (SESSION_APPROVALS.has(sessionKey)) {
    return { approved: true };
  }

  const config = vscode.workspace.getConfiguration('claudeAgent');
  if (config.get<boolean>('autoApproveEdits') && isEditTool(toolName)) {
    return { approved: true };
  }

  const message = `Claude Agent wants to use: **${toolName}**`;
  const options: vscode.MessageItem[] = [
    { title: 'Allow' },
    { title: 'Allow always (this session)' },
    { title: 'Deny', isCloseAffordance: true },
  ];

  const result = await vscode.window.showWarningMessage(
    message,
    { modal: true, detail: detail ?? description },
    ...options
  );

  if (!result || result.title === 'Deny') {
    return { approved: false };
  }

  if (result.title === 'Allow always (this session)') {
    SESSION_APPROVALS.add(sessionKey);
    return { approved: true, remember: true };
  }

  return { approved: true };
}

/**
 * Clears session-level permission approvals (call on new session).
 */
export function clearSessionApprovals(): void {
  SESSION_APPROVALS.clear();
}

function isEditTool(toolName: string): boolean {
  return ['Read', 'Edit', 'Write', 'Glob', 'Grep'].includes(toolName);
}
