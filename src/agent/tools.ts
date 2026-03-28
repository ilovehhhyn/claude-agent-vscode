export const ALLOWED_TOOLS = [
  'Read',
  'Write',
  'Edit',
  'Bash',
  'Glob',
  'Grep',
  'WebSearch',
  'WebFetch',
  'AskUserQuestion',
] as const;

export type AllowedToolName = typeof ALLOWED_TOOLS[number];

export const TOOL_ICONS: Record<string, string> = {
  Read: '📄',
  Write: '✏️',
  Edit: '🔧',
  Bash: '💻',
  Glob: '🔍',
  Grep: '🔎',
  WebSearch: '🌐',
  WebFetch: '🌍',
  AskUserQuestion: '❓',
  Agent: '🤖',
};

export const TOOL_LABELS: Record<string, string> = {
  Read: 'Reading file',
  Write: 'Writing file',
  Edit: 'Editing file',
  Bash: 'Running command',
  Glob: 'Searching files',
  Grep: 'Searching content',
  WebSearch: 'Web search',
  WebFetch: 'Fetching URL',
  AskUserQuestion: 'Asking question',
  Agent: 'Spawning agent',
};
