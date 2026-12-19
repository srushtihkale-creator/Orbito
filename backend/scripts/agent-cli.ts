import { config } from 'dotenv';
import { runAgentText } from '@/agent/run-agent';
import { closeDb } from '@/db/client';
import { confirmationService } from '@/services/confirmation.service';
import { taskService } from '@/services/task.service';

config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });

async function main() {
  const message = process.argv.slice(2).join(' ').trim();
  const userId = process.env.ORBITO_CLI_USER_ID?.trim();

  if (!message) {
    console.error('Usage: npm run agent:cli -- "<your message>"');
    process.exitCode = 1;
    return;
  }
  if (!userId) {
    console.error('Set ORBITO_CLI_USER_ID to an existing user id in the database before running agent:cli.');
    process.exitCode = 1;
    return;
  }

  const timezone = process.env.APP_TIMEZONE || 'Asia/Kolkata';

  console.log(`\n[Orbito Agent CLI] User prompt: ${message}\n`);
  const result = await runAgentText({
    ctx: {
      userId,
      conversationId: null,
      now: new Date(),
      timezone,
      taskService,
      confirmationService,
      onToolTrace: (trace) => {
        console.log(`  [step ${trace.stepIndex}] tool=${trace.toolName} status=${trace.status} (${trace.durationMs}ms)`);
        console.log(`    args:   ${JSON.stringify(trace.arguments)}`);
        console.log(`    result: ${JSON.stringify(trace.result)}`);
      },
    },
    messages: [{ role: 'user', content: message }],
  });

  console.log(`\n[Final answer | steps=${result.stepCount} | hitStepLimit=${result.hitStepLimit}]`);
  console.log(result.text);
  if (result.usage) {
    console.log(`\n[Tokens] ${JSON.stringify(result.usage)}`);
  }
}

main()
  .catch((error) => {
    console.error('Agent CLI failed:', error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
