/**
 * Voice Audition Script — generates sample clips from ElevenLabs candidates.
 *
 * Usage: ELEVENLABS_API_KEY=<key> npx tsx scripts/audition-voice.ts
 *
 * Generates one sample per voice in scripts/voice-samples/.
 * Listen to each, then update AUDIO_CONFIG.voiceId in audio-config.ts.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { ElevenLabsClient } from "elevenlabs";

const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) {
	console.error("Set ELEVENLABS_API_KEY environment variable");
	process.exit(1);
}

const client = new ElevenLabsClient({ apiKey });

const SAMPLE_TEXT =
	"Four plus four. One, two, three, four, five, six, seven, eight! Four plus four is eight!";
const OUTPUT_DIR = "scripts/voice-samples";

// Candidate voices — warm, friendly, young adult
const CANDIDATES = [
	{ name: "Rachel", id: "21m00Tcm4TlvDq8ikWAM" },
	{ name: "Elli", id: "MF3mGyEYCl7XYWbV9V6O" },
	{ name: "Charlotte", id: "XB0fDUnXU5powFXDhCwa" },
	{ name: "Lily", id: "pFZP5JQG7iQjIQuC4Bku" },
];

async function main() {
	mkdirSync(OUTPUT_DIR, { recursive: true });

	for (const voice of CANDIDATES) {
		console.log(`Generating sample for ${voice.name} (${voice.id})...`);
		const audio = await client.generate({
			voice: voice.id,
			text: SAMPLE_TEXT,
			model_id: "eleven_multilingual_v2",
			voice_settings: { stability: 0.5, similarity_boost: 0.8 },
		});

		const chunks: Uint8Array[] = [];
		for await (const chunk of audio) {
			chunks.push(chunk);
		}
		const buffer = Buffer.concat(chunks);
		writeFileSync(`${OUTPUT_DIR}/${voice.name.toLowerCase()}.mp3`, buffer);
		console.log(`  Saved: ${OUTPUT_DIR}/${voice.name.toLowerCase()}.mp3`);
	}

	console.log("\n✅ Listen to samples in scripts/voice-samples/");
	console.log(
		"Then update AUDIO_CONFIG.voiceId in scripts/audio-config.ts with the chosen voice ID.",
	);
}

main().catch(console.error);
