exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { texts, targetLang } = JSON.parse(event.body);
    const apiKey = process.env.DEEPSEEK_API_KEY;

    if (!apiKey) {
      console.error("DEEPSEEK_API_KEY is missing");
      return { 
        statusCode: 500, 
        body: JSON.stringify({ error: 'Server configuration error: Missing API Key' }) 
      };
    }

    if (!texts || !Array.isArray(texts) || texts.length === 0) {
       return { statusCode: 400, body: JSON.stringify({ error: 'Invalid input' }) };
    }

    // Call DeepSeek API
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { 
            role: "system", 
            content: "You are a strict translation API. You receive a JSON array of strings and a target language. You must return ONLY a JSON array containing the translated strings. The length of the output array must match the input array exactly. Do not include Markdown formatting (like ```json), do not include explanations, and do not include keys. Just the raw array." 
          },
          { 
            role: "user", 
            content: `Target Language: ${targetLang}\nInput Array: ${JSON.stringify(texts)}` 
          }
        ],
        stream: false,
        temperature: 0.1 // Low temperature for deterministic output
      })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`DeepSeek API Error: ${response.status} ${errText}`);
    }
    
    const data = await response.json();
    let content = data.choices[0].message.content;
    
    // Robust Parsing: Remove Markdown code blocks if present
    content = content.replace(/```json/g, '').replace(/```/g, '').trim();

    let translated = [];
    try {
       // Attempt to parse the cleaned content
       translated = JSON.parse(content);
    } catch (e) {
       console.error("Failed to parse DeepSeek response:", content);
       // Fallback: Try to find array bracket pattern if garbage text exists
       const jsonMatch = content.match(/\[.*\]/s);
       if (jsonMatch) {
          try {
            translated = JSON.parse(jsonMatch[0]);
          } catch (e2) {
            return { statusCode: 500, body: JSON.stringify({ error: 'Translation parse error' }) };
          }
       } else {
          return { statusCode: 500, body: JSON.stringify({ error: 'Translation format invalid' }) };
       }
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ translated })
    };

  } catch (error) {
    console.error('Translation Function Error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message })
    };
  }
};