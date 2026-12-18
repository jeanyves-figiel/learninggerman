# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- App version one: an iPhone web app that is the whole German learning system, built around the learner's own life (#1).
- Lifestyle profile (gym, climbing, games, Instagram, dating) and a 16-question placement test from A1 to B2 that sets the starting unit (#2).
- Syllabus of 34 units from A1 to B2, and a daily lesson written by Claude (`claude-opus-5-5`, structured output) from the profile: scene, grammar, words and drills, in Swiss Standard German with a Züritüütsch line beside each sentence (#3).
- Capture from pasted text or screenshots: Claude turns them into cards and drops other people's personal data (#4).
- Spaced-repetition review with a daily cap on new cards, and a gym mode with sets of five cards, big buttons, read-aloud and a rest timer (#5).
- 150 starter sentences, 30 per track, with Zürich German forms awaiting a native speaker's check (#6, #7).
- Demo tutor that builds lessons from the starter deck when no Anthropic API key is set, for local development and tests.
- Passcode login, SQLite storage, Dockerfile, Fly.io configs for staging and production, CI, staging deploy on merge and a manual "Promote to production" workflow (#8).
