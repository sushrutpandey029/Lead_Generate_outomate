import axios from "axios";

/**
 * Domains we don't want to save as leads
 */
const BLOCKED_DOMAINS = [
  "justdial.com",
  "indiafilings.com",
  "sulekha.com",
  "ambitionbox.com",
  "glassdoor.com",
  "indeed.com",
  "internshala.com",
  "linkedin.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "youtube.com",
  "easyleadz.com",
  "crunchbase.com",
  "zoominfo.com",
  "apollo.io",
  "indiamart.com",
  "tradeindia.com"
];

/**
 * Create multiple Google queries
 */
const buildQueries = (industry, city, area = "") => {
  const location = area
    ? `${area} ${city}`.trim()
    : city;

  return [
    `${industry} companies in ${location}`,
    `${industry} companies in ${location} official website`,
    `Top ${industry} companies in ${location}`,
    `Best ${industry} companies in ${location}`,
    `${industry} services in ${location}`
  ];
};

/**
 * Check if website is blocked
 */
const isBlockedWebsite = (url) => {
  if (!url) return true;

  return BLOCKED_DOMAINS.some(domain =>
    url.toLowerCase().includes(domain)
  );
};

/**
 * Extract company object
 */
const normalizeCompany = (item, industry, city, area) => {

  let website = "";
  let companyName = "";
  let phone = "";
  let address = "";

  /**
   * Local Results
   */
  if (item.links?.website) {

    website = item.links.website;
    companyName = item.title || "";
    phone = item.phone || "";
    address = item.address || "";

  }

  /**
   * Organic Results
   */
  else if (item.link) {

    website = item.link;
    companyName = item.title || "";
    address = area || city;

  }

  return {

    companyName,

    companyUrl: website,

    phone,

    address,

    industry

  };

};

/**
 * Discover Companies
 */
export const discoverCompaniesFromGoogle = async ({
  industry,
  city,
  area = "",
  limit = 20
}) => {

  const queries = buildQueries(industry, city, area);

  /**
   * Google pagination
   */
  const pages = [0, 10, 20];

  /**
   * Store unique websites
   */
  const companies = new Map();

  for (const query of queries) {

    for (const start of pages) {

      try {

        const { data } = await axios.get(
          process.env.SERP_API_URL,
          {
            params: {

              engine: process.env.SERP_ENGINE,

              api_key: process.env.SERP_API_KEY,

              q: query,

              start,

              gl: "in",

              hl: "en",

              location: `${city}, India`

            }
          }
        );

        /**
         * Local Results
         */
        if (data.local_results?.places) {

          for (const item of data.local_results.places) {

            const company = normalizeCompany(
              item,
              industry,
              city,
              area
            );

            if (!company.companyUrl)
              continue;

            if (isBlockedWebsite(company.companyUrl))
              continue;

            if (!companies.has(company.companyUrl)) {

              companies.set(
                company.companyUrl,
                company
              );

            }

          }

        }

        /**
         * Organic Results
         */
        if (data.organic_results) {

          for (const item of data.organic_results) {

            const company = normalizeCompany(
              item,
              industry,
              city,
              area
            );

            if (!company.companyUrl)
              continue;

            if (isBlockedWebsite(company.companyUrl))
              continue;

            if (!companies.has(company.companyUrl)) {

              companies.set(
                company.companyUrl,
                company
              );

            }

          }

        }

      }
      catch (error) {

        console.error(
          `SerpAPI Error for query "${query}" page ${start}`,
          error.message
        );

      }

      /**
       * Small delay
       * Avoid rate limiting
       */
      await new Promise(resolve =>
        setTimeout(resolve, 1000)
      );

    }

  }

  /**
   * Return only requested amount
   */
  return Array.from(companies.values())
    .slice(0, Number(limit));

};