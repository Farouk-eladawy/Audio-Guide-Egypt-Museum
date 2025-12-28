const Airtable = require('airtable');

exports.handler = async (event, context) => {
  // Performance: Allow browser caching for 5 minutes (300 seconds)
  // This drastically reduces server functions invocations and speeds up navigation
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'public, max-age=300, stale-while-revalidate=600'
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

    // Dynamic grouping object
    const toursData = {}; 
    const globalBackgrounds = [];

    records.forEach(record => {
      const fields = record.fields;
      
      const formatUrl = (url) => {
        if (!url) return '';
        if (url.includes('res.cloudinary.com') && url.includes('/upload/') && !url.includes('f_auto')) {
          return url.replace('/upload/', '/upload/f_auto,q_auto/');
        }
        return url;
      };

      // 1. Audio Processing
      const rawAudio = fields['Audio URL'] || '';
      const audioUrls = rawAudio.split(/[\n,]+/).map(u => u.trim()).filter(u => u.length > 0);

      // 2. Image Processing
      const rawImages = fields['Images'] || '';
      const imageUrls = typeof rawImages === 'string' 
        ? rawImages.split(/[\n,]+/)
            .map(u => u.trim())
            .filter(u => u.length > 0)
            .map(formatUrl)
        : []; 

      // 3. Background Photos Extraction (From 'Background Photo Link' field)
      const rawBg = fields['Background Photo Link'] || '';
      if (rawBg) {
        const bgUrls = rawBg.split(/[\n,]+/)
          .map(u => u.trim())
          .filter(u => u.length > 0)
          .map(formatUrl);
        // Add to global list
        globalBackgrounds.push(...bgUrls);
      }

      // Prioritize 'Script', then 'Transcript', then 'Description'
      const descriptionText = fields['Script'] || fields['Transcript'] || fields['Description'] || '';

      const track = {
        id: fields['ID'] || record.id,
        title: fields['Title'] || 'Untitled',
        src: audioUrls,
        category: fields['Category'] || 'general',
        order: fields['Order'] || 99,
        images: imageUrls,
        description: descriptionText 
      };

      const sectionId = fields['Category'];
      const sectionTitleKey = fields['Section Title Key'] || sectionId || 'General';
      
      // DYNAMIC DISCOVERY: Use 'Tour Type' field directly as the key
      const tourType = fields['Tour Type'] || 'General'; 

      // Initialize Tour entry if not exists
      if (!toursData[tourType]) {
        toursData[tourType] = {}; 
      }

      // Initialize Section entry within Tour if not exists
      if (!toursData[tourType][sectionId]) {
        toursData[tourType][sectionId] = {
          id: sectionId,
          titleKey: sectionTitleKey,
          tracks: []
        };
      }

      toursData[tourType][sectionId].tracks.push(track);
    });

    // Convert the intermediate Maps to Arrays for the frontend
    const formattedTours = {};
    Object.keys(toursData).forEach(tourKey => {
      formattedTours[tourKey] = Object.values(toursData[tourKey]);
    });

    // Remove duplicates from background images to ensure clean slideshow
    const uniqueBackgrounds = [...new Set(globalBackgrounds)];

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        data: formattedTours,
        backgroundImages: uniqueBackgrounds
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