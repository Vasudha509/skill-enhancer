const axios = require('axios');
require('dotenv').config();

async function getGeminiResponse(prompt) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY not configured');
    }
    
    console.log('📤 Calling Gemini 2.0 Flash...');
    console.log('🔑 Using API key:', apiKey.substring(0, 20) + '...');
    
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 8192,
          topP: 0.95,
          topK: 40
        }
      },
      {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    );
    
    if (!response.data?.candidates?.[0]?.content?.parts?.[0]?.text) {
      console.error('❌ Invalid Gemini response structure');
      throw new Error('Invalid response from Gemini API');
    }
    
    const text = response.data.candidates[0].content.parts[0].text;
    console.log('✅ Gemini response received');
    console.log('📏 Response length:', text.length, 'characters');
    
    return text;
    
  } catch (error) {
    if (error.response) {
      const status = error.response.status;
      const errorData = error.response.data;
      
      console.error('❌ Gemini API Error:', {
        status,
        message: errorData.error?.message || 'Unknown error'
      });
      
      if (status === 429) {
        throw new Error('QUOTA_EXCEEDED: API limit reached. Using fallback questions.');
      } else if (status === 403) {
        throw new Error('API_KEY_INVALID: Please create a new API key.');
      } else if (status === 401) {
        throw new Error('UNAUTHORIZED: API key authentication failed.');
      }
      
      throw new Error(`Gemini API error: ${status}`);
    } else if (error.request) {
      console.error('❌ No response from Gemini API');
      throw new Error('Network error or timeout');
    } else {
      console.error('❌ Gemini API Error:', error.message);
      throw error;
    }
  }
}

module.exports = { getGeminiResponse };