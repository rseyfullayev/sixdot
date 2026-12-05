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
  assert.deepEqual(resolveVoiceIntent({ intent: "navigate", destination: "lessons" }, "tr", "/dashboard"), {
    intent: "navigate", destination: "lessons", route: "/lessons", reply: "Dersler açılıyor.",
  });
  assert.equal(resolveVoiceIntent({ intent: "explain", destination: "progress" }, "en", "/dashboard").route, null);
  assert.match(resolveVoiceIntent({ intent: "repeat", destination: null }, "en", "/practice").reply, /six-dot patterns/);
  assert.equal(resolveVoiceIntent({ intent: "navigate", destination: null }, "en", "/dashboard").intent, "clarify");
  assert.equal(voiceIntent.safeParse({ intent: "navigate", destination: "https://example.com" }).success, false);
});

test("STT sends base64 recording and language to the selected OpenRouter model", async () => {
  const fetch = mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    const request = JSON.parse(String(init.body)) as { model: string; input_audio: { data: string; format: string }; language: string };
    assert.equal(request.model, "microsoft/mai-transcribe-2.5");
    assert.equal(request.input_audio.data, Buffer.from("recording").toString("base64"));
    assert.equal(request.input_audio.format, "webm");
    assert.equal(request.language, "tr");
    return new Response(JSON.stringify({ text: "  Dersleri aç.  " }), { headers: { "content-type": "application/json" } });
  });
  assert.equal(await transcribeAudio(Buffer.from("recording"), "webm", "tr"), "Dersleri aç.");
  assert.equal(fetch.mock.callCount(), 1);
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
