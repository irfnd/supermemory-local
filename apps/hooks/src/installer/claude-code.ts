import fs from 'node:fs';
import { LOGGER, type Logger } from '@supermemory-local/shared/logger';
import type { AgentInstaller } from '@/installer/agent-installer.ts';
import { INSTALLER_PATHS, type InstallerPaths } from '@/installer/config.ts';
import { ConfigFiles } from '@/installer/config-files.ts';
import { HookCommands } from '@/installer/hook-commands.ts';

export type HookEvent = [event: string, matcher: string, action: string];

export class ClaudeCodeInstaller implements AgentInstaller {
	readonly id: string = 'claude-code';
	protected readonly label: string = 'Claude Code';
	protected readonly events: HookEvent[] = [
		['SessionStart', 'startup|resume|clear|compact', 'start'],
		['UserPromptSubmit', '', 'sync'],
		['PostToolUse', 'Write|Edit|MultiEdit|NotebookEdit|Bash', 'change'],
		['Stop', '', 'stop'],
		['PostCompact', '', 'compact'],
	];

	constructor(
		protected readonly paths: InstallerPaths,
		private readonly files: ConfigFiles,
		private readonly commands: HookCommands,
		protected readonly logger: Logger,
	) {}

	protected get file() {
		return this.paths.claudeSettings;
	}

	install() {
		this.logger.info(`\n→ Configuring ${this.label} hooks (${this.file})...`);
		const settings = this.files.read(this.file);
		const hooks = (settings.hooks ??= {});
		for (const [event, matcher, action] of this.events) {
			hooks[event] = [...this.files.withoutOurs(hooks[event]), { matcher, hooks: [this.commands.entry(this.id, action)] }];
		}
		this.files.write(this.file, settings);
		this.logger.info(`✓ ${this.label} hooks installed successfully.`);
	}

	uninstall() {
		this.logger.info(`\n→ Removing ${this.label} hooks (${this.file})...`);
		if (!fs.existsSync(this.file)) return;
		const settings = this.files.read(this.file);
		for (const event of Object.keys(settings.hooks ?? {})) {
			settings.hooks[event] = this.files.withoutOurs(settings.hooks[event]);
		}
		this.files.write(this.file, settings);
		this.logger.info(`✓ ${this.label} hooks uninstalled.`);
	}
}
