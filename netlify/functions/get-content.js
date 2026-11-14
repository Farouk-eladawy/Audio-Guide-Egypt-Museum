const { cell, token, contentTableId, tableRows } = require("./baserow");

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=300, stale-while-revalidate=600"
  };

  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ message: "Method Not Allowed" })
    };
  }

  try {
    const tableId = contentTableId();
    if (!token()) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ success: false, message: "Server configuration error: BASEROW_TOKEN is not available to the function" })
      };
    }

    const records = await tableRows(tableId);
    records.sort((a, b) => Number(cell(a.Order) || 99) - Number(cell(b.Order) || 99));
    const toursData = {};
    const globalBackgrounds = [];

    records.forEach((fields) => {
      const formatUrl = (url) => {
        if (!url) return "";
        if (url.includes("res.cloudinary.com") && url.includes("/upload/") && !url.includes("f_auto")) {
          return url.replace("/upload/", "/upload/f_auto,q_auto/");
        }
        return url;
      };

      const rawAudio = cell(fields["Audio URL"]);
      const audioUrls = rawAudio.split(/[\n,]+/).map((item) => item.trim()).filter((item) => item.length > 0);
      const rawImages = cell(fields["Images"]);
      const imageUrls = rawImages
        .split(/[\n,]+/)
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
        .map(formatUrl);
      const rawBg = cell(fields["Background Photo Link"]);
      if (rawBg) {
        globalBackgrounds.push(
          ...rawBg.split(/[\n,]+/).map((item) => item.trim()).filter((item) => item.length > 0).map(formatUrl)
        );
      }

      const descriptionText = cell(fields["Script"]) || cell(fields["Transcript"]) || cell(fields["Description"]);
      const sectionId = cell(fields["Category"]);
      const tourType = cell(fields["Tour Type"]) || "General";
      const track = {
        id: cell(fields["ID"]) || String(fields.id || ""),
        title: cell(fields["Title"]) || "Untitled",
        src: audioUrls,
        category: sectionId || "general",
        order: Number(cell(fields["Order"]) || 99),
        images: imageUrls,
        description: descriptionText
      };

      if (!toursData[tourType]) toursData[tourType] = {};
      if (!toursData[tourType][sectionId]) {
        toursData[tourType][sectionId] = {
          id: sectionId,
          titleKey: cell(fields["Section Title Key"]) || sectionId || "General",
          tracks: []
        };
      }
      toursData[tourType][sectionId].tracks.push(track);
    });

    const formattedTours = {};
    Object.keys(toursData).forEach((tourKey) => {
      formattedTours[tourKey] = Object.values(toursData[tourKey]);
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        data: formattedTours,
        backgroundImages: [...new Set(globalBackgrounds)]
      })
    };
  } catch (error) {
    console.error("Content Fetch Error:", error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, message: error.message })
    };
  }
};
