import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';

/**
 * Opens a VS Code diff view comparing the original file with new content.
 */
export async function showDiff(
  filePath: string,
  newContent: string,
  title?: string
): Promise<void> {
  const originalUri = vscode.Uri.file(filePath);
  const fileName = path.basename(filePath);

  // Write new content to a temp file
  const tmpDir = os.tmpdir();
  const tmpFile = path.join(tmpDir, `claude-agent-${Date.now()}-${fileName}`);
  fs.writeFileSync(tmpFile, newContent, 'utf-8');
  const newUri = vscode.Uri.file(tmpFile);

  await vscode.commands.executeCommand(
    'vscode.diff',
    originalUri,
    newUri,
    title ?? `Claude Agent: ${fileName} (proposed changes)`
  );
}

/**
 * Applies text edits to a document and optionally shows a diff first.
 */
export async function applyEdit(
  filePath: string,
  newContent: string,
  showPreview = false
): Promise<boolean> {
  if (showPreview) {
    await showDiff(filePath, newContent);
    const choice = await vscode.window.showInformationMessage(
      'Apply these changes?',
      { modal: false },
      'Apply',
      'Reject'
    );
    if (choice !== 'Apply') return false;
  }

  const edit = new vscode.WorkspaceEdit();
  const uri = vscode.Uri.file(filePath);

  if (fs.existsSync(filePath)) {
    const doc = await vscode.workspace.openTextDocument(uri);
    const fullRange = new vscode.Range(
      doc.lineAt(0).range.start,
      doc.lineAt(doc.lineCount - 1).range.end
    );
    edit.replace(uri, fullRange, newContent);
  } else {
    edit.createFile(uri, { contents: Buffer.from(newContent) });
  }

  return vscode.workspace.applyEdit(edit);
}
