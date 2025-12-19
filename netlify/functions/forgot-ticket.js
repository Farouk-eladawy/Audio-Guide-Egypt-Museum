exports.handler = async (event, context) => {
  // Only allow POST
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { contact } = JSON.parse(event.body);
    const webhookUrl = process.env.MAKE_WEBHOOK_URL;

    if (!webhookUrl) {
      console.error("Missing MAKE_WEBHOOK_URL environment variable");
      return {
        statusCode: 500,
        body: JSON.stringify({ success: false, message: 'Server configuration error' })
      };
    }

    if (!contact || contact.trim().length === 0) {
        return {
            statusCode: 400,
            body: JSON.stringify({ success: false, message: 'Contact information is required' })
        };
    }

    // Send data to Make.com Webhook
    // Note: Node.js 18+ has global fetch.
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
          contact: contact,
          timestamp: new Date().toISOString(),
          source: 'Egypt Audio Guide App'
      }),
    });

    if (response.ok) {
      return {
        statusCode: 200,
        body: JSON.stringify({ success: true, message: 'Request sent successfully' })
      };
    } else {
       const text = await response.text();
       console.error('Make.com Webhook Error:', text);
       return {
        statusCode: 502,
        body: JSON.stringify({ success: false, message: 'Failed to process request via automation.' })
      };
    }

  } catch (error) {
    console.error('Forgot Ticket Function Error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, message: error.message })
    };
  }
};