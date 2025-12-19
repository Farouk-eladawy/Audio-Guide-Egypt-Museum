const Airtable = require('airtable');

exports.handler = async (event, context) => {
  const headers = {
    'Content-Type': 'application/json'
  };

  if (event.httpMethod !== 'GET') {
    return { 
      statusCode: 405, 
      headers,
      body: JSON.stringify({ message: 'Method Not Allowed' }) 
    };
  }

  try {
    if (!process.env.AIRTABLE_API_KEY || !process.env.AIRTABLE_BASE_ID || !process.env.AIRTABLE_CONTENT_TABLE_NAME) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ success: false, message: 'Server configuration error: Missing Content Table Vars' })
      };
    }

    const base = new Airtable({ apiKey: process.env.AIRTABLE_API_KEY }).base(process.env.AIRTABLE_BASE_ID);
    const tableName = process.env.AIRTABLE_CONTENT_TABLE_NAME;
    
    // Fetch all records sorted by Order
    const records = await base(tableName).select({
      sort: [{ field: "Order", direction: "asc" }]
    }).all();

    const museumSectionsMap = new Map();
    const citadelSectionsMap = new Map();

    records.forEach(record => {
      const fields = record.fields;
      
      const rawAudio = fields['Audio URL'] || '';
      // Handle multiple URLs separated by comma or newline
      const audioUrls = rawAudio.split(/[\n,]+/).map(u => u.trim()).filter(u => u.length > 0);

      // Process Images: Split by comma/newline and optimize for Cloudinary
      const rawImages = fields['Images'] || '';
      const imageUrls = typeof rawImages === 'string' 
        ? rawImages.split(/[\n,]+/)
            .map(u => u.trim())
            .filter(u => u.length > 0)
            .map(url => {
              // Cloudinary Optimization for HEIC/WebP support:
              // Inject 'f_auto,q_auto' if it's a Cloudinary upload URL and missing parameters.
              if (url.includes('res.cloudinary.com') && url.includes('/upload/') && !url.includes('f_auto')) {
                return url.replace('/upload/', '/upload/f_auto,q_auto/');
              }
              return url;
            })
        : []; 

      // Map Airtable fields to App Interface
      const track = {
        id: fields['ID'] || record.id,
        title: fields['Title'] || 'Untitled',
        src: audioUrls,
        category: fields['Category'] || 'general',
        order: fields['Order'] || 99,
        images: imageUrls
      };

      const sectionId = fields['Category'];
      const sectionTitleKey = fields['Section Title Key'] || 'section_unknown';
      const tourType = fields['Tour Type'];

      const targetMap = tourType === 'Citadel' ? citadelSectionsMap : museumSectionsMap;

      if (!targetMap.has(sectionId)) {
        targetMap.set(sectionId, {
          id: sectionId,
          titleKey: sectionTitleKey,
          tracks: []
        });
      }

      targetMap.get(sectionId).tracks.push(track);
    });

    // Convert Maps to Arrays
    const museumData = Array.from(museumSectionsMap.values());
    const citadelData = Array.from(citadelSectionsMap.values());

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        data: {
          museum: museumData,
          citadel: citadelData
        }
      })
    };

  } catch (error) {
    console.error('Content Fetch Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, message: error.message })
    };
  }
};