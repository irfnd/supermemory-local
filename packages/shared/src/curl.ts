import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_BIN = '/opt/homebrew/opt/curl-impersonate/bin/curl-impersonate';
const FALLBACK_DNS = '1.1.1.1,8.8.8.8';

export interface CurlRequestInit {
	method?: string;
	headers?: Record<string, string>;
	body?: string;
	timeoutMs?: number;
}

function dnsCandidates(): Array<string | undefined> {
	const primary = process.env.CURL_DNS_SERVERS?.trim() || undefined;
	const explicit = !!primary;
	const fallback = process.env.CURL_DNS_FALLBACK?.trim() || FALLBACK_DNS;
	if (explicit) return [primary, undefined];
	return [undefined, fallback];
}

function isDnsError(stderr: string): boolean {
	return /Resolving timed out|Could not resolve host|Timeout while contacting DNS servers/i.test(stderr);
}

// Bun's fetch cannot set TLS/HTTP2 fingerprints, so remote calls shell out to libcurl-impersonate.
// c-ares ignores macOS resolver; some home routers time out on it while office DNS blocks external UDP.
// We auto-fallback: try system resolver first, then public DNS (or vice versa when CURL_DNS_SERVERS is set).
export async function curlFetch(
	url: string,
	{ method = 'GET', headers = {}, body, timeoutMs = 5000 }: CurlRequestInit,
	impersonate: string,
): Promise<Response> {
	const out = path.join(os.tmpdir(), `curl-impersonate-${process.pid}-${Math.random().toString(36).slice(2)}`);

	const baseArgs = [
		'-sS',
		'--compressed',
		'--impersonate',
		impersonate,
		'-X',
		method,
		'-o',
		out,
		'-w',
		'%{http_code}',
		'--max-time',
		(timeoutMs / 1000).toFixed(3),
	];
	for (const [key, value] of Object.entries(headers)) baseArgs.push('-H', `${key}: ${value}`);
	if (body !== undefined) baseArgs.push('--data-binary', '@-');

	let lastErr = '';
	for (const dns of dnsCandidates()) {
		const args = [...baseArgs];
		if (dns) args.push('--dns-servers', dns);
		args.push(url);
		try {
			const proc = Bun.spawn([process.env.CURL_IMPERSONATE_BIN || DEFAULT_BIN, ...args], {
				stdin: body === undefined ? 'ignore' : Buffer.from(body),
				stdout: 'pipe',
				stderr: 'pipe',
			});
			const [status, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
			const exit = await proc.exited;
			if (exit !== 0) {
				lastErr = stderr.trim() || 'curl-impersonate exited non-zero';
				if (isDnsError(lastErr)) continue;
				throw new Error(lastErr);
			}
			return new Response(fs.readFileSync(out), { status: Number(status) || 502 });
		} catch (err) {
			const msg = (err as Error).message;
			if (isDnsError(msg)) {
				lastErr = msg;
				continue;
			}
			throw err;
		} finally {
			fs.rmSync(out, { force: true });
		}
	}
	throw new Error(lastErr || 'curl-impersonate dns failed');
}
