import { LEVELS, type Level } from "./schemas.js";

export type PlacementQuestion = {
  id: string;
  level: Level;
  prompt: string;
  options: string[];
  answer: number;
};

/** Four questions per level. A level counts as passed with three right. */
export const QUESTIONS: PlacementQuestion[] = [
  { id: "a1-1", level: "A1", prompt: "Ich ___ jeden Montag ins Gym.", options: ["gehe", "gehst", "geht", "gehen"], answer: 0 },
  { id: "a1-2", level: "A1", prompt: "Wie ___ du? Ich heisse Jean.", options: ["heisst", "heisse", "heissen", "heisst ihr"], answer: 0 },
  { id: "a1-3", level: "A1", prompt: "Choose the right article: ___ Kletterhalle ist gross.", options: ["Der", "Die", "Das", "Den"], answer: 1 },
  { id: "a1-4", level: "A1", prompt: "What does \"Ich habe Hunger\" mean?", options: ["I am tired", "I am hungry", "I am thirsty", "I am late"], answer: 1 },

  { id: "a2-1", level: "A2", prompt: "Gestern ___ ich zwei Stunden gebouldert.", options: ["bin", "habe", "war", "hatte"], answer: 1 },
  { id: "a2-2", level: "A2", prompt: "Am Wochenende sind wir nach Bern ___.", options: ["gefahren", "gefahrt", "fahren", "fuhr"], answer: 0 },
  { id: "a2-3", level: "A2", prompt: "Ich spiele lieber mit ___ Freunden.", options: ["meine", "meinen", "meiner", "mein"], answer: 1 },
  { id: "a2-4", level: "A2", prompt: "Ich bleibe zu Hause, ___ ich krank bin.", options: ["weil", "denn", "aber", "trotzdem"], answer: 0 },

  { id: "b1-1", level: "B1", prompt: "Wenn ich mehr Zeit ___, würde ich öfter klettern.", options: ["habe", "hätte", "hatte", "haben"], answer: 1 },
  { id: "b1-2", level: "B1", prompt: "Das ist der Typ, ___ ich gestern geschrieben habe.", options: ["der", "den", "dem", "dessen"], answer: 2 },
  { id: "b1-3", level: "B1", prompt: "Ich freue mich ___ das Spiel am Freitag.", options: ["über", "auf", "an", "für"], answer: 1 },
  { id: "b1-4", level: "B1", prompt: "Er hat gesagt, dass er morgen nicht kommen ___.", options: ["kann", "könnt", "kannst", "können"], answer: 0 },

  { id: "b2-1", level: "B2", prompt: "Die Route ___ letztes Jahr neu geschraubt.", options: ["wurde", "würde", "war", "hat"], answer: 0 },
  { id: "b2-2", level: "B2", prompt: "___ des schlechten Wetters sind wir in die Halle gegangen.", options: ["Wegen", "Obwohl", "Trotz dem", "Weil"], answer: 0 },
  { id: "b2-3", level: "B2", prompt: "Er tut so, als ob er alles ___.", options: ["weiss", "wüsste", "wusste", "gewusst"], answer: 1 },
  { id: "b2-4", level: "B2", prompt: "Pick the closest meaning of \"Das ist mir Wurst.\"", options: ["I am hungry", "I don't care", "That's a lie", "I'm annoyed"], answer: 1 },
];

export function publicQuestions() {
  return QUESTIONS.map(({ answer: _answer, ...q }) => q);
}

/** Highest level passed with no gap below it, or null when A1 is not passed yet. */
export function scorePlacement(answers: Record<string, number>): { achieved: Level | null; perLevel: Record<Level, number> } {
  const perLevel = { A1: 0, A2: 0, B1: 0, B2: 0 } as Record<Level, number>;
  for (const q of QUESTIONS) if (answers[q.id] === q.answer) perLevel[q.level]++;
  let achieved: Level | null = null;
  for (const l of LEVELS) {
    if (perLevel[l] >= 3) achieved = l;
    else break;
  }
  return { achieved, perLevel };
}
