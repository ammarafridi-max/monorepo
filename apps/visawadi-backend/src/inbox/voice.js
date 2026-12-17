import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const voiceInputTypes = ['audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/aac', 'audio/mpeg', 'audio/ogg', 'audio/webm', 'audio/3gpp'];
export const voiceLimit = 16 * 1024 * 1024;
export const voiceMaxSeconds = 600;

const run = (command, args, timeout) => new Promise((resolve, reject) => {
  execFile(command, args, { timeout, maxBuffer: 1024 * 1024 }, (err) => (err ? reject(err) : resolve()));
});

export function createVoiceEncoder({ ffmpegPath = 'ffmpeg', timeoutMs = 60_000 } = {}) {
  return async function toVoiceNote(buffer) {
    const dir = await mkdtemp(join(tmpdir(), 'voice-'));
    try {
      const input = join(dir, 'input');
      const output = join(dir, 'voice.ogg');
      await writeFile(input, buffer);
      await run(ffmpegPath, [
        '-hide_banner', '-loglevel', 'error', '-nostdin', '-i', input, '-map', '0:a:0', '-vn',
        '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k', '-application', 'voip',
        '-t', String(voiceMaxSeconds), '-f', 'ogg', output,
      ], timeoutMs);
      return await readFile(output);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  };
}
