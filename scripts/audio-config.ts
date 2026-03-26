/**
 * Audio generation configuration.
 * Voice ID to be set after audition (see audition-voice.ts).
 */
export const AUDIO_CONFIG = {
	/** ElevenLabs voice ID — Matilda (warm, peppy, kid-friendly) */
	voiceId: "XrExE9yKIg1WjnnlVkGX",

	/** Voice settings per clip category */
	voiceSettings: {
		counting: { stability: 0.3, similarity_boost: 0.75, style: 0.7 },
		problems: { stability: 0.3, similarity_boost: 0.75, style: 0.7 },
		sentences: { stability: 0.3, similarity_boost: 0.75, style: 0.7 },
		ui: { stability: 0.25, similarity_boost: 0.75, style: 0.8 },
		navigation: { stability: 0.25, similarity_boost: 0.75, style: 0.8 },
	},

	/** Static UI feedback clip texts */
	uiClips: {
		correct: "That's right!",
		thats_right: "That's right!",
		you_got_it: "You got it!",
		nice_job: "Nice job!",
		not_quite: "Not quite!",
		try_again: "Try again!",
		almost: "Almost!",
		enemy_defeated: "You did it!!",
		earned_a_star: "You earned a star!",
		boss_defeated: "You defeated the boss!",
	},

	/** Comparison challenge / intent clip texts */
	comparisonClips: {
		bigger_than: "Bigger than",
		smaller_than: "Smaller than",
		equal_to: "Equal to",
	},

	/** Navigation/tutorial clip texts */
	navigationClips: {
		watch_this: "Watch this!",
		your_turn: "Your turn!",
		now_you: "Now you!",
		amazing_run: "Amazing run!",
		great_run: "Great run!",
		whats_your_name: "What's your name?",
		choose_your_hero: "Choose your hero!",
		start_playing: "Let's start playing!",
		tier_unlock_1: "You unlocked Addition Basics!",
		tier_unlock_2: "You unlocked Addition Advanced!",
		tier_unlock_3: "You unlocked Missing Numbers!",
		tier_unlock_4: "You unlocked Subtraction Basics!",
		tier_unlock_5: "You unlocked Subtraction Advanced!",
		tier_unlock_6: "You unlocked Mixed Operations!",
	},
} as const;
