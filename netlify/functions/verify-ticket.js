const Airtable = require('airtable');

exports.handler = async (event, context) => {
  // Only allow POST
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { ticketId } = JSON.parse(event.body);

    // Check for all required environment variables including Table Name
    if (!process.env.AIRTABLE_API_KEY || !process.env.AIRTABLE_BASE_ID || !process.env.AIRTABLE_TABLE_NAME) {
      console.error("Missing Environment Variables");
      return {
        statusCode: 500,
        body: JSON.stringify({ success: false, message: 'Server configuration error' })
      };
    }

    const base = new Airtable({ apiKey: process.env.AIRTABLE_API_KEY }).base(process.env.AIRTABLE_BASE_ID);
    const tableName = process.env.AIRTABLE_TABLE_NAME;

    // Search for the ticket
    const records = await base(tableName).select({
      filterByFormula: `{Ticket ID} = '${ticketId}'`,
      maxRecords: 1
    }).firstPage();

    if (records.length === 0) {
      return {
        statusCode: 200, // Return 200 with success:false to handle gracefully in frontend
        body: JSON.stringify({ success: false, error: 'invalid_ticket', message: 'Ticket not found' })
      };
    }

    const record = records[0];
    const recordFields = record.fields;
    
    // 1. Check Status
    if (recordFields['Status'] !== 'Active') {
       return {
        statusCode: 200,
        body: JSON.stringify({ success: false, error: 'expired', status: recordFields['Status'], message: 'Ticket is not active' })
      };
    }

    // 2. Strict Date Verification (Cairo Time)
    // Helper function to get current date in Cairo as YYYY-MM-DD
    const getCairoDate = () => {
      return new Date().toLocaleDateString("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    };

    const todayCairo = getCairoDate();
    const tripDate = recordFields['Date Trip']; // Expected format YYYY-MM-DD from Airtable

    // If Date Trip exists, perform exact match against Cairo time
    if (tripDate && tripDate !== todayCairo) {
      console.log(`Date Mismatch: Trip(${tripDate}) vs Cairo(${todayCairo})`);
      return {
        statusCode: 200,
        body: JSON.stringify({ 
          success: false, 
          error: 'wrong_date', 
          message: `Trip date is ${tripDate}, but today in Cairo is ${todayCairo}.` 
        })
      };
    }

    // Valid Ticket
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        ticket: {
          ticketId: recordFields['Ticket ID'],
          customerName: recordFields['Customer Name'],
          dateTrip: recordFields['Date Trip'],
          language: recordFields['Language'] || 'en', // Default to English if not set
          tourType: recordFields['Tour Type'] || 'Both',
          status: recordFields['Status']
        }
      })
    };

  } catch (error) {
    console.error('Airtable Error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, error: 'server_error', message: error.message })
    };
  }
};