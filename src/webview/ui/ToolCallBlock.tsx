import React, { useState } from 'react';
import type { ToolCallInfo } from '../../shared/types';
import { TOOL_ICONS } from '../../agent/tools';

interface Props {
  toolCall: ToolCallInfo;
}

export function ToolCallBlock({ toolCall }: Props) {
  const [open, setOpen] = useState(false);

  const icon = TOOL_ICONS[toolCall.name] ?? '⚙️';
  const { label, detail } = getSummary(toolCall.name, toolCall.input, toolCall.status);

  return (
    <div className="tool-call">
      <div
        className="tool-call-header"
        onClick={() => setOpen((o) => !o)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setOpen((o) => !o)}
      >
        <span className="tool-icon">{icon}</span>
        <div className="tool-info">
          <div className="tool-name">
            {label}
            {detail && <span className="tool-detail"> — {detail}</span>}
          </div>
        </div>
        <StatusBadge status={toolCall.status} toolName={toolCall.name} />
        <span className={`tool-chevron${open ? ' tool-chevron--open' : ''}`}>▶</span>
      </div>

      {open && (
        <div className="tool-body">
          {/* Show diff for Edit tool */}
          {toolCall.name === 'Edit' && toolCall.input.old_string !== undefined && toolCall.input.new_string !== undefined ? (
            <div className="tool-section">
              <div className="tool-section-label">Changes</div>
              <DiffView
                oldStr={String(toolCall.input.old_string)}
                newStr={String(toolCall.input.new_string)}
              />
            </div>
          ) : (
            <div className="tool-section">
              <div className="tool-section-label">Input</div>
              <pre className="tool-code">{formatInput(toolCall.name, toolCall.input)}</pre>
            </div>
          )}

          {/* Output */}
          {toolCall.output !== undefined && (
            <div className="tool-section">
              <div className="tool-section-label">Output</div>
              <pre className={`tool-code tool-code--output${toolCall.status === 'error' ? ' tool-code--error' : ''}`}>
                {toolCall.output || '(empty)'}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Diff View ────────────────────────────────────────────────────────────────

function DiffView({ oldStr, newStr }: { oldStr: string; newStr: string }) {
  const oldLines = oldStr.split('\n');
  const newLines = newStr.split('\n');
  return (
    <div className="diff-view">
      {oldLines.map((line, i) => (
        <div key={`old-${i}`} className="diff-line diff-line--removed">
          <span className="diff-marker">-</span>
          <span className="diff-line-text">{line}</span>
        </div>
      ))}
      {newLines.map((line, i) => (
        <div key={`new-${i}`} className="diff-line diff-line--added">
          <span className="diff-marker">+</span>
          <span className="diff-line-text">{line}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status, toolName }: { status: ToolCallInfo['status']; toolName: string }) {
  if (status === 'running') {
    return (
      <span className="tool-status tool-status--running">
        <span className="spinner" />
        Running
      </span>
    );
  }
  if (status === 'done') {
    const doneLabel = toolName === 'Edit' ? 'Modified' : toolName === 'Write' ? 'Written' : toolName === 'Bash' ? 'Done' : '✓ Done';
    return <span className="tool-status tool-status--done">{doneLabel}</span>;
  }
  return <span className="tool-status tool-status--error">✗ Error</span>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getSummary(
  name: string,
  input: Record<string, unknown>,
  _status: ToolCallInfo['status']
): { label: string; detail: string } {
  if (name === 'Edit') {
    const filePath = String(input.file_path ?? input.path ?? '');
    const fileName = filePath.split('/').pop() ?? filePath;
    return { label: `Edit ${fileName}`, detail: '' };
  }
  if (name === 'Write') {
    const filePath = String(input.file_path ?? input.path ?? '');
    const fileName = filePath.split('/').pop() ?? filePath;
    return { label: `Write ${fileName}`, detail: '' };
  }
  if (name === 'Read') {
    const filePath = String(input.file_path ?? input.path ?? '');
    const fileName = filePath.split('/').pop() ?? filePath;
    return { label: `Read ${fileName}`, detail: '' };
  }
  if (name === 'Bash') {
    const cmd = String(input.command ?? input.cmd ?? '');
    const short = cmd.length > 60 ? cmd.slice(0, 60) + '…' : cmd;
    return { label: 'Bash', detail: short };
  }
  if (name === 'Glob') return { label: 'Glob', detail: String(input.pattern ?? '') };
  if (name === 'Grep') return { label: 'Grep', detail: String(input.pattern ?? '') };
  if (name === 'WebSearch') return { label: 'WebSearch', detail: String(input.query ?? '') };
  if (name === 'WebFetch') return { label: 'WebFetch', detail: String(input.url ?? '') };
  return { label: name, detail: '' };
}

function formatInput(name: string, input: Record<string, unknown>): string {
  if (name === 'Bash' && input.command) return String(input.command);
  if ((name === 'Read' || name === 'Write') && input.file_path) {
    const extra = input.content
      ? `\n\n${String(input.content).slice(0, 500)}${String(input.content).length > 500 ? '\n…' : ''}`
      : '';
    return String(input.file_path) + extra;
  }
  return JSON.stringify(input, null, 2);
}
