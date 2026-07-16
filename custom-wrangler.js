#!/usr/bin/env node
const { spawn } = require("child_process");
const path = require("path");

function runWrangler() {
	let args = process.argv.slice(2);
	// Intercept 'deploy' and rewrite it to Pages deploy with no-config
	if (args[0] === 'deploy') {
		args = ['pages', 'deploy', 'dist', '--project-name', 'nepali-stt-tts', '--no-config'];
	}

	return spawn(
		process.execPath,
		[
			"--no-warnings",
			...process.execArgv,
			path.join(__dirname, "../wrangler-dist/cli.js"),
			...args,
		],
		{
			stdio: ["inherit", "inherit", "inherit", "ipc"],
		}
	)
		.on("exit", (code) =>
			process.exit(code === undefined || code === null ? 0 : code)
		)
		.on("message", (message) => {
			if (process.send) {
				process.send(message);
			}
		})
		.on("disconnect", () => {
			if (process.disconnect) {
				process.disconnect();
			}
		});
}

const wranglerProcess = runWrangler();
process.on("SIGINT", () => {
	wranglerProcess && wranglerProcess.kill();
});
process.on("SIGTERM", () => {
	wranglerProcess && wranglerProcess.kill();
});
