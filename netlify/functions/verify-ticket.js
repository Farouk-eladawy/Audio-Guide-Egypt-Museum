const Airtable = require('airtable');

exports.handler = async (event, context) => {
  // Only allow POST
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { ticketId } = JSON.parse(event.body);

    // Configuration checks
    if (!process.env.AIRTABLE_API_KEY || !process.env.AIRTABLE_BASE_ID) {
      console.error("Missing Environment Variables");
      return {
        statusCode: 500,
        body: JSON.stringify({ success: false, message: 'Server configuration error' })
      };
    }

    const base = new Airtable({ apiKey: process.env.AIRTABLE_API_KEY }).base(process.env.AIRTABLE_BASE_ID);
    
    // Updated Table Name based on request: "List"
    // Fallback to Env var if specific var not set, but prioritize "List" logic
    const tableName = process.env.AIRTABLE_BOOKINGS_TABLE_NAME || 'List';

    // Search for the ticket using "Booking Nr."
    // We convert the field to string in the formula to handle both Number and Text field types safely
    const records = await base(tableName).select({
      filterByFormula: `{Booking Nr.} = '${ticketId}'`,
      maxRecords: 1
    }).firstPage();

    if (records.length === 0) {
      return {
        statusCode: 200,
        body: JSON.stringify({ success: false, error: 'invalid_ticket', message: 'Ticket not found' })
      };
    }

    const record = records[0];
    const fields = record.fields;
    
    // --- 1. Status Check ---
    // Accepted statuses: active, confirmed, paid (case insensitive)
    const statusRaw = fields['Booking Status'] || '';
    const status = statusRaw.toString().toLowerCase().trim();
    const validStatuses = ['active', 'confirmed', 'paid'];
    
    if (!validStatuses.includes(status)) {
       return {
        statusCode: 200,
        body: JSON.stringify({ success: false, error: 'expired', status: statusRaw, message: 'Ticket is not active' })
      };
    }

    // --- 2. Date Verification (Smart Cairo Time Comparison) ---
    const getCairoDate = () => {
      return new Date().toLocaleDateString("en-CA", { // Returns YYYY-MM-DD
        timeZone: "Africa/Cairo"
      });
    };

    const tripDateRaw = fields['Date Trip']; // Can be "2023-10-25" or "2023-10-25T10:00:00.000Z"
    
    if (tripDateRaw) {
        const todayCairo = getCairoDate();
        // Extract just the YYYY-MM-DD part from the Airtable date string
        const tripDate = tripDateRaw.substring(0, 10);

        if (tripDate !== todayCairo) {
            console.log(`Date Mismatch: Trip(${tripDate}) vs Cairo(${todayCairo})`);
            return {
                statusCode: 200,
                body: JSON.stringify({ 
                success: false, 
                error: 'wrong_date', 
                message: `Your trip is scheduled for ${tripDate}. Today is ${todayCairo}.` 
                })
            };
        }
    }
    // If Date Trip is empty, we assume it's an open ticket or valid (fallback behavior)

    // --- 3. Language/Guide Mapping ---
    // Maps "Arab", "English" etc. to ISO codes used by frontend
    const guideMap = {
        'arab': 'ar', 'arabic': 'ar',
        'english': 'en', 'uk': 'en', 'us': 'en',
        'french': 'fr', 'france': 'fr',
        'spanish': 'es', 'spain': 'es',
        'german': 'de', 'germany': 'de',
        'italian': 'it', 'italy': 'it',
        'chinese': 'zh', 'china': 'zh',
        'japanese': 'ja', 'japan': 'ja'
    };

    const guideRaw = (fields['Guide'] || 'English').toLowerCase().trim();
    const languageCode = guideMap[guideRaw] || 'en'; // Default to English

    // --- 4. Tour Type Normalization ---
    // Maps "Museum", "Citadel", "Both" to standard format
    let tourType = fields['Tour Type'] || 'Both';
    // Ensure consistent naming for frontend filtering
    if (tourType.toLowerCase().includes('museum')) tourType = 'Museum';
    else if (tourType.toLowerCase().includes('citadel')) tourType = 'Citadel';
    else tourType = 'Both';

    // Valid Ticket Response
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        ticket: {
          ticketId: fields['Booking Nr.'].toString(), // Ensure string for frontend
          customerName: fields['Customer Name'] || '',
          dateTrip: fields['Date Trip'],
          language: languageCode,
          tourType: tourType,
          status: statusRaw
        }
      })
    };

  } catch (error) {
    console.error('Verify Ticket Error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, error: 'server_error', message: error.message })
    };
  }
};