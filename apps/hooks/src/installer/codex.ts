import { ClaudeCodeInstaller, type HookEvent } from '@/installer/claude-code.ts';

export class CodexInstaller extends ClaudeCodeInstaller {
	override readonly id = 'codex';
	protected override readonly label = 'Codex CLI';
	// no PostCompact: its payload has no summary text
	protected override readonly events: HookEvent[] = [
		['SessionStart', 'startup|resume|clear|compact|fork', 'start'],
		['UserPromptSubmit', '', 'sync'],
		['PostToolUse', 'Bash|apply_patch', 'change'],
		['Stop', '', 'stop'],
	];

	protected override get file() {
		return this.paths.codexHooks;
	}

	override install() {
		super.install();
		this.logger.info('   [action needed] Codex skips untrusted hooks: run `codex`, then /hooks, and trust them.');
	}
}
