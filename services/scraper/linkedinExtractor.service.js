import axios from "axios";
import * as cheerio from "cheerio";

/**
 * Extract LinkedIn Company URL from website
 * @param {string} websiteUrl
 * @returns {string|null}
 */
export const extractLinkedinUrl = async (websiteUrl) => {
  try {
    const { data } = await axios.get(websiteUrl, {
      timeout: 10000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
      },
    });

    const $ = cheerio.load(data);

    let linkedinUrl = null;

    $("a").each((_, element) => {
      const href = $(element).attr("href");

      if (!href) return;

      const url = href.trim().toLowerCase();

      // Company LinkedIn Page
      if (url.includes("linkedin.com/company/")) {
        linkedinUrl = href.trim();
        return false; // Stop loop
      }
    });

    return linkedinUrl;
  } catch (error) {
    console.log(
      `❌ Unable to extract LinkedIn from ${websiteUrl}`
    );

    return null;
  }
};