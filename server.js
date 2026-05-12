const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const API_KEY = process.env.GEMINI_API_KEY;

const parseJSONResponse = (text) => {
  try {
    let cleanText = text;
    const marker = String.fromCharCode(96, 96, 96); 
    if (cleanText.includes(marker)) {
      const parts = cleanText.split(marker);
      if (parts.length >= 3) {
        let jsonPart = parts[1];
        if (jsonPart.startsWith("json\n")) jsonPart = jsonPart.substring(5);
        else if (jsonPart.startsWith("json")) jsonPart = jsonPart.substring(4);
        else if (jsonPart.startsWith("\n")) jsonPart = jsonPart.substring(1);
        cleanText = jsonPart;
      }
    }
    return JSON.parse(cleanText.trim());
  } catch (e) {
    console.error("Gagal parsing JSON dari AI:", text);
    return null;
  }
};

app.post('/api/translate', async (req, res) => {
  try {
    const { inputText, sourceLang, targetLang, tone } = req.body;
    if (!API_KEY) return res.status(500).json({ error: "API Key Gemini belum disetting di Backend." });

    const systemInstruction = `Anda adalah LingoAI, asisten penerjemah ahli dan guru bahasa.\nTugas Anda: Menerjemahkan kalimat dengan natural, kontekstual, dan sesuai tata bahasa asli. Jangan menerjemahkan literal/kaku.\n\nATURAN:\n1. Jika input pengguna ada typo atau grammar salah, perbaiki terlebih dahulu di field "correctedText" (jika sudah benar, isi dengan null).\n2. Berikan terjemahan yang paling natural untuk gaya bahasa (tone) yang diminta.\n3. Berikan pelafalan (phonetic) dari hasil terjemahan.\n4. Jelaskan struktur grammar atau idiom yang digunakan secara sederhana.\n5. Berikan daftar kata penting beserta artinya.\n6. Berikan contoh penggunaan dalam kalimat lain.\n7. Berikan variasi terjemahan lain (sinonim/cara lain mengatakan hal yang sama).\n\nOutput HARUS dalam format JSON murni dengan skema berikut:\n{\n  "detectedLanguage": "Nama bahasa asli",\n  "correctedText": "Teks yang diperbaiki (atau null)",\n  "translation": "Terjemahan natural",\n  "phonetic": "Cara membaca terjemahan",\n  "explanation": "Penjelasan grammar/konteks",\n  "importantWords": [{"word": "kata", "meaning": "arti"}],\n  "examples": ["contoh 1", "contoh 2"],\n  "variations": ["variasi 1", "variasi 2"]\n}`;

    const promptText = `Terjemahkan teks berikut:\nTeks: "${inputText}"\nDari: ${sourceLang}\nKe: ${targetLang}\nGaya Bahasa: ${tone}`;

    const payload = {
      contents: [{ parts: [{ text: promptText }] }],
      systemInstruction: { parts: [{ text: systemInstruction }] },
      generationConfig: { responseMimeType: "application/json" }
    };

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.error?.message || "Gagal menghubungi AI");
    }

    const data = await response.json();
    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsedData = parseJSONResponse(resultText);
    
    if (!parsedData) return res.status(500).json({ error: "Format output dari AI tidak valid." });
    res.json(parsedData);
  } catch (error) {
    console.error("Server Error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Backend LingoAI berjalan di http://localhost:${PORT}`);
});