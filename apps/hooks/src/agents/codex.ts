import type { Project } from '@supermemory-local/client/project-resolver';
import type { Payload } from '@/payload.ts';
import { describeToolUse, type AgentAdapter } from '@/agents/agent.ts';
import { describeClaudeChange } from '@/agents/claude-code.ts';

const PATCHED_FILE = /^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm;

export class CodexAdapter implements AgentAdapter {
	readonly id = 'codex';
	readonly label = 'Codex CLI';
	readonly cachesStart = false;

	describeChange(payload: Payload, project: Project) {
		// apply_patch carries the whole patch as `command`; only the file names are worth remembering
		if (payload.tool_name === 'apply_patch') {
			const files = [...(payload.tool_input?.command ?? '').matchAll(PATCHED_FILE)].map((match) => match[1]);
			if (files.length) return describeToolUse(this.label, project, 'apply_patch', `File: ${files.join(', ')}`);
		}
		return describeClaudeChange(this.label, payload, project);
	}

	render(context: string) {
		return context;
	}
}
