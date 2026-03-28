let listSessionsFn: any;
let getSessionInfoFn: any;

async function loadSdk() {
  if (!listSessionsFn) {
    const sdk = await import('@anthropic-ai/claude-agent-sdk');
    listSessionsFn = sdk.listSessions;
    getSessionInfoFn = sdk.getSessionInfo;
  }
}

export interface SessionSummary {
  sessionId: string;
  cwd: string;
  createdAt?: string;
  tag?: string;
}

export async function getSessions(limit = 20): Promise<SessionSummary[]> {
  try {
    await loadSdk();
    const sessions = await listSessionsFn({ limit });
    return sessions.map((s: any) => ({
      sessionId: s.sessionId,
      cwd: s.cwd || '',
      tag: s.tag || undefined,
    }));
  } catch {
    return [];
  }
}

export async function getSessionById(sessionId: string): Promise<SessionSummary | null> {
  try {
    await loadSdk();
    const info = await getSessionInfoFn(sessionId);
    return {
      sessionId,
      cwd: '',
      createdAt: info.createdAt,
      tag: info.tag || undefined,
    };
  } catch {
    return null;
  }
}
