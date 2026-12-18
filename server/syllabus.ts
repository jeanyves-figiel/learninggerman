import { LEVELS, TRACKS, type Level, type Track } from "./schemas.js";

export type Unit = { id: string; level: Level; grammar: string; canDo: string };

/**
 * Grammar and can-do goals from A1 to B2, in teaching order.
 * Lessons wrap each unit in a scene from one of the learner's tracks.
 */
export const UNITS: Unit[] = [
  { id: "a1-01", level: "A1", grammar: "Present tense of regular verbs, sein and haben", canDo: "Introduce yourself and say what you do in your free time" },
  { id: "a1-02", level: "A1", grammar: "W-questions and yes/no questions, word order", canDo: "Ask someone about their day and their plans" },
  { id: "a1-03", level: "A1", grammar: "Articles der, die, das and plural forms", canDo: "Name things at the gym, the climbing hall and in a game" },
  { id: "a1-04", level: "A1", grammar: "Accusative with ein and kein, nicht vs kein", canDo: "Say what you have, want and don't want" },
  { id: "a1-05", level: "A1", grammar: "Modal verbs können, wollen, müssen", canDo: "Say what you can and want to do, make a plan" },
  { id: "a1-06", level: "A1", grammar: "Separable verbs and time expressions", canDo: "Arrange a time and place to meet" },
  { id: "a1-07", level: "A1", grammar: "Imperative (du, ihr, Sie)", canDo: "Give and follow short commands, like rope commands" },
  { id: "a2-01", level: "A2", grammar: "Perfect tense with haben", canDo: "Tell someone what you did yesterday" },
  { id: "a2-02", level: "A2", grammar: "Perfect tense with sein, movement verbs", canDo: "Describe a trip or a weekend" },
  { id: "a2-03", level: "A2", grammar: "Dative case: personal pronouns and articles", canDo: "Say what you like, what helps you and what hurts" },
  { id: "a2-04", level: "A2", grammar: "Two-way prepositions (in, auf, an...)", canDo: "Describe where things are and where you move them" },
  { id: "a2-05", level: "A2", grammar: "Subordinate clauses with weil and dass", canDo: "Give reasons and report opinions" },
  { id: "a2-06", level: "A2", grammar: "Comparative and superlative", canDo: "Compare routes, workouts, games and people" },
  { id: "a2-07", level: "A2", grammar: "Reflexive verbs", canDo: "Talk about your routine, recovery and how you feel" },
  { id: "a2-08", level: "A2", grammar: "Adjective endings after der and ein", canDo: "Describe people, places and gear in detail" },
  { id: "a2-09", level: "A2", grammar: "Simple past of sein, haben and modal verbs", canDo: "Talk about how something was and what you had to do" },
  { id: "b1-01", level: "B1", grammar: "Subordinate clauses with wenn, als and obwohl", canDo: "Tell a story with conditions and contrasts" },
  { id: "b1-02", level: "B1", grammar: "Konjunktiv II for wishes and polite requests", canDo: "Make polite requests and talk about wishes" },
  { id: "b1-03", level: "B1", grammar: "Relative clauses in all cases", canDo: "Describe someone or something precisely" },
  { id: "b1-04", level: "B1", grammar: "Verbs with prepositions, da- and wo- compounds", canDo: "Say what you are into, what you wait for and think about" },
  { id: "b1-05", level: "B1", grammar: "Infinitive clauses with zu, um... zu, ohne... zu", canDo: "Explain goals and methods in training and games" },
  { id: "b1-06", level: "B1", grammar: "Simple past in storytelling", canDo: "Narrate an event the way people write it" },
  { id: "b1-07", level: "B1", grammar: "Passive voice in the present and past", canDo: "Describe how things are done and organised" },
  { id: "b1-08", level: "B1", grammar: "Genitive and wegen, trotz, während", canDo: "Give causes and circumstances in a formal or written style" },
  { id: "b1-09", level: "B1", grammar: "Indirect questions and reported speech basics", canDo: "Report what someone asked or said in a chat" },
  { id: "b1-10", level: "B1", grammar: "Konjunktiv II past for regrets and hypotheses", canDo: "Talk about what would have happened" },
  { id: "b2-01", level: "B2", grammar: "Konjunktiv I for reported speech", canDo: "Report news and statements neutrally" },
  { id: "b2-02", level: "B2", grammar: "Passive with modal verbs and alternatives to the passive", canDo: "Explain rules and procedures" },
  { id: "b2-03", level: "B2", grammar: "Extended participle attributes", canDo: "Read dense written German, like patch notes or articles" },
  { id: "b2-04", level: "B2", grammar: "Two-part connectors (sowohl... als auch, je... desto)", canDo: "Build nuanced arguments" },
  { id: "b2-05", level: "B2", grammar: "Nominal style and functional verb phrases", canDo: "Understand and write formal messages" },
  { id: "b2-06", level: "B2", grammar: "Modal particles (doch, halt, eben, ja, mal)", canDo: "Sound natural, soften or sharpen what you say" },
  { id: "b2-07", level: "B2", grammar: "Subjective use of modal verbs (soll, muss, dürfte)", canDo: "Express rumours, assumptions and certainty" },
  { id: "b2-08", level: "B2", grammar: "Idioms and register: Swiss vs German usage", canDo: "Joke, tease and pick the right register in Zürich" },
];

/** First unit after the achieved level; A1 unit one when nothing is achieved yet. */
export function startUnitIndex(achieved: Level | null): number {
  if (!achieved) return 0;
  const next = LEVELS.indexOf(achieved) + 1;
  if (next >= LEVELS.length) return UNITS.length - 1;
  const idx = UNITS.findIndex((u) => u.level === LEVELS[next]);
  return idx === -1 ? UNITS.length - 1 : idx;
}

/** Rotate through the learner's chosen tracks, one per day. */
export function trackForDay(tracks: Track[], day: string): Track {
  const list = tracks.length ? tracks : [...TRACKS];
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  return list[n % list.length];
}
