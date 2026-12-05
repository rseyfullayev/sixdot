import assert from "node:assert/strict";
import { afterEach, before, mock, test } from "node:test";
import { resolveVoiceIntent, voiceIntent } from "../src/voice-navigation.js";
import { synthesizeSpeech, transcribeAudio, VoiceProviderError } from "../src/voice-provider.js";

before(() => {
  process.env.OPENROUTER_API_KEY = "unit-test";
  process.env.OPENROUTER_BASE_URL = "https://unit-test.invalid/api/v1";
});
afterEach(() => mock.restoreAll());

test("voice navigation resolves only fixed destinations and local replies", () => {
  const context = { currentRoute: "/", authenticated: false, lessons: [{ lessonId: 1, title: "First shapes", letters: ["A", "B"] }] };
  const fields = { destination: null, lessonId: null, lessonAction: null, dot: null };
  assert.equal(resolveVoiceIntent({ ...fields, action: "navigate", destination: "lessons" }, "tr", context).route, "/lessons");
  assert.match(resolveVoiceIntent({ ...fields, action: "navigate", destination: "lessons" }, "tr", context).reply, /giriş/);
  assert.equal(resolveVoiceIntent({ ...fields, action: "navigate", destination: "register" }, "en", context).route, "/register");
  assert.equal(resolveVoiceIntent({ ...fields, action: "open_lesson", lessonId: 1 }, "en", context).route, "/lessons/1");
  assert.equal(resolveVoiceIntent({ ...fields, action: "open_lesson", lessonId: 999 }, "en", context).action, "clarify");
  assert.equal(resolveVoiceIntent({ ...fields, action: "practice_lesson", lessonId: 1 }, "en", context).route, "/practice?lesson=1");
  assert.equal(resolveVoiceIntent({ ...fields, action: "lesson_action", lessonAction: "next" }, "en", context).action, "clarify");
  assert.equal(resolveVoiceIntent({ ...fields, action: "lesson_action", lessonAction: "next" }, "en", { ...context, authenticated: true, currentRoute: "/lessons/1" }).action, "lesson_action");
  assert.equal(voiceIntent.safeParse({ ...fields, action: "navigate", destination: "https://example.com" }).success, false);
});

test("STT sends browser WebM to Whisper with the selected language", async () => {
  let chosenModel = "";
  const fetch = mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    const request = JSON.parse(String(init.body)) as { model: string; input_audio: { data: string; format: string }; language: string };
    chosenModel = request.model;
    assert.equal(request.input_audio.data, Buffer.from("recording").toString("base64"));
    assert.equal(request.input_audio.format, "webm");
    assert.equal(request.language, "tr");
    return new Response(JSON.stringify({ text: "  Dersleri aç.  " }), { headers: { "content-type": "application/json" } });
  });
  assert.equal(await transcribeAudio(Buffer.from("recording"), "webm", "tr"), "Dersleri aç.");
  assert.equal(chosenModel, "openai/whisper-large-v3-turbo");
  assert.equal(fetch.mock.callCount(), 1);
});

test("STT keeps MAI Transcribe for M4A audio", async () => {
  mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    const request = JSON.parse(String(init.body)) as { model: string; input_audio: { format: string } };
    assert.equal(request.model, "microsoft/mai-transcribe-2.5");
    assert.equal(request.input_audio.format, "m4a");
    return new Response(JSON.stringify({ text: "Dersleri aç." }), { headers: { "content-type": "application/json" } });
  });
  assert.equal(await transcribeAudio(Buffer.from("recording"), "m4a", "tr"), "Dersleri aç.");
});

test("TTS requests an approved Turkish voice and accepts audio bytes", async () => {
  mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    const request = JSON.parse(String(init.body)) as { model: string; input: string; voice: string; response_format: string };
    assert.equal(request.model, "microsoft/mai-voice-2.1-flash");
    assert.equal(request.input, "Dersler açılıyor.");
    assert.equal(request.voice, "tr-TR-Elif:MAI-Voice-2.1-Flash");
    assert.equal(request.response_format, "mp3");
    return new Response(Uint8Array.from([73, 68, 51]), { headers: { "content-type": "audio/mpeg" } });
  });
  assert.deepEqual(await synthesizeSpeech("Dersler açılıyor.", "tr"), Buffer.from([73, 68, 51]));
});

test("TTS refuses a successful non-audio response", async () => {
  mock.method(globalThis, "fetch", async () => new Response("{}", { headers: { "content-type": "application/json" } }));
  await assert.rejects(synthesizeSpeech("hello", "en"), VoiceProviderError);
});
