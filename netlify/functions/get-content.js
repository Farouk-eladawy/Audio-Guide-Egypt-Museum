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

    // Dynamic grouping object
    const toursData = {}; 

    records.forEach(record => {
      const fields = record.fields;
      
      const rawMixedUrls = fields['Audio URL'] || '';
      const mixedUrls = rawMixedUrls.split(/[\n,]+/).map(u => u.trim()).filter(u => u.length > 0);

      // Separate Audio and Images from the 'Audio URL' field based on extension
      const audioUrls = [];
      const extractedImages = [];
      
      const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.svg'];

      mixedUrls.forEach(url => {
          const lowerUrl = url.toLowerCase();
          const isImage = imageExtensions.some(ext => lowerUrl.includes(ext));
          
          if (isImage) {
              // Fix Cloudinary URLs for optimization if present
              if (url.includes('res.cloudinary.com') && url.includes('/upload/') && !url.includes('f_auto')) {
                  extractedImages.push(url.replace('/upload/', '/upload/f_auto,q_auto/'));
              } else {
                  extractedImages.push(url);
              }
          } else {
              audioUrls.push(url);
          }
      });

      // Also process the dedicated 'Images' field if it exists
      const rawImagesField = fields['Images'] || '';
      if (typeof rawImagesField === 'string') {
          const fieldImages = rawImagesField.split(/[\n,]+/).map(u => u.trim()).filter(u => u.length > 0);
          fieldImages.forEach(url => {
              if (url.includes('res.cloudinary.com') && url.includes('/upload/') && !url.includes('f_auto')) {
                  extractedImages.push(url.replace('/upload/', '/upload/f_auto,q_auto/'));
              } else {
                  extractedImages.push(url);
              }
          });
      }

      // Prioritize 'Script', then 'Transcript', then 'Description'
      const descriptionText = fields['Script'] || fields['Transcript'] || fields['Description'] || '';

      const track = {
        id: fields['ID'] || record.id,
        title: fields['Title'] || 'Untitled',
        src: audioUrls, // Only actual audio files
        category: fields['Category'] || 'general',
        order: fields['Order'] || 99,
        images: extractedImages, // Combined images from 'Audio URL' and 'Images' field
        description: descriptionText 
      };

      const sectionId = fields['Category'];
      const sectionTitleKey = fields['Section Title Key'] || sectionId || 'General';
      
      const tourType = fields['Tour Type'] || 'General'; 

      if (!toursData[tourType]) {
        toursData[tourType] = {}; 
      }

      if (!toursData[tourType][sectionId]) {
        toursData[tourType][sectionId] = {
          id: sectionId,
          titleKey: sectionTitleKey,
          tracks: []
        };
      }

      toursData[tourType][sectionId].tracks.push(track);
    });

    const formattedTours = {};
    Object.keys(toursData).forEach(tourKey => {
      formattedTours[tourKey] = Object.values(toursData[tourKey]);
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        data: formattedTours 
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