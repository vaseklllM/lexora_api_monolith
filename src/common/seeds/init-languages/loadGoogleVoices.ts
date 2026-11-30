export type IVoice = {
  name: string;
  languageCodes: string[];
  ssmlGender: string;
  naturalSampleRateHertz: number;
};

export async function loadGoogleVoices(): Promise<IVoice[] | undefined> {
  if (!process.env.GOOGLE_API) {
    console.warn(
      '⚠️ GOOGLE_API is not set, seeding languages without TTS voices',
    );
    return undefined;
  }

  const res = await fetch(
    `https://texttospeech.googleapis.com/v1/voices?key=${process.env.GOOGLE_API}`,
    {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    },
  );

  if (!res.ok) {
    const errorText = await res.text();
    console.warn(
      `⚠️ Get voices failed, seeding without TTS voices: ${errorText}`,
    );
    return undefined;
  }

  const data: {
    voices: Array<IVoice>;
  } = await res.json();

  return data.voices;
}
